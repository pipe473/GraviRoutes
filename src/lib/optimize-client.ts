import {
  formatOptimizeSummary,
  optimizeByHaversine,
  type OptimizePoint,
  type OptimizeResult,
} from "@/lib/optimize-route";

export async function requestOptimizeRoute(
  stops: OptimizePoint[],
): Promise<OptimizeResult> {
  try {
    const res = await fetch("/api/optimize-route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stops }),
    });
    if (res.ok) {
      return (await res.json()) as OptimizeResult;
    }
  } catch {
    // red caída → local
  }
  return optimizeByHaversine(stops);
}

export { formatOptimizeSummary };
