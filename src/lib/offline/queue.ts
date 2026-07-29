export type OfflineAction =
  | {
      id: string;
      type: "start_navigation";
      stopId: string;
      createdAt: string;
    }
  | {
      id: string;
      type: "mark_arrived";
      stopId: string;
      assignmentId: string;
      sessionId: string;
      arrivedAt: string;
      createdAt: string;
    }
  | {
      id: string;
      type: "play_next";
      stopId: string;
      assignmentId: string;
      routeId: string;
      sessionId: string | null;
      departedAt: string;
      durationSeconds: number;
      nextIndex: number;
      finished: boolean;
      createdAt: string;
    }
  | {
      id: string;
      type: "upsert_location";
      vehicleId: string;
      driverId: string;
      lat: number;
      lng: number;
      updatedAt: string;
      createdAt: string;
    };

const QUEUE_KEY = "gravi-offline-queue-v1";

type Listener = () => void;
const listeners = new Set<Listener>();
let memoryQueue: OfflineAction[] = [];

function emit() {
  listeners.forEach((l) => l());
}

function readQueue(): OfflineAction[] {
  if (typeof window === "undefined") {
    return memoryQueue;
  }
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) {
      memoryQueue = [];
      return memoryQueue;
    }
    const parsed = JSON.parse(raw) as unknown;
    memoryQueue = Array.isArray(parsed) ? (parsed as OfflineAction[]) : [];
    return memoryQueue;
  } catch {
    memoryQueue = [];
    return memoryQueue;
  }
}

function writeQueue(queue: OfflineAction[]) {
  memoryQueue = queue;
  if (typeof window !== "undefined") {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  }
  emit();
}

export function subscribeOfflineQueue(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getOfflineQueue(): OfflineAction[] {
  return [...readQueue()];
}

export function getOfflineQueueCount(): number {
  return readQueue().length;
}

type NewOfflineAction =
  | Omit<Extract<OfflineAction, { type: "start_navigation" }>, "id" | "createdAt">
  | Omit<Extract<OfflineAction, { type: "mark_arrived" }>, "id" | "createdAt">
  | Omit<Extract<OfflineAction, { type: "play_next" }>, "id" | "createdAt">
  | Omit<Extract<OfflineAction, { type: "upsert_location" }>, "id" | "createdAt">;

export function enqueueOfflineAction(action: NewOfflineAction) {
  const full = {
    ...action,
    id: `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
  } as OfflineAction;

  const queue = readQueue();

  if (full.type === "upsert_location") {
    const filtered = queue.filter(
      (a) =>
        !(a.type === "upsert_location" && a.vehicleId === full.vehicleId),
    );
    writeQueue([...filtered, full]);
    return full;
  }

  writeQueue([...queue, full]);
  return full;
}

export function replaceOfflineQueue(queue: OfflineAction[]) {
  writeQueue(queue);
}

export function clearOfflineQueue() {
  writeQueue([]);
}
