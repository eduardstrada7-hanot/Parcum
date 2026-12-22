import { hashString, slugify } from './hash.ts';
import type { GeoBounds, Park, ParkLayout } from './types.ts';

export interface NominatimResult {
  place_id?: number;
  osm_type?: string;
  osm_id?: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  type?: string;
  class?: string;
  boundingbox?: [string, string, string, string];
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    state?: string;
    county?: string;
  };
}

const PARKISH = /(park|square|garden|green|commons|plaza|esplanade|trail|lake|beach|preserve|playground)/i;

export function isParkLike(result: NominatimResult): boolean {
  const haystack = `${result.display_name} ${result.name ?? ''} ${result.type ?? ''} ${result.class ?? ''}`;
  if (result.class === 'leisure' && ['park', 'garden', 'nature_reserve', 'playground', 'recreation_ground'].includes(result.type ?? '')) {
    return true;
  }
  return PARKISH.test(haystack);
}

function stateCode(state?: string): string {
  if (!state) return 'US';
  const map: Record<string, string> = {
    Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO',
    Connecticut: 'CT', Delaware: 'DE', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID',
    Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA',
    Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN',
    Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV',
    'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
    'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR',
    Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD',
    Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA',
    'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY', 'District of Columbia': 'DC',
  };
  return map[state] ?? state.slice(0, 2).toUpperCase();
}

function boundsFromResult(result: NominatimResult, lat: number, lng: number): GeoBounds {
  if (result.boundingbox && result.boundingbox.length === 4) {
    const south = Number(result.boundingbox[0]);
    const north = Number(result.boundingbox[1]);
    const west = Number(result.boundingbox[2]);
    const east = Number(result.boundingbox[3]);
    if ([south, north, west, east].every(Number.isFinite) && north > south && east > west) {
      return { north, south, east, west };
    }
  }
  return {
    north: lat + 0.004,
    south: lat - 0.004,
    east: lng + 0.005,
    west: lng - 0.005,
  };
}

function layoutFromBounds(bounds: GeoBounds): ParkLayout {
  const latSpan = bounds.north - bounds.south;
  const lngSpan = bounds.east - bounds.west;
  const ratio = Math.max(latSpan, lngSpan) / Math.max(0.0001, Math.min(latSpan, lngSpan));
  if (ratio > 3.2) return 'linear';
  if (latSpan < 0.004 && lngSpan < 0.005) return 'plaza-square';
  return 'meadow';
}

export function parkFromNominatim(result: NominatimResult): Park | null {
  const lat = Number(result.lat);
  const lng = Number(result.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (!isParkLike(result)) return null;

  const name = result.name || result.display_name.split(',')[0]?.trim() || 'Discovered Park';
  const city =
    result.address?.city ||
    result.address?.town ||
    result.address?.village ||
    result.address?.municipality ||
    result.address?.county ||
    'United States';
  const state = stateCode(result.address?.state);
  const osmKey = `${result.osm_type ?? 'place'}-${result.osm_id ?? result.place_id ?? hashString(result.display_name)}`;
  const slug = `osm-${slugify(`${name}-${city}`)}-${String(result.osm_id ?? result.place_id ?? hashString(osmKey)).slice(-6)}`;
  const bounds = boundsFromResult(result, lat, lng);
  const layout = layoutFromBounds(bounds);

  return {
    id: slug,
    slug,
    name,
    city,
    state,
    lat,
    lng,
    bounds,
    blurb: `${name} in ${city}, discovered from OpenStreetMap and opened as a live Parcum park world.`,
    acreage: Math.max(1, Math.round(((bounds.north - bounds.south) * 69) * ((bounds.east - bounds.west) * 54.6) * 640)),
    biome: layout === 'plaza-square' ? 'urban' : 'meadow',
    layout,
    seed: hashString(slug),
    landmarks: ['Arrival Lawn', 'Discovery Path', 'Lantern Grove'],
    source: 'osm',
  };
}

export function dedupeDiscoveredParks(discovered: Park[], curated: Park[]): Park[] {
  return discovered.filter((park) => {
    return !curated.some((item) => {
      const sameName = item.name.toLowerCase() === park.name.toLowerCase();
      const sameCity = item.city.toLowerCase() === park.city.toLowerCase();
      const close = Math.hypot(item.lat - park.lat, item.lng - park.lng) < 0.02;
      return (sameName && sameCity) || (sameName && close);
    });
  });
}

export function nominatimQuery(query: string): string {
  return /(park|square|garden|green|commons|plaza|esplanade)/i.test(query) ? query : `${query} park`;
}

export function nominatimSearchUrl(query: string): string {
  const params = new URLSearchParams({
    q: nominatimQuery(query),
    countrycodes: 'us',
    format: 'jsonv2',
    addressdetails: '1',
    limit: '8',
  });
  return `https://nominatim.openstreetmap.org/search?${params.toString()}`;
}
