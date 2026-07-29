export type UserRole = "admin" | "driver";
export type RouteStatus = "draft" | "active" | "done";
export type StopStatus = "pending" | "navigating" | "arrived" | "done";

export type LatLng = [number, number];

export type Profile = {
  id: string;
  role: UserRole;
  display_name: string;
  created_at: string;
};

export type Vehicle = {
  id: string;
  name: string;
  plate: string | null;
  active: boolean;
  created_at: string;
};

export type CleaningRoute = {
  id: string;
  name: string;
  status: RouteStatus;
  sort_order: number;
  scheduled_date: string | null;
  created_at: string;
};

export type RouteStop = {
  id: string;
  route_id: string;
  sort_order: number;
  label: string;
  address: string;
  lat: number;
  lng: number;
  status: StopStatus;
  created_at: string;
};

export type Assignment = {
  id: string;
  route_id: string;
  vehicle_id: string;
  driver_id: string;
  assigned_date: string;
  active_stop_index: number;
  created_at: string;
};

export type StopSession = {
  id: string;
  assignment_id: string;
  stop_id: string;
  arrived_at: string;
  departed_at: string | null;
  duration_seconds: number | null;
  created_at: string;
};

export type VehicleLocation = {
  vehicle_id: string;
  lat: number;
  lng: number;
  updated_at: string;
  updated_by: string | null;
};

/** UI stop shape used by map / lists */
export type Stop = {
  id: string;
  label: string;
  address: string;
  lat: number;
  lng: number;
  done: boolean;
  status?: StopStatus;
};

export function stopToLatLng(stop: Pick<Stop, "lat" | "lng">): LatLng {
  return [stop.lat, stop.lng];
}

export function routeStopToStop(s: RouteStop): Stop {
  return {
    id: s.id,
    label: s.label,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    done: s.status === "done",
    status: s.status,
  };
}
