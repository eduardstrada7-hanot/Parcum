export interface LocatedPlace {
  lat: number;
  lng: number;
  city: string;
  state: string;
  source: 'gps' | 'ip' | 'fallback';
}

export function isFiniteCoord(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export function chooseLaunchLocation(gps: LocatedPlace | null, ip: LocatedPlace | null): LocatedPlace {
  if (gps && isFiniteCoord(gps.lat, gps.lng)) return { ...gps, source: 'gps' };
  if (ip && isFiniteCoord(ip.lat, ip.lng)) return { ...ip, source: 'ip' };
  return {
    lat: 39.9526,
    lng: -75.1652,
    city: 'Philadelphia',
    state: 'PA',
    source: 'fallback',
  };
}

export function formatMiles(meters: number): string {
  const miles = meters / 1609.344;
  if (miles < 0.1) return `${Math.max(0.1, Math.round(miles * 10) / 10).toFixed(1)} mi`;
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

export function questBanner(place: LocatedPlace): string {
  return `Your Quest Begins • ${place.city}, ${place.state}`;
}
