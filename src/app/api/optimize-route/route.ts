import { NextResponse } from "next/server";
import {
  buildHaversineMatrix,
  optimizeByHaversine,
  optimizeWithMatrix,
  type OptimizePoint,
} from "@/lib/optimize-route";

const OSRM_TABLE = "https://router.project-osrm.org/table/v1/driving";

type Body = {
  stops: OptimizePoint[];
};

async function fetchOsrmMatrix(
  points: OptimizePoint[],
): Promise<number[][] | null> {
  if (points.length < 2) return null;

  const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `${OSRM_TABLE}/${coords}?annotations=duration`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      code?: string;
      durations?: (number | null)[][];
    };
    if (data.code !== "Ok" || !data.durations) return null;

    return data.durations.map((row) =>
      row.map((cell) => (cell == null || Number.isNaN(cell) ? 1e9 : cell)),
    );
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const stops = (body.stops ?? []).filter(
    (s) =>
      s &&
      typeof s.id === "string" &&
      typeof s.lat === "number" &&
      typeof s.lng === "number",
  );

  if (stops.length < 2) {
    return NextResponse.json({
      orderedIds: stops.map((s) => s.id),
      totalBefore: 0,
      totalAfter: 0,
      saved: 0,
      unit: "seconds",
      source: "haversine",
      message: "Se necesitan al menos 2 paradas",
    });
  }

  if (stops.length > 25) {
    return NextResponse.json(
      { error: "Máximo 25 paradas por optimización" },
      { status: 400 },
    );
  }

  const osrm = await fetchOsrmMatrix(stops);
  if (osrm) {
    const result = optimizeWithMatrix(stops, osrm, "seconds", "osrm");
    return NextResponse.json(result);
  }

  // Fallback gratuito sin red / OSRM caído: distancia a vuelo de pájaro
  const result = optimizeWithMatrix(
    stops,
    buildHaversineMatrix(stops),
    "meters",
    "haversine",
  );
  return NextResponse.json({
    ...result,
    // also expose haversine helper for clients that want local-only
    fallback: true,
  });
}

/** Optimización local pura (tests / sin red) */
export function optimizeLocal(stops: OptimizePoint[]) {
  return optimizeByHaversine(stops);
}
