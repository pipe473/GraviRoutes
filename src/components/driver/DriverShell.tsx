"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigation, Play, Square } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import RouteMapDynamic from "@/components/map/RouteMapDynamic";
import SignOutButton from "@/components/auth/SignOutButton";
import ThemeToggle from "@/components/theme/ThemeToggle";
import OfflineBanner from "@/components/OfflineBanner";
import RouteCompleteCard from "@/components/driver/RouteCompleteCard";
import StopProgress from "@/components/driver/StopProgress";
import {
  ARRIVAL_RADIUS_M,
  haversineMeters,
} from "@/lib/geo";
import {
  buildGoogleMapsStopUrl,
  buildWazeStopUrl,
} from "@/lib/navigation";
import { useDeferredLoad } from "@/lib/useDeferredLoad";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { enqueueOfflineAction } from "@/lib/offline/queue";
import {
  loadDriverSnapshot,
  saveDriverSnapshot,
  type DriverSnapshot,
} from "@/lib/offline/snapshot";
import { flushOfflineQueue } from "@/lib/offline/sync";
import type {
  Assignment,
  CleaningRoute,
  RouteStop,
  StopSession,
  Vehicle,
} from "@/types/route";
import { routeStopToStop } from "@/types/route";

type AssignmentBundle = Assignment & {
  routes: CleaningRoute | null;
  vehicles: Vehicle | null;
};

