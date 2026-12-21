import { dedupeDiscoveredParks } from './discover.ts';
import { haversineMeters } from './geo.ts';
import { hashString, slugify } from './hash.ts';
import type { Park } from './types.ts';

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number };
}

export interface NearbyPark extends Park {
  meters: number;
  distanceLabel: string;
}

export function clampRadius(radiusMeters: number): number {
  if (!Number.isFinite(radiusMeters)) return 8000;
  return Math.min(25000, Math.max(500, Math.round(radiusMeters)));
}

export function parkFromOverpass(element: OverpassElement, city: string, state: string): Park | null {
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;
  const name = element.tags?.name?.trim();
  if (!name || lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const leisure = element.tags?.leisure ?? element.tags?.boundary ?? 'park';
  if (!['park', 'garden', 'nature_reserve', 'national_park'].includes(leisure) && element.tags?.boundary !== 'national_park') {
    return null;
  }
  const slug = `osm-${slugify(`${name}-${city}`)}-${String(element.id).slice(-6)}`;
  const south = element.bounds?.minlat ?? lat - 0.003;
  const north = element.bounds?.maxlat ?? lat + 0.003;
  const west = element.bounds?.minlon ?? lng - 0.0035;
  const east = element.bounds?.maxlon ?? lng + 0.0035;
  return {
    id: slug,
    slug,
    name,
    city: element.tags?.['addr:city'] || city,
    state,
    lat,
    lng,
    bounds: { north, south, east, west },
    blurb: `${name} is a real local park opened as a live Parcum park world.`,
    acreage: Math.max(1, Math.round(((north - south) * 69) * ((east - west) * 54.6) * 640)),
    biome: leisure === 'garden' ? 'garden' : 'urban',
    layout: leisure === 'garden' ? 'garden' : 'meadow',
    seed: hashString(slug),
    landmarks: ['Arrival Lawn', 'Local Path', 'Gathering Grove'],
    source: 'osm',
  };
}

export function mergeNearbyParks(
  curated: Park[],
  discovered: Park[],
  origin: { lat: number; lng: number },
  radiusMeters: number,
  formatDistance: (meters: number) => string,
): NearbyPark[] {
  const unique = [...curated, ...dedupeDiscoveredParks(discovered, curated)];
  return unique
    .map((park) => {
      const meters = haversineMeters(origin, park);
      return { ...park, meters, distanceLabel: formatDistance(meters) };
    })
    .filter((park) => park.meters <= radiusMeters)
    .sort((a, b) => a.meters - b.meters || a.name.localeCompare(b.name));
}

export function overpassNearbyQuery(lat: number, lng: number, radiusMeters: number): string {
  const radius = clampRadius(radiusMeters);
  return `[out:json][timeout:20];
(
  nwr["leisure"="park"](around:${radius},${lat},${lng});
  nwr["leisure"="garden"](around:${radius},${lat},${lng});
  nwr["leisure"="nature_reserve"](around:${radius},${lat},${lng});
  nwr["boundary"="national_park"](around:${radius},${lat},${lng});
);
out center tags bb;`;
}
