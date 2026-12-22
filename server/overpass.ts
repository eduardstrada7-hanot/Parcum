const ENDPOINTS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.osm.ch/api/interpreter',
];

export async function queryOverpass<T>(query: string): Promise<T> {
  let lastError: unknown;
  for (const endpoint of ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'ParcumParkDiscovery/1.0 (https://github.com/eduardstrada7-hanot/Parcum)',
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(18000),
      });
      if (!response.ok) {
        lastError = new Error(`overpass ${response.status}`);
        continue;
      }
      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('json')) {
        lastError = new Error('overpass returned non-json');
        continue;
      }
      return (await response.json()) as T;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('overpass unavailable');
}