function isOnline() {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

export default function DriverShell() {
  const online = useOnlineStatus();
  const [assignment, setAssignment] = useState<AssignmentBundle | null>(null);
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [openSession, setOpenSession] = useState<StopSession | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [gpsOk, setGpsOk] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const lastUploadRef = useRef(0);
  const geoSupported =
    typeof navigator !== "undefined" && Boolean(navigator.geolocation);

  const activeIndex = assignment?.active_stop_index ?? 0;
  const activeStop = stops[activeIndex] ?? null;
  const sortedStops = useMemo(
    () => [...stops].sort((a, b) => a.sort_order - b.sort_order),
    [stops],
  );

  const persistSnapshot = useCallback(
    (
      nextAssignment: AssignmentBundle,
      nextStops: RouteStop[],
      nextSession: StopSession | null,
    ) => {
      const snapshot: DriverSnapshot = {
        assignment: nextAssignment,
        stops: nextStops,
        openSession: nextSession,
        savedAt: new Date().toISOString(),
      };
      saveDriverSnapshot(snapshot);
    },
    [],
  );

  const load = useCallback(async () => {
    if (!isOnline()) {
      const snap = loadDriverSnapshot();
      if (snap) {
        setAssignment(snap.assignment);
        setStops(snap.stops);
        setOpenSession(snap.openSession);
        setError(null);
      } else {
        setError("Sin conexión y sin copia local de la ruta");
      }
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: aData, error: aError } = await supabase
        .from("assignments")
        .select("*, routes (*), vehicles (*)")
        .eq("driver_id", user.id)
        .order("assigned_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (aError) {
        const snap = loadDriverSnapshot();
        if (snap) {
          setAssignment(snap.assignment);
          setStops(snap.stops);
          setOpenSession(snap.openSession);
          setError("Usando copia local (servidor no disponible)");
        } else {
          setError(aError.message);
        }
        setLoading(false);
        return;
      }

      if (!aData) {
        setAssignment(null);
        setStops([]);
        setOpenSession(null);
        setLoading(false);
        return;
      }

      const bundle = aData as unknown as AssignmentBundle;

      const { data: stopData } = await supabase
        .from("route_stops")
        .select("*")
        .eq("route_id", bundle.route_id)
        .order("sort_order");

      const nextStops = (stopData as RouteStop[]) ?? [];

      const { data: sessionData } = await supabase
        .from("stop_sessions")
        .select("*")
        .eq("assignment_id", bundle.id)
        .is("departed_at", null)
        .order("arrived_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextSession = (sessionData as StopSession) ?? null;
      setAssignment(bundle);
      setStops(nextStops);
      setOpenSession(nextSession);
      persistSnapshot(bundle, nextStops, nextSession);
      setError(null);
    } catch {
      const snap = loadDriverSnapshot();
      if (snap) {
        setAssignment(snap.assignment);
        setStops(snap.stops);
        setOpenSession(snap.openSession);
        setError("Usando copia local (sin red)");
      } else {
        setError("No se pudo cargar la ruta");
      }
    } finally {
      setLoading(false);
    }
  }, [persistSnapshot]);

  useDeferredLoad(load, [load]);

  const syncNow = useCallback(async () => {
    if (!isOnline()) return;
    setSyncing(true);
    const result = await flushOfflineQueue();
    setSyncing(false);
    if (result.error) {
      setError(`Sync: ${result.error}`);
    } else if (result.synced > 0) {
      await load();
    }
  }, [load]);

  useEffect(() => {
    if (!online) return;
    const timer = window.setTimeout(() => {
      void syncNow();
    }, 0);
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void syncNow();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [online, syncNow]);

  const markArrived = useCallback(
    async (stop: RouteStop) => {
      if (!assignment) return;
      if (openSession?.stop_id === stop.id) return;

      const arrivedAt = new Date().toISOString();
      const sessionId = crypto.randomUUID();
      const localSession: StopSession = {
        id: sessionId,
        assignment_id: assignment.id,
        stop_id: stop.id,
        arrived_at: arrivedAt,
        departed_at: null,
        duration_seconds: null,
        created_at: arrivedAt,
      };
      const nextStops = stops.map((s) =>
        s.id === stop.id ? { ...s, status: "arrived" as const } : s,
      );

      setStops(nextStops);
      setOpenSession(localSession);
      persistSnapshot(assignment, nextStops, localSession);

      enqueueOfflineAction({
        type: "mark_arrived",
        stopId: stop.id,
        assignmentId: assignment.id,
        sessionId,
        arrivedAt,
      });

      if (isOnline()) {
        void syncNow();
      }
    },
    [assignment, openSession, stops, persistSnapshot, syncNow],
  );

  useEffect(() => {
    if (!assignment?.vehicle_id || !activeStop) return;
    if (!geoSupported) return;

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsOk(true);
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };

        const ts = Date.now();
        if (ts - lastUploadRef.current > 8000) {
          lastUploadRef.current = ts;
          const updatedAt = new Date().toISOString();
          enqueueOfflineAction({
            type: "upsert_location",
            vehicleId: assignment.vehicle_id,
            driverId: assignment.driver_id,
            lat: coords.lat,
            lng: coords.lng,
            updatedAt,
          });
          if (isOnline()) {
            void syncNow();
          }
        }

        if (
          activeStop.status !== "done" &&
          !openSession &&
          (activeStop.status === "navigating" ||
            activeStop.status === "arrived")
        ) {
          const dist = haversineMeters(coords, {
            lat: activeStop.lat,
            lng: activeStop.lng,
          });
          if (dist <= ARRIVAL_RADIUS_M) {
            void markArrived(activeStop);
          }
        }
      },
      () => setGpsOk(false),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );

    return () => {
      if (watchIdRef.current != null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [
    assignment,
    activeStop,
    openSession,
    markArrived,
    geoSupported,
    syncNow,
  ]);

  function startNavigation() {
    if (!assignment || !activeStop) return;
    setNavOpen(true);
    const nextStops = stops.map((s) =>
      s.id === activeStop.id ? { ...s, status: "navigating" as const } : s,
    );
    setStops(nextStops);
    persistSnapshot(assignment, nextStops, openSession);
    enqueueOfflineAction({
      type: "start_navigation",
      stopId: activeStop.id,
    });
    if (isOnline()) void syncNow();
  }

  function playNext() {
    if (!assignment || !activeStop) return;

    const departedAt = new Date();
    let durationSeconds = 0;
    if (openSession) {
      const arrived = new Date(openSession.arrived_at);
      durationSeconds = Math.max(
        0,
        Math.floor((departedAt.getTime() - arrived.getTime()) / 1000),
      );
    }

    const nextIndex = activeIndex + 1;
    const isLast = nextIndex >= sortedStops.length;
    const nextStops = stops.map((s) =>
      s.id === activeStop.id ? { ...s, status: "done" as const } : s,
    );
    const nextAssignment: AssignmentBundle = {
      ...assignment,
      active_stop_index: isLast ? activeIndex : nextIndex,
      routes:
        isLast && assignment.routes
          ? { ...assignment.routes, status: "done" }
          : assignment.routes,
    };

    setStops(nextStops);
    setAssignment(nextAssignment);
    setOpenSession(null);
    setNavOpen(false);
    persistSnapshot(nextAssignment, nextStops, null);

    enqueueOfflineAction({
      type: "play_next",
      stopId: activeStop.id,
      assignmentId: assignment.id,
      routeId: assignment.route_id,
      sessionId: openSession?.id ?? null,
      departedAt: departedAt.toISOString(),
      durationSeconds,
      nextIndex: isLast ? activeIndex : nextIndex,
      finished: isLast,
    });

    if (isOnline()) void syncNow();
  }

  const mapStops = sortedStops.map(routeStopToStop);
  const selectedId = activeStop?.id ?? null;

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-muted">
        Cargando ruta…
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="flex min-h-dvh flex-col">
        <OfflineBanner syncing={syncing} onRetrySync={() => void syncNow()} />
        <header className="safe-top flex items-center justify-between border-b border-border bg-surface px-4 py-3">
          <div>
            <h1 className="font-semibold text-foreground">Conductor</h1>
            <p className="text-xs text-muted">Sin asignación</p>
          </div>
          <SignOutButton />
        </header>
        <p className="p-6 text-sm text-muted">
          No tienes una ruta asignada. Pide al administrador que asocie tu
          usuario a un vehículo y una ruta.
        </p>
      </div>
    );
  }

  const allDone =
    sortedStops.length > 0 && sortedStops.every((s) => s.status === "done");
  const isLastStop =
    !!activeStop && activeIndex >= sortedStops.length - 1 && !allDone;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <OfflineBanner syncing={syncing} onRetrySync={() => void syncNow()} />
      <header className="gravi-header safe-top z-10 flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-foreground">
            {assignment.routes?.name ?? "Ruta"}
          </h1>
          <p className="text-xs text-muted">
            {assignment.vehicles?.name ?? "Vehículo"}
            {gpsOk ? " · GPS ok" : " · Esperando GPS…"}
          </p>
        </div>
        <ThemeToggle />
        <SignOutButton />
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col">
        <div className="relative min-h-[40dvh] flex-1">
          <RouteMapDynamic
            stops={mapStops}
            selectedStopId={selectedId}
            fitKey={sortedStops.length}
          />
        </div>

        <section className="safe-bottom z-10 border-t border-border bg-surface px-4 py-4">
          {error && (
            <p className="mb-2 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          {!geoSupported && (
            <p className="mb-2 text-sm text-[var(--warning-fg)]">
              Geolocalización no disponible en este dispositivo. Usa «Marcar
              llegada manualmente».
            </p>
          )}

          {allDone ? (
            <RouteCompleteCard
              routeName={assignment.routes?.name}
              stopCount={sortedStops.length}
              hint="Los tiempos se sincronizan con el admin al tener conexión."
            />
          ) : activeStop ? (
            <div className="flex flex-col gap-3">
              <StopProgress
                total={sortedStops.length}
                activeIndex={activeIndex}
              />
              <div>
                <p
                  className={`text-xs font-semibold uppercase tracking-wide ${
                    isLastStop ? "text-brand" : "text-muted"
                  }`}
                >
                  {isLastStop
                    ? `Última parada · ${activeIndex + 1} / ${sortedStops.length}`
                    : `Parada ${activeIndex + 1} / ${sortedStops.length}`}
                </p>
                <h2 className="text-base font-semibold text-foreground">
                  {activeStop.label}
                </h2>
                <p className="line-clamp-2 text-sm text-muted">
                  {activeStop.address}
                </p>
              </div>

              {openSession && (
                <p className="text-sm text-muted">
                  {isLastStop
                    ? "En la última parada. Cuando termines el trabajo, finaliza la jornada."
                    : "En parada. Cuando termines, continúa con la siguiente."}
                </p>
              )}

              {!openSession && (
                <button
                  type="button"
                  onClick={startNavigation}
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand text-base font-semibold text-white active:bg-brand-hover"
                >
                  <Play className="h-5 w-5" fill="currentColor" />
                  {isLastStop ? "Play · Ir a última parada" : "Play · Ir a parada"}
                </button>
              )}

              {openSession && !isLastStop && (
                <button
                  type="button"
                  onClick={playNext}
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand text-base font-semibold text-white active:bg-brand-hover"
                >
                  <Play className="h-5 w-5" fill="currentColor" />
                  Siguiente parada
                </button>
              )}

              {openSession && isLastStop && (
                <button
                  type="button"
                  onClick={playNext}
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-foreground text-base font-semibold text-white"
                >
                  <Square className="h-5 w-5" />
                  Finalizar jornada
                </button>
              )}

              {navOpen && activeStop && (
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={buildGoogleMapsStopUrl(
                      activeStop.lat,
                      activeStop.lng,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium"
                  >
                    <Navigation className="h-4 w-4" />
                    Google Maps
                  </a>
                  <a
                    href={buildWazeStopUrl(activeStop.lat, activeStop.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium"
                  >
                    <Navigation className="h-4 w-4" />
                    Waze
                  </a>
                </div>
              )}

              {!openSession && activeStop.status === "navigating" && (
                <button
                  type="button"
                  onClick={() => void markArrived(activeStop)}
                  className="min-h-12 rounded-xl border border-dashed border-brand text-sm font-medium text-brand-ink"
                >
                  Marcar llegada manualmente
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">Esta ruta no tiene paradas.</p>
          )}
        </section>
      </main>
    </div>
  );
}
