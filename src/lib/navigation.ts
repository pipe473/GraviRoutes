/**
 * Enlaces externos de navegación (sin APIs de pago).
 */

export function buildGoogleMapsStopUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

export function buildWazeStopUrl(lat: number, lng: number): string {
  return `https://waze.com/ul?ll=${lat}%2C${lng}&navigate=yes`;
}

export function buildGoogleMapsDirUrl(
  stops: { lat: number; lng: number }[],
): string | null {
  if (stops.length === 0) return null;

  if (stops.length === 1) {
    return buildGoogleMapsStopUrl(stops[0].lat, stops[0].lng);
  }

  const origin = stops[0];
  const destination = stops[stops.length - 1];
  const waypoints = stops.slice(1, -1);

  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    travelmode: "driving",
  });

  if (waypoints.length > 0) {
    params.set(
      "waypoints",
      waypoints.map((w) => `${w.lat},${w.lng}`).join("|"),
    );
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
