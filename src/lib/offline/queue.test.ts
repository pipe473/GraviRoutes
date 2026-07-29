import { beforeEach, describe, expect, it } from "vitest";
import {
  clearOfflineQueue,
  enqueueOfflineAction,
  getOfflineQueue,
  getOfflineQueueCount,
} from "@/lib/offline/queue";

describe("cola offline", () => {
  beforeEach(() => {
    clearOfflineQueue();
  });

  it("encola acciones en orden", () => {
    enqueueOfflineAction({ type: "start_navigation", stopId: "s1" });
    enqueueOfflineAction({
      type: "mark_arrived",
      stopId: "s1",
      assignmentId: "a1",
      sessionId: "sess1",
      arrivedAt: new Date().toISOString(),
    });
    expect(getOfflineQueueCount()).toBe(2);
    expect(getOfflineQueue()[0].type).toBe("start_navigation");
    expect(getOfflineQueue()[1].type).toBe("mark_arrived");
  });

  it("colapsa ubicaciones del mismo vehículo", () => {
    enqueueOfflineAction({
      type: "upsert_location",
      vehicleId: "v1",
      driverId: "d1",
      lat: 1,
      lng: 2,
      updatedAt: "t1",
    });
    enqueueOfflineAction({
      type: "upsert_location",
      vehicleId: "v1",
      driverId: "d1",
      lat: 3,
      lng: 4,
      updatedAt: "t2",
    });
    const queue = getOfflineQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({
      type: "upsert_location",
      lat: 3,
      lng: 4,
    });
  });
});
