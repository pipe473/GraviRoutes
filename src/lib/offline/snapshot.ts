import type {
  Assignment,
  CleaningRoute,
  RouteStop,
  StopSession,
  Vehicle,
} from "@/types/route";

export type DriverSnapshot = {
  assignment: Assignment & {
    routes: CleaningRoute | null;
    vehicles: Vehicle | null;
  };
  stops: RouteStop[];
  openSession: StopSession | null;
  savedAt: string;
};

const SNAPSHOT_KEY = "gravi-driver-snapshot-v1";

export function saveDriverSnapshot(snapshot: DriverSnapshot) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    SNAPSHOT_KEY,
    JSON.stringify({ ...snapshot, savedAt: new Date().toISOString() }),
  );
}

export function loadDriverSnapshot(): DriverSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DriverSnapshot;
  } catch {
    return null;
  }
}

export function clearDriverSnapshot() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SNAPSHOT_KEY);
}
