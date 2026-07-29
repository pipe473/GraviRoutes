export type NominatimResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  importance: number;
};

/**
 * Geocodificación vía proxy local `/api/geocode` (Nominatim OSM).
 * Evita CORS y permite User-Agent en servidor.
 */
export async function searchAddress(
  query: string,
  options?: { limit?: number; signal?: AbortSignal },
): Promise<NominatimResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const params = new URLSearchParams({
    q: trimmed,
    limit: String(options?.limit ?? 5),
  });

  const response = await fetch(`/api/geocode?${params}`, {
    signal: options?.signal,
  });

  if (!response.ok) {
    throw new Error(`Geocode error: ${response.status}`);
  }

  return response.json() as Promise<NominatimResult[]>;
}

export function toLatLng(result: NominatimResult): [number, number] {
  return [Number(result.lat), Number(result.lon)];
}

export function shortLabel(displayName: string): string {
  const first = displayName.split(",")[0]?.trim();
  return first || displayName;
}
