import type { GeoBounds, Park } from './types.ts';

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 1200;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function pointInBounds(lat: number, lng: number, bounds: GeoBounds): boolean {
  return lat <= bounds.north && lat >= bounds.south && lng <= bounds.east && lng >= bounds.west;
}

export function gpsToWorld(
  lat: number,
  lng: number,
  park: Park,
): { x: number; y: number; inside: boolean } {
  const { bounds } = park;
  const x = ((lng - bounds.west) / (bounds.east - bounds.west)) * WORLD_WIDTH;
  const y = ((bounds.north - lat) / (bounds.north - bounds.south)) * WORLD_HEIGHT;
  return {
    x: clamp(x, 24, WORLD_WIDTH - 24),
    y: clamp(y, 24, WORLD_HEIGHT - 24),
    inside: pointInBounds(lat, lng, bounds),
  };
}

export function worldToGps(x: number, y: number, park: Park): { lat: number; lng: number } {
  const { bounds } = park;
  return {
    lng: bounds.west + (x / WORLD_WIDTH) * (bounds.east - bounds.west),
    lat: bounds.north - (y / WORLD_HEIGHT) * (bounds.north - bounds.south),
  };
}

export function projectUsa(lat: number, lng: number): { x: number; y: number } {
  const minLng = -125;
  const maxLng = -66.5;
  const minLat = 24.4;
  const maxLat = 49.4;
  return {
    x: ((lng - minLng) / (maxLng - minLng)) * 100,
    y: ((maxLat - lat) / (maxLat - minLat)) * 100,
  };
}

export function nearestPark(
  lat: number,
  lng: number,
  parks: Park[],
): { park: Park; meters: number } | null {
  if (parks.length === 0) return null;
  let best = parks[0];
  let bestMeters = haversineMeters({ lat, lng }, best);
  for (const park of parks.slice(1)) {
    const meters = haversineMeters({ lat, lng }, park);
    if (meters < bestMeters) {
      best = park;
      bestMeters = meters;
    }
  }
  return { park: best, meters: bestMeters };
}
