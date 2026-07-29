import { createClient } from "@/lib/supabase/client";
import {
  getOfflineQueue,
  replaceOfflineQueue,
  type OfflineAction,
} from "@/lib/offline/queue";

async function applyAction(action: OfflineAction): Promise<void> {
  const supabase = createClient();

  switch (action.type) {
    case "start_navigation": {
      const { error } = await supabase
        .from("route_stops")
        .update({ status: "navigating" })
        .eq("id", action.stopId);
      if (error) throw error;
      return;
    }
    case "mark_arrived": {
      const { error: sessionError } = await supabase
        .from("stop_sessions")
        .upsert(
          {
            id: action.sessionId,
            assignment_id: action.assignmentId,
            stop_id: action.stopId,
            arrived_at: action.arrivedAt,
            departed_at: null,
            duration_seconds: null,
          },
          { onConflict: "id" },
        );
      if (sessionError) throw sessionError;

      const { error: stopError } = await supabase
        .from("route_stops")
        .update({ status: "arrived" })
        .eq("id", action.stopId);
      if (stopError) throw stopError;
      return;
    }
    case "play_next": {
      if (action.sessionId) {
        const { error } = await supabase
          .from("stop_sessions")
          .update({
            departed_at: action.departedAt,
            duration_seconds: action.durationSeconds,
          })
          .eq("id", action.sessionId);
        if (error) throw error;
      }

      const { error: stopError } = await supabase
        .from("route_stops")
        .update({ status: "done" })
        .eq("id", action.stopId);
      if (stopError) throw stopError;

      const { error: assignError } = await supabase
        .from("assignments")
        .update({ active_stop_index: action.nextIndex })
        .eq("id", action.assignmentId);
      if (assignError) throw assignError;

      if (action.finished) {
        const { error: routeError } = await supabase
          .from("routes")
          .update({ status: "done" })
          .eq("id", action.routeId);
        if (routeError) throw routeError;
      }
      return;
    }
    case "upsert_location": {
      const { error } = await supabase.from("vehicle_locations").upsert(
        {
          vehicle_id: action.vehicleId,
          lat: action.lat,
          lng: action.lng,
          updated_at: action.updatedAt,
          updated_by: action.driverId,
        },
        { onConflict: "vehicle_id" },
      );
      if (error) throw error;
      return;
    }
    default:
      return;
  }
}

/**
 * Procesa la cola en orden. Si una acción falla, detiene y deja el resto.
 */
export async function flushOfflineQueue(): Promise<{
  synced: number;
  remaining: number;
  error?: string;
}> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { synced: 0, remaining: getOfflineQueue().length };
  }

  const queue = getOfflineQueue();
  if (queue.length === 0) {
    return { synced: 0, remaining: 0 };
  }

  let synced = 0;
  const remaining = [...queue];

  while (remaining.length > 0) {
    const action = remaining[0];
    try {
      await applyAction(action);
      remaining.shift();
      synced += 1;
      replaceOfflineQueue(remaining);
    } catch (e) {
      return {
        synced,
        remaining: remaining.length,
        error: e instanceof Error ? e.message : "Error al sincronizar",
      };
    }
  }

  return { synced, remaining: 0 };
}
