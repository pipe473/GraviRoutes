import type {
  Assignment,
  CleaningRoute,
  Profile,
  RouteStop,
  StopSession,
  Vehicle,
  VehicleLocation,
} from "@/types/route";

const KEY = "gravi-demo-store-v1";

export type DemoStore = {
  profiles: Profile[];
  vehicles: Vehicle[];
  routes: CleaningRoute[];
  stops: RouteStop[];
  assignments: Assignment[];
  sessions: StopSession[];
  locations: VehicleLocation[];
};

/** Fechas fijas para que SSR y cliente hidraten igual */
const FIXED_ISO = "2026-07-29T12:00:00.000Z";
const FIXED_DATE = "2026-07-29";

function seed(): DemoStore {
  const adminId = "demo-admin";
  const driverId = "demo-driver";
  const vehicleId = "demo-vehicle-1";
  const routeId = "demo-route-1";
  const stop1 = "demo-stop-1";
  const stop2 = "demo-stop-2";
  const stop3 = "demo-stop-3";
  const assignmentId = "demo-assignment-1";

  return {
    profiles: [
      {
        id: adminId,
        role: "admin",
        display_name: "Admin Demo",
        created_at: FIXED_ISO,
      },
      {
        id: driverId,
        role: "driver",
        display_name: "Conductor Demo",
        created_at: FIXED_ISO,
      },
    ],
    vehicles: [
      {
        id: vehicleId,
        name: "Furgón 1",
        plate: "1234 ABC",
        active: true,
        created_at: FIXED_ISO,
      },
      {
        id: "demo-vehicle-2",
        name: "Furgón 2",
        plate: "5678 DEF",
        active: true,
        created_at: FIXED_ISO,
      },
    ],
    routes: [
      {
        id: routeId,
        name: "Ruta Centro — Demo",
        status: "active",
        sort_order: 0,
        scheduled_date: FIXED_DATE,
        created_at: FIXED_ISO,
      },
    ],
    stops: [
      {
        id: stop1,
        route_id: routeId,
        sort_order: 0,
        label: "Plaza Mayor",
        address: "Plaza Mayor, Madrid, España",
        lat: 40.4155,
        lng: -3.7074,
        status: "pending",
        created_at: FIXED_ISO,
      },
      {
        id: stop2,
        route_id: routeId,
        sort_order: 1,
        label: "Puerta del Sol",
        address: "Puerta del Sol, Madrid, España",
        lat: 40.4169,
        lng: -3.7035,
        status: "pending",
        created_at: FIXED_ISO,
      },
      {
        id: stop3,
        route_id: routeId,
        sort_order: 2,
        label: "Retiro",
        address: "Parque del Retiro, Madrid, España",
        lat: 40.4153,
        lng: -3.6845,
        status: "pending",
        created_at: FIXED_ISO,
      },
    ],
    assignments: [
      {
        id: assignmentId,
        route_id: routeId,
        vehicle_id: vehicleId,
        driver_id: driverId,
        assigned_date: FIXED_DATE,
        active_stop_index: 0,
        created_at: FIXED_ISO,
      },
    ],
    sessions: [],
    locations: [
      {
        vehicle_id: vehicleId,
        lat: 40.42,
        lng: -3.7,
        updated_at: FIXED_ISO,
        updated_by: driverId,
      },
    ],
  };
}

/** Snapshot estable para SSR / hidratación */
const SERVER_SNAPSHOT: DemoStore = seed();

let memory: DemoStore | null = null;
let clientHydrated = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function readFromLocalStorage(): DemoStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      return JSON.parse(raw) as DemoStore;
    }
  } catch {
    // ignore
  }
  const fresh = seed();
  localStorage.setItem(KEY, JSON.stringify(fresh));
  return fresh;
}

function readClient(): DemoStore {
  if (!clientHydrated) {
    // Primera lectura en cliente tras hidratar: cargar localStorage
    memory = readFromLocalStorage();
    clientHydrated = true;
  }
  if (!memory) {
    memory = readFromLocalStorage();
  }
  return memory;
}

function write(next: DemoStore) {
  memory = next;
  clientHydrated = true;
  if (typeof window !== "undefined") {
    localStorage.setItem(KEY, JSON.stringify(next));
  }
  emit();
}

export function subscribeDemo(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Datos mutables del demo (APIs, tests, cliente).
 * En el navegador lee/escribe localStorage; en Node usa memoria.
 * No usar como snapshot de React SSR — ver getServerDemoSnapshot.
 */
export function getDemoStore(): DemoStore {
  if (typeof window !== "undefined") {
    return readClient();
  }
  if (!memory) {
    memory = seed();
  }
  return memory;
}

/** Servidor + pasada de hidratación: seed fijo e inmutable. */
export function getServerDemoSnapshot(): DemoStore {
  return SERVER_SNAPSHOT;
}

export function updateDemoStore(updater: (prev: DemoStore) => DemoStore) {
  write(updater(getDemoStore()));
}

export function resetDemoStore() {
  write(seed());
}
