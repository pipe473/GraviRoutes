"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Navigation, Play, Square } from "lucide-react";
import OfflineBanner from "@/components/OfflineBanner";
import RouteCompleteCard from "@/components/driver/RouteCompleteCard";
import StopProgress from "@/components/driver/StopProgress";
import RouteMapDynamic from "@/components/map/RouteMapDynamic";
import ThemeToggle from "@/components/theme/ThemeToggle";
import {
  ARRIVAL_RADIUS_M,
  haversineMeters,
} from "@/lib/geo";
import {
  buildGoogleMapsStopUrl,
  buildWazeStopUrl,
} from "@/lib/navigation";
import { clearDemoRole } from "@/lib/demo/mode";
import {
  demoMarkArrived,
  demoPlayNext,
  demoStartNavigation,
  demoUpsertLocation,
  getOpenSession,
} from "@/lib/demo/api";
import { getDemoStore, getServerDemoSnapshot, subscribeDemo } from "@/lib/demo/store";
import { routeStopToStop } from "@/types/route";

export default function DemoDriverApp() {
  const router = useRouter();
  const store = useSyncExternalStore(
    subscribeDemo,
    getDemoStore,
    getServerDemoSnapshot,
  );
  const [navOpen, setNavOpen] = useState(false);
  const [gpsOk, setGpsOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastUploadRef = useRef(0);

  const assignment = store.assignments[0] ?? null;
  const route = assignment
    ? store.routes.find((r) => r.id === assignment.route_id)
    : null;
  const vehicle = assignment
    ? store.vehicles.find((v) => v.id === assignment.vehicle_id)
    : null;
  const sortedStops = useMemo(() => {
    if (!assignment) return [];
    return store.stops
      .filter((s) => s.route_id === assignment.route_id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [store.stops, assignment]);

  const activeIndex = assignment?.active_stop_index ?? 0;
  const activeStop = sortedStops[activeIndex] ?? null;
  const openSession = getOpenSession(store);

  useEffect(() => {
    if (!assignment || !activeStop || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsOk(true);
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        const ts = Date.now();
        if (ts - lastUploadRef.current > 8000) {
          lastUploadRef.current = ts;
          demoUpsertLocation(coords.lat, coords.lng);
        }

        if (
          !openSession &&
          activeStop.status !== "done" &&
          (activeStop.status === "navigating" ||
            activeStop.status === "arrived")
        ) {
          const dist = haversineMeters(coords, {
            lat: activeStop.lat,
            lng: activeStop.lng,
          });
          if (dist <= ARRIVAL_RADIUS_M) {
            const result = demoMarkArrived();
            if (!result.ok) setError(result.error);
          }
        }
      },
      () => setGpsOk(false),
      { enableHighAccuracy: true, maximumAge: 5000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [assignment, activeStop, openSession]);

  function startNavigation() {
    setError(null);
    const result = demoStartNavigation();
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNavOpen(true);
  }

  function markArrived() {
    setError(null);
    const result = demoMarkArrived();
    if (!result.ok) setError(result.error);
  }

  function playNext() {
    setError(null);
    const result = demoPlayNext();
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNavOpen(false);
  }

  const allDone =
    sortedStops.length > 0 && sortedStops.every((s) => s.status === "done");
  const isLastStop =
    !!activeStop && activeIndex >= sortedStops.length - 1 && !allDone;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <OfflineBanner localOnly />
      <header className="gravi-header safe-top z-10 flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase text-[var(--warning-fg)]">
            Modo demo · mock backend
          </p>
          <h1 className="truncate text-lg font-semibold text-foreground">
            {route?.name ?? "Ruta"}
          </h1>
          <p className="text-xs text-muted">
            {vehicle?.name ?? "Vehículo"}
            {gpsOk ? " · GPS ok" : " · GPS…"}
          </p>
        </div>
        <ThemeToggle />
        <button
          type="button"
          aria-label="Cerrar sesión"
          onClick={() => {
            clearDemoRole();
            router.replace("/login");
          }}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-muted"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col">
        <div className="relative min-h-[40dvh] flex-1">
          <RouteMapDynamic
            stops={sortedStops.map(routeStopToStop)}
            selectedStopId={activeStop?.id ?? null}
            vehicles={store.locations
              .filter((l) => l.vehicle_id === assignment?.vehicle_id)
              .map((l) => ({
                id: l.vehicle_id,
                name: vehicle?.name ?? "Yo",
                lat: l.lat,
                lng: l.lng,
                updated_at: l.updated_at,
              }))}
            fitKey={`${sortedStops.length}-${store.locations[0]?.updated_at ?? ""}`}
          />
        </div>

        <section className="safe-bottom z-10 border-t border-border bg-surface px-4 py-4">
          {error && (
            <p className="mb-2 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          {!assignment ? (
            <p className="text-sm text-muted">Sin asignación demo.</p>
          ) : allDone ? (
            <RouteCompleteCard
              routeName={route?.name}
              stopCount={sortedStops.length}
              hint="Revisa los tiempos en Admin → Tiempos."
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
                <h2 className="text-base font-semibold">{activeStop.label}</h2>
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
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand text-base font-semibold text-white"
                >
                  <Play className="h-5 w-5" fill="currentColor" />
                  {isLastStop ? "Play · Ir a última parada" : "Play · Ir a parada"}
                </button>
              )}

              {openSession && !isLastStop && (
                <button
                  type="button"
                  onClick={playNext}
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand text-base font-semibold text-white"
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

              {navOpen && (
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
                  onClick={markArrived}
                  className="min-h-12 rounded-xl border border-dashed border-brand text-sm font-medium text-brand-ink"
                >
                  Simular llegada (mock GPS)
                </button>
              )}
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
