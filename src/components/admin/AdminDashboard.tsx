"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import RouteMapDynamic from "@/components/map/RouteMapDynamic";
import type { MapVehicle } from "@/components/map/RouteMap";
import type { Vehicle, VehicleLocation } from "@/types/route";
import { formatDuration } from "@/lib/geo";
import { useDeferredLoad } from "@/lib/useDeferredLoad";

type SessionRow = {
  id: string;
  arrived_at: string;
  departed_at: string | null;
  duration_seconds: number | null;
  stop_id: string;
  assignment_id: string;
  route_stops: { label: string } | null;
  assignments: {
    vehicles: { name: string } | null;
    profiles: { display_name: string } | null;
  } | null;
};

export default function AdminDashboard() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [locations, setLocations] = useState<VehicleLocation[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [vRes, lRes, sRes] = await Promise.all([
      supabase.from("vehicles").select("*").eq("active", true),
      supabase.from("vehicle_locations").select("*"),
      supabase
        .from("stop_sessions")
        .select(
          `id, arrived_at, departed_at, duration_seconds, stop_id, assignment_id,
           route_stops ( label ),
           assignments (
             vehicles ( name ),
             profiles!assignments_driver_id_fkey ( display_name )
           )`,
        )
        .order("arrived_at", { ascending: false })
        .limit(8),
    ]);
    setVehicles((vRes.data as Vehicle[]) ?? []);
    setLocations((lRes.data as VehicleLocation[]) ?? []);
    setSessions((sRes.data as unknown as SessionRow[]) ?? []);
  }, []);

  useDeferredLoad(load, [load]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("admin-fleet")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vehicle_locations" },
        () => {
          void load();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stop_sessions" },
        () => {
          void load();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);

  const mapVehicles: MapVehicle[] = useMemo(() => {
    const byId = new Map(vehicles.map((v) => [v.id, v]));
    return locations
      .map((loc) => {
        const vehicle = byId.get(loc.vehicle_id);
        if (!vehicle) return null;
        return {
          id: loc.vehicle_id,
          name: vehicle.name,
          lat: loc.lat,
          lng: loc.lng,
          updated_at: loc.updated_at,
        };
      })
      .filter(Boolean) as MapVehicle[];
  }, [vehicles, locations]);

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="relative min-h-[45dvh] flex-1 lg:min-h-0">
        <RouteMapDynamic vehicles={mapVehicles} fitKey={mapVehicles.length} />
      </div>
      <aside className="safe-bottom flex max-h-[48dvh] w-full flex-col border-t border-border bg-surface lg:max-h-none lg:w-[380px] lg:border-l lg:border-t-0">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            Flota en vivo
          </h2>
          <p className="text-xs text-muted">
            {mapVehicles.length} vehículo
            {mapVehicles.length === 1 ? "" : "s"} con posición
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <h3 className="mb-2 text-sm font-medium text-foreground">
            Últimos tiempos en parada
          </h3>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted">
              Aún no hay sesiones de cronómetro.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className="rounded-xl border border-border bg-background px-3 py-2"
                >
                  <p className="text-sm font-medium text-foreground">
                    {s.route_stops?.label ?? "Parada"}
                  </p>
                  <p className="text-xs text-muted">
                    {s.assignments?.vehicles?.name ?? "Vehículo"} ·{" "}
                    {s.assignments?.profiles?.display_name ?? "Conductor"}
                  </p>
                  <p className="mt-1 text-xs font-medium text-brand-ink">
                    {s.duration_seconds != null
                      ? formatDuration(s.duration_seconds)
                      : s.departed_at
                        ? "—"
                        : "En curso"}
                    {" · "}
                    {new Date(s.arrived_at).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
