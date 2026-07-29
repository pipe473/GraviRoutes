import type { StopSession } from "@/types/route";
import {
  getDemoStore,
  resetDemoStore,
  updateDemoStore,
  type DemoStore,
} from "@/lib/demo/store";

function nowIso() {
  return new Date().toISOString();
}

function getAssignment(store: DemoStore = getDemoStore()) {
  return store.assignments[0] ?? null;
}

function getSortedStops(store: DemoStore, routeId: string) {
  return store.stops
    .filter((s) => s.route_id === routeId)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export function getActiveStop(store: DemoStore = getDemoStore()) {
  const assignment = getAssignment(store);
  if (!assignment) return null;
  const stops = getSortedStops(store, assignment.route_id);
  return stops[assignment.active_stop_index] ?? null;
}

export function getOpenSession(store: DemoStore = getDemoStore()) {
  const assignment = getAssignment(store);
  if (!assignment) return null;
  return (
    store.sessions.find(
      (s) => s.assignment_id === assignment.id && s.departed_at == null,
    ) ?? null
  );
}

/** Play: marca parada activa como navigating */
export function demoStartNavigation(): { ok: true } | { ok: false; error: string } {
  const store = getDemoStore();
  const assignment = getAssignment(store);
  const stop = getActiveStop(store);
  if (!assignment || !stop) {
    return { ok: false, error: "Sin parada activa" };
  }
  if (getOpenSession(store)) {
    return { ok: false, error: "Hay una sesión abierta; usa Play siguiente" };
  }

  updateDemoStore((prev) => ({
    ...prev,
    stops: prev.stops.map((s) =>
      s.id === stop.id ? { ...s, status: "navigating" } : s,
    ),
  }));
  return { ok: true };
}

/** Llegada a destino: abre cronómetro (stop_sessions) */
export function demoMarkArrived(
  at: Date = new Date(),
): { ok: true; session: StopSession } | { ok: false; error: string } {
  const store = getDemoStore();
  const assignment = getAssignment(store);
  const stop = getActiveStop(store);
  if (!assignment || !stop) {
    return { ok: false, error: "Sin parada activa" };
  }
  if (stop.status === "pending") {
    return { ok: false, error: "Primero pulsa Play para navegar" };
  }
  if (getOpenSession(store)) {
    return { ok: false, error: "Ya hay una sesión abierta" };
  }

  const session: StopSession = {
    id: `session-${stop.id}-${at.getTime()}`,
    assignment_id: assignment.id,
    stop_id: stop.id,
    arrived_at: at.toISOString(),
    departed_at: null,
    duration_seconds: null,
    created_at: nowIso(),
  };

  updateDemoStore((prev) => ({
    ...prev,
    stops: prev.stops.map((s) =>
      s.id === stop.id ? { ...s, status: "arrived" } : s,
    ),
    sessions: [...prev.sessions, session],
    locations: [
      ...prev.locations.filter((l) => l.vehicle_id !== assignment.vehicle_id),
      {
        vehicle_id: assignment.vehicle_id,
        lat: stop.lat,
        lng: stop.lng,
        updated_at: nowIso(),
        updated_by: assignment.driver_id,
      },
    ],
  }));

  return { ok: true, session };
}

/**
 * Play siguiente / Finalizar:
 * cierra cronómetro, marca done y avanza índice.
 */
export function demoPlayNext(
  departedAt: Date = new Date(),
):
  | { ok: true; finished: boolean; duration_seconds: number }
  | { ok: false; error: string } {
  const store = getDemoStore();
  const assignment = getAssignment(store);
  const stop = getActiveStop(store);
  const open = getOpenSession(store);

  if (!assignment || !stop) {
    return { ok: false, error: "Sin parada activa" };
  }
  if (!open) {
    return { ok: false, error: "No hay cronómetro abierto; marca llegada primero" };
  }

  const arrived = new Date(open.arrived_at);
  const duration_seconds = Math.max(
    0,
    Math.floor((departedAt.getTime() - arrived.getTime()) / 1000),
  );

  const stops = getSortedStops(store, assignment.route_id);
  const nextIndex = assignment.active_stop_index + 1;
  const finished = nextIndex >= stops.length;

  updateDemoStore((prev) => ({
    ...prev,
    sessions: prev.sessions.map((s) =>
      s.id === open.id
        ? {
            ...s,
            departed_at: departedAt.toISOString(),
            duration_seconds,
          }
        : s,
    ),
    stops: prev.stops.map((s) =>
      s.id === stop.id ? { ...s, status: "done" } : s,
    ),
    assignments: prev.assignments.map((a) =>
      a.id === assignment.id
        ? {
            ...a,
            active_stop_index: finished
              ? assignment.active_stop_index
              : nextIndex,
          }
        : a,
    ),
    routes: finished
      ? prev.routes.map((r) =>
          r.id === assignment.route_id ? { ...r, status: "done" } : r,
        )
      : prev.routes,
  }));

  return { ok: true, finished, duration_seconds };
}

export function demoUpsertLocation(lat: number, lng: number) {
  const store = getDemoStore();
  const assignment = getAssignment(store);
  if (!assignment) return { ok: false as const, error: "Sin asignación" };

  updateDemoStore((prev) => ({
    ...prev,
    locations: [
      ...prev.locations.filter((l) => l.vehicle_id !== assignment.vehicle_id),
      {
        vehicle_id: assignment.vehicle_id,
        lat,
        lng,
        updated_at: nowIso(),
        updated_by: assignment.driver_id,
      },
    ],
  }));
  return { ok: true as const };
}

/** Recorre toda la ruta con tiempos simulados (para tests / botón demo). */
export function demoRunFullRoute(secondsPerStop = 90) {
  resetDemoStore();
  const durations: number[] = [];
  let guard = 0;

  while (guard++ < 20) {
    const store = getDemoStore();
    const route = store.routes[0];
    if (route?.status === "done") break;

    const start = demoStartNavigation();
    if (!start.ok) throw new Error(start.error);

    const arrivedAt = new Date();
    const arrive = demoMarkArrived(arrivedAt);
    if (!arrive.ok) throw new Error(arrive.error);

    const departedAt = new Date(arrivedAt.getTime() + secondsPerStop * 1000);
    const next = demoPlayNext(departedAt);
    if (!next.ok) throw new Error(next.error);
    durations.push(next.duration_seconds);
    if (next.finished) break;
  }

  return {
    sessions: getDemoStore().sessions,
    durations,
    routeStatus: getDemoStore().routes[0]?.status,
  };
}

export function demoSnapshotForAdmin() {
  const store = getDemoStore();
  return {
    vehicles: store.vehicles.filter((v) => v.active),
    locations: store.locations,
    sessions: [...store.sessions].sort(
      (a, b) =>
        new Date(b.arrived_at).getTime() - new Date(a.arrived_at).getTime(),
    ),
    routes: store.routes,
  };
}
