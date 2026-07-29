import { describe, expect, it } from "vitest";
import {
  buildHaversineMatrix,
  nearestNeighborOrder,
  optimizeByHaversine,
  optimizeOpenPath,
  pathCost,
  twoOptImprove,
} from "@/lib/optimize-route";

describe("optimización de orden de paradas", () => {
  const points = [
    { id: "a", lat: 40.42, lng: -3.71 }, // NW
    { id: "b", lat: 40.4, lng: -3.69 }, // SE far
    { id: "c", lat: 40.415, lng: -3.705 }, // near a
    { id: "d", lat: 40.405, lng: -3.695 }, // near b
  ];

  it("NN + 2-opt reduce el coste vs orden original en zigzag", () => {
    const matrix = buildHaversineMatrix(points);
    // Orden malo: a → b → c → d (salta lejos y vuelve)
    const badOrder = [0, 1, 2, 3];
    const optimized = optimizeOpenPath(matrix);
    expect(pathCost(optimized, matrix)).toBeLessThanOrEqual(
      pathCost(badOrder, matrix),
    );
  });

  it("optimizeByHaversine devuelve todos los ids", () => {
    const result = optimizeByHaversine(points);
    expect(result.orderedIds).toHaveLength(4);
    expect(new Set(result.orderedIds)).toEqual(
      new Set(["a", "b", "c", "d"]),
    );
    expect(result.source).toBe("haversine");
    expect(result.saved).toBeGreaterThanOrEqual(0);
  });

  it("una sola parada no cambia nada", () => {
    const result = optimizeByHaversine([{ id: "x", lat: 1, lng: 2 }]);
    expect(result.orderedIds).toEqual(["x"]);
    expect(result.saved).toBe(0);
  });

  it("2-opt no rompe el tamaño del tour", () => {
    const matrix = buildHaversineMatrix(points);
    const nn = nearestNeighborOrder(matrix, 0);
    const improved = twoOptImprove(nn, matrix);
    expect(improved).toHaveLength(nn.length);
    expect(new Set(improved)).toEqual(new Set(nn));
  });
});
