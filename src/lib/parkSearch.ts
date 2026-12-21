import { dedupeDiscoveredParks, nominatimSearchUrl, parkFromNominatim, type NominatimResult } from '../../shared/discover.ts';
import { PARKS } from '../../shared/parks.ts';
import type { Park } from '../../shared/types.ts';
import { loadJson, saveJson } from './storage.ts';

const CACHE_KEY = 'osm-search-cache';
const MIN_INTERVAL_MS = 1100;
let lastRequestAt = 0;

interface CacheEntry {
  at: number;
  parks: Park[];
}

function readCache(): Record<string, CacheEntry> {
  return loadJson(CACHE_KEY, {});
}

function writeCache(query: string, parks: Park[]): void {
  const cache = readCache();
  cache[query.toLowerCase()] = { at: Date.now(), parks };
  saveJson(CACHE_KEY, cache);
}

async function waitForSlot(): Promise<void> {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();
}

async function fetchNominatim(query: string): Promise<NominatimResult[]> {
  await waitForSlot();
  const response = await fetch(nominatimSearchUrl(query), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Nominatim ${response.status}`);
  return (await response.json()) as NominatimResult[];
}

export async function searchUsParks(query: string, backendLive: boolean): Promise<Park[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  const cached = readCache()[trimmed.toLowerCase()];
  if (cached && Date.now() - cached.at < 1000 * 60 * 60 * 12) return cached.parks;

  try {
    if (backendLive) {
      const response = await fetch(`/api/parks/search?q=${encodeURIComponent(trimmed)}`, {
        signal: AbortSignal.timeout(7000),
      });
      if (response.ok) {
        const parks = dedupeDiscoveredParks((await response.json()) as Park[], PARKS);
        writeCache(trimmed, parks);
        return parks;
      }
    }
    const results = await fetchNominatim(trimmed);
    const parks = dedupeDiscoveredParks(
      results.map(parkFromNominatim).filter((park): park is Park => Boolean(park)),
      PARKS,
    );
    writeCache(trimmed, parks);
    return parks;
  } catch {
    return cached?.parks ?? [];
  }
}
