import { NextResponse } from "next/server";
import type { NominatimResult } from "@/lib/nominatim";

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const limit = Math.min(Number(searchParams.get("limit") ?? 5) || 5, 10);

  if (q.length < 3) {
    return NextResponse.json([] satisfies NominatimResult[]);
  }

  const params = new URLSearchParams({
    q,
    format: "json",
    addressdetails: "0",
    limit: String(limit),
    countrycodes: "es",
  });

  const response = await fetch(`${NOMINATIM_BASE}/search?${params}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": "GraviRoutes/0.1 (cleaning-routes-app)",
    },
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    return NextResponse.json(
      { error: `Nominatim error: ${response.status}` },
      { status: 502 },
    );
  }

  const data = (await response.json()) as NominatimResult[];
  return NextResponse.json(data);
}
