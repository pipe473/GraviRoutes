import { beforeEach, describe, expect, it } from "vitest";
import {
  demoMarkArrived,
  demoPlayNext,
  demoRunFullRoute,
  demoSnapshotForAdmin,
  demoStartNavigation,
  demoUpsertLocation,
  getActiveStop,
  getOpenSession,
} from "@/lib/demo/api";
import { getDemoStore, resetDemoStore } from "@/lib/demo/store";
import { ARRIVAL_RADIUS_M, haversineMeters } from "@/lib/geo";
import {
  buildGoogleMapsStopUrl,
  buildWazeStopUrl,
} from "@/lib/navigation";

describe("mock backend — flujo conductor", () => {
  beforeEach(() => {
    resetDemoStore();
  });

  it("exige Play antes de marcar llegada", () => {
    const result = demoMarkArrived();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/Play/i);
    }
  });

  it("Play → llegada → cronómetro → Play siguiente cierra sesión", () => {
    expect(demoStartNavigation().ok).toBe(true);
    expect(getActiveStop()?.status).toBe("navigating");

    const t0 = new Date("2026-07-29T10:00:00.000Z");
    const arrived = demoMarkArrived(t0);
    expect(arrived.ok).toBe(true);
    expect(getOpenSession()?.arrived_at).toBe(t0.toISOString());
    expect(getActiveStop()?.status).toBe("arrived");

    const t1 = new Date("2026-07-29T10:02:30.000Z");
    const next = demoPlayNext(t1);
    expect(next.ok).toBe(true);
    if (next.ok) {
      expect(next.duration_seconds).toBe(150);
      expect(next.finished).toBe(false);
    }

    expect(getOpenSession()).toBeNull();
    expect(getDemoStore().assignments[0].active_stop_index).toBe(1);
    expect(getDemoStore().sessions[0].duration_seconds).toBe(150);
  });

  it("completa las 3 paradas y deja historial para admin", () => {
    const result = demoRunFullRoute(60);
    expect(result.routeStatus).toBe("done");
    expect(result.sessions).toHaveLength(3);
    expect(result.durations).toEqual([60, 60, 60]);
    expect(result.sessions.every((s) => s.departed_at && s.duration_seconds === 60)).toBe(
      true,
    );

    const admin = demoSnapshotForAdmin();
    expect(admin.sessions).toHaveLength(3);
    expect(admin.locations.length).toBeGreaterThan(0);
  });

  it("actualiza posición del vehículo (tracking mock)", () => {
    expect(demoUpsertLocation(40.41, -3.71).ok).toBe(true);
    const loc = getDemoStore().locations.find(
      (l) => l.vehicle_id === "demo-vehicle-1",
    );
    expect(loc?.lat).toBe(40.41);
    expect(loc?.lng).toBe(-3.71);
  });

  it("no permite Play siguiente sin llegada", () => {
    demoStartNavigation();
    const next = demoPlayNext();
    expect(next.ok).toBe(false);
  });
});

describe("geocerca y deep links", () => {
  it("detecta llegada dentro del radio", () => {
    const stop = { lat: 40.4155, lng: -3.7074 };
    const near = { lat: 40.4156, lng: -3.7075 };
    const far = { lat: 40.5, lng: -3.8 };
    expect(haversineMeters(near, stop)).toBeLessThan(ARRIVAL_RADIUS_M);
    expect(haversineMeters(far, stop)).toBeGreaterThan(ARRIVAL_RADIUS_M);
  });

  it("genera enlaces externos Waze y Google Maps", () => {
    const g = buildGoogleMapsStopUrl(40.4155, -3.7074);
    const w = buildWazeStopUrl(40.4155, -3.7074);
    expect(g).toContain("https://www.google.com/maps/dir/");
    expect(g).toContain("40.4155");
    expect(w).toContain("https://waze.com/ul");
    expect(w).toContain("navigate=yes");
  });
});
