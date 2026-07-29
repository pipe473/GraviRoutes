"use client";

import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDuration } from "@/lib/geo";
import { useDeferredLoad } from "@/lib/useDeferredLoad";

type SessionRow = {
  id: string;
  arrived_at: string;
  departed_at: string | null;
  duration_seconds: number | null;
  route_stops: { label: string; address: string } | null;
  assignments: {
    assigned_date: string;
    vehicles: { name: string; plate: string | null } | null;
    profiles: { display_name: string } | null;
    routes: { name: string } | null;
  } | null;
};

export default function SessionsHistory() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data, error: qError } = await supabase
      .from("stop_sessions")
      .select(
        `id, arrived_at, departed_at, duration_seconds,
         route_stops ( label, address ),
         assignments (
           assigned_date,
           vehicles ( name, plate ),
           profiles!assignments_driver_id_fkey ( display_name ),
           routes ( name )
         )`,
      )
      .order("arrived_at", { ascending: false })
      .limit(100);

    if (qError) setError(qError.message);
    else setSessions((data as unknown as SessionRow[]) ?? []);
    setLoading(false);
  }, []);

  useDeferredLoad(load, [load]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          Historial de tiempos
        </h2>
        <p className="text-sm text-muted">
          Solo visible para administradores. Cronómetros de llegada a parada.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading ? (
        <p className="text-sm text-muted">Cargando…</p>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-muted">Sin registros todavía.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-background text-xs uppercase text-muted">
              <tr>
                <th className="px-3 py-3">Ruta</th>
                <th className="px-3 py-3">Parada</th>
                <th className="px-3 py-3">Vehículo</th>
                <th className="px-3 py-3">Conductor</th>
                <th className="px-3 py-3">Llegada</th>
                <th className="px-3 py-3">Duración</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-b border-zinc-50">
                  <td className="px-3 py-3">
                    {s.assignments?.routes?.name ?? "—"}
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-medium">
                      {s.route_stops?.label ?? "—"}
                    </div>
                    <div className="max-w-[200px] truncate text-xs text-muted">
                      {s.route_stops?.address}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {s.assignments?.vehicles?.name ?? "—"}
                  </td>
                  <td className="px-3 py-3">
                    {s.assignments?.profiles?.display_name ?? "—"}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {new Date(s.arrived_at).toLocaleString()}
                  </td>
                  <td className="px-3 py-3 font-medium text-brand-ink">
                    {s.duration_seconds != null
                      ? formatDuration(s.duration_seconds)
                      : "En curso"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
