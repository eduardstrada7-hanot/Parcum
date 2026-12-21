export interface CityPark {
  city: string;
  state: string;
  lat: number;
  lng: number;
}

export interface CityOption {
  city: string;
  state: string;
  count: number;
  lat: number;
  lng: number;
}

export function citiesForParks(parks: CityPark[], state?: string | null): CityOption[] {
  const groups = new Map<string, CityPark[]>();
  for (const park of parks) {
    if (state && park.state !== state) continue;
    const city = park.city.trim();
    if (!city) continue;
    const key = `${park.state}:${city.toLowerCase()}`;
    const list = groups.get(key) ?? [];
    list.push(park);
    groups.set(key, list);
  }
  return [...groups.values()]
    .map((list) => ({
      city: list[0].city,
      state: list[0].state,
      count: list.length,
      lat: list.reduce((sum, park) => sum + park.lat, 0) / list.length,
      lng: list.reduce((sum, park) => sum + park.lng, 0) / list.length,
    }))
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
}

export function parksInCity<T extends CityPark>(parks: T[], city: string | null, state?: string | null): T[] {
  if (!city) return parks;
  const needle = city.trim().toLowerCase();
  return parks.filter((park) => park.city.trim().toLowerCase() === needle && (!state || park.state === state));
}
