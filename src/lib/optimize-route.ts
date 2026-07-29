import { haversineMeters } from "@/lib/geo";

export type OptimizePoint = {
  id: string;
  lat: number;
  lng: number;
};

export type OptimizeResult = {
  orderedIds: string[];
  totalBefore: number;
  totalAfter: number;
  saved: number;
  /** Unidad del coste: segundos (OSRM) o metros (haversine) */
  unit: "seconds" | "meters";
  source: "osrm" | "haversine";
};

/** Coste de un recorrido según matriz e índices */
export function pathCost(order: number[], matrix: number[][]): number {
  let total = 0;
  for (let i = 0; i < order.length - 1; i++) {
    total += matrix[order[i]][order[i + 1]];
  }
  return total;
}

/** Vecino más cercano desde un índice de inicio */
export function nearestNeighborOrder(
  matrix: number[][],
  startIndex = 0,
): number[] {
  const n = matrix.length;
  if (n === 0) return [];
  if (n === 1) return [0];

  const visited = new Set<number>([startIndex]);
  const order = [startIndex];
  let current = startIndex;

  while (visited.size < n) {
    let best = -1;
    let bestCost = Infinity;
    for (let j = 0; j < n; j++) {
      if (visited.has(j)) continue;
      const c = matrix[current][j];
      if (c < bestCost) {
        bestCost = c;
        best = j;
      }
    }
    if (best < 0) break;
    visited.add(best);
    order.push(best);
    current = best;
  }

  return order;
}

/** Mejora 2-opt (open path, no vuelve al inicio) */
export function twoOptImprove(order: number[], matrix: number[][]): number[] {
  if (order.length < 4) return order;
  let best = [...order];
  let improved = true;

  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 2; i++) {
      for (let k = i + 1; k < best.length - 1; k++) {
        const a = best[i];
        const b = best[i + 1];
        const c = best[k];
        const d = best[k + 1];
        const before = matrix[a][b] + matrix[c][d];
        const after = matrix[a][c] + matrix[b][d];
        if (after + 1e-9 < before) {
          const next = [
            ...best.slice(0, i + 1),
            ...best.slice(i + 1, k + 1).reverse(),
            ...best.slice(k + 1),
          ];
          best = next;
          improved = true;
        }
      }
    }
  }

  return best;
}

/**
 * Elige el mejor inicio, NN + 2-opt.
 * Para rutas de limpieza no forzamos volver al origen.
 */
export function optimizeOpenPath(matrix: number[][]): number[] {
  const n = matrix.length;
  if (n <= 1) return Array.from({ length: n }, (_, i) => i);

  let bestOrder = nearestNeighborOrder(matrix, 0);
  let bestCost = pathCost(bestOrder, matrix);

  for (let start = 0; start < n; start++) {
    let order = nearestNeighborOrder(matrix, start);
    order = twoOptImprove(order, matrix);
    const cost = pathCost(order, matrix);
    if (cost < bestCost) {
      bestCost = cost;
      bestOrder = order;
    }
  }

  return bestOrder;
}

export function buildHaversineMatrix(points: OptimizePoint[]): number[][] {
  const n = points.length;
  const matrix = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      matrix[i][j] = haversineMeters(points[i], points[j]);
    }
  }
  return matrix;
}

export function optimizeWithMatrix(
  points: OptimizePoint[],
  matrix: number[][],
  unit: "seconds" | "meters",
  source: "osrm" | "haversine",
): OptimizeResult {
  const identity = points.map((_, i) => i);
  const totalBefore = pathCost(identity, matrix);
  const orderIdx = optimizeOpenPath(matrix);
  const totalAfter = pathCost(orderIdx, matrix);

  return {
    orderedIds: orderIdx.map((i) => points[i].id),
    totalBefore,
    totalAfter,
    saved: Math.max(0, totalBefore - totalAfter),
    unit,
    source,
  };
}

export function optimizeByHaversine(points: OptimizePoint[]): OptimizeResult {
  if (points.length <= 1) {
    return {
      orderedIds: points.map((p) => p.id),
      totalBefore: 0,
      totalAfter: 0,
      saved: 0,
      unit: "meters",
      source: "haversine",
    };
  }
  return optimizeWithMatrix(
    points,
    buildHaversineMatrix(points),
    "meters",
    "haversine",
  );
}

export function formatOptimizeSummary(result: OptimizeResult): string {
  if (result.unit === "seconds") {
    const beforeMin = Math.round(result.totalBefore / 60);
    const afterMin = Math.round(result.totalAfter / 60);
    const savedMin = Math.round(result.saved / 60);
    return `~${beforeMin} → ~${afterMin} min de trayecto (−${savedMin} min, ${result.source})`;
  }
  const beforeKm = (result.totalBefore / 1000).toFixed(1);
  const afterKm = (result.totalAfter / 1000).toFixed(1);
  const savedKm = (result.saved / 1000).toFixed(1);
  return `~${beforeKm} → ~${afterKm} km (−${savedKm} km, ${result.source})`;
}
