export interface UsState {
  code: string;
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const US_STATES: UsState[] = [
  { code: 'AL', name: 'Alabama', lat: 32.8, lng: -86.8, zoom: 6.2 },
  { code: 'AK', name: 'Alaska', lat: 64.2, lng: -152.5, zoom: 3.4 },
  { code: 'AZ', name: 'Arizona', lat: 34.3, lng: -111.7, zoom: 5.8 },
  { code: 'AR', name: 'Arkansas', lat: 34.9, lng: -92.4, zoom: 6.3 },
  { code: 'CA', name: 'California', lat: 37.2, lng: -119.5, zoom: 5.2 },
  { code: 'CO', name: 'Colorado', lat: 39.0, lng: -105.5, zoom: 6.0 },
  { code: 'CT', name: 'Connecticut', lat: 41.6, lng: -72.7, zoom: 7.4 },
  { code: 'DE', name: 'Delaware', lat: 39.0, lng: -75.5, zoom: 7.6 },
  { code: 'DC', name: 'District of Columbia', lat: 38.907, lng: -77.037, zoom: 10.4 },
  { code: 'FL', name: 'Florida', lat: 28.1, lng: -81.6, zoom: 5.8 },
  { code: 'GA', name: 'Georgia', lat: 32.7, lng: -83.4, zoom: 6.2 },
  { code: 'HI', name: 'Hawaii', lat: 20.8, lng: -156.3, zoom: 6.2 },
  { code: 'ID', name: 'Idaho', lat: 44.4, lng: -114.6, zoom: 5.6 },
  { code: 'IL', name: 'Illinois', lat: 40.0, lng: -89.2, zoom: 6.0 },
  { code: 'IN', name: 'Indiana', lat: 39.9, lng: -86.3, zoom: 6.3 },
  { code: 'IA', name: 'Iowa', lat: 42.0, lng: -93.5, zoom: 6.2 },
  { code: 'KS', name: 'Kansas', lat: 38.5, lng: -98.3, zoom: 6.1 },
  { code: 'KY', name: 'Kentucky', lat: 37.5, lng: -85.3, zoom: 6.3 },
  { code: 'LA', name: 'Louisiana', lat: 31.0, lng: -92.0, zoom: 6.2 },
  { code: 'ME', name: 'Maine', lat: 45.4, lng: -69.2, zoom: 6.2 },
  { code: 'MD', name: 'Maryland', lat: 39.0, lng: -76.7, zoom: 7.0 },
  { code: 'MA', name: 'Massachusetts', lat: 42.3, lng: -71.8, zoom: 7.0 },
  { code: 'MI', name: 'Michigan', lat: 44.3, lng: -85.4, zoom: 5.8 },
  { code: 'MN', name: 'Minnesota', lat: 46.3, lng: -94.3, zoom: 5.7 },
  { code: 'MS', name: 'Mississippi', lat: 32.7, lng: -89.7, zoom: 6.2 },
  { code: 'MO', name: 'Missouri', lat: 38.4, lng: -92.5, zoom: 6.1 },
  { code: 'MT', name: 'Montana', lat: 47.0, lng: -109.6, zoom: 5.5 },
  { code: 'NE', name: 'Nebraska', lat: 41.5, lng: -99.8, zoom: 6.0 },
  { code: 'NV', name: 'Nevada', lat: 39.3, lng: -116.6, zoom: 5.7 },
  { code: 'NH', name: 'New Hampshire', lat: 43.7, lng: -71.6, zoom: 6.8 },
  { code: 'NJ', name: 'New Jersey', lat: 40.2, lng: -74.7, zoom: 7.0 },
  { code: 'NM', name: 'New Mexico', lat: 34.4, lng: -106.1, zoom: 5.9 },
  { code: 'NY', name: 'New York', lat: 42.9, lng: -75.5, zoom: 6.0 },
  { code: 'NC', name: 'North Carolina', lat: 35.5, lng: -79.4, zoom: 6.2 },
  { code: 'ND', name: 'North Dakota', lat: 47.4, lng: -100.5, zoom: 6.0 },
  { code: 'OH', name: 'Ohio', lat: 40.3, lng: -82.8, zoom: 6.3 },
  { code: 'OK', name: 'Oklahoma', lat: 35.6, lng: -97.5, zoom: 6.1 },
  { code: 'OR', name: 'Oregon', lat: 43.9, lng: -120.6, zoom: 5.8 },
  { code: 'PA', name: 'Pennsylvania', lat: 40.9, lng: -77.8, zoom: 6.3 },
  { code: 'RI', name: 'Rhode Island', lat: 41.7, lng: -71.6, zoom: 8.0 },
  { code: 'SC', name: 'South Carolina', lat: 33.9, lng: -80.9, zoom: 6.5 },
  { code: 'SD', name: 'South Dakota', lat: 44.4, lng: -100.2, zoom: 6.0 },
  { code: 'TN', name: 'Tennessee', lat: 35.8, lng: -86.4, zoom: 6.3 },
  { code: 'TX', name: 'Texas', lat: 31.5, lng: -99.3, zoom: 5.2 },
  { code: 'UT', name: 'Utah', lat: 39.3, lng: -111.7, zoom: 6.0 },
  { code: 'VT', name: 'Vermont', lat: 44.1, lng: -72.7, zoom: 7.0 },
  { code: 'VA', name: 'Virginia', lat: 37.5, lng: -78.8, zoom: 6.3 },
  { code: 'WA', name: 'Washington', lat: 47.4, lng: -120.5, zoom: 6.2 },
  { code: 'WV', name: 'West Virginia', lat: 38.6, lng: -80.6, zoom: 6.5 },
  { code: 'WI', name: 'Wisconsin', lat: 44.6, lng: -89.9, zoom: 6.0 },
  { code: 'WY', name: 'Wyoming', lat: 43.0, lng: -107.6, zoom: 5.9 },
];

export function stateByCode(code: string): UsState | undefined {
  return US_STATES.find((state) => state.code === code.toUpperCase());
}

export function stateByName(name: string): UsState | undefined {
  const needle = name.trim().toLowerCase();
  return US_STATES.find((state) => state.name.toLowerCase() === needle);
}

export function resolveStateQuery(query: string): UsState | null {
  const raw = query.trim().toLowerCase().replace(/\./g, '');
  if (!raw) return null;
  if (raw === 'washington dc' || raw === 'washington, dc' || raw === 'washington d.c' || raw === 'district of columbia') {
    return stateByCode('DC') ?? null;
  }
  if (raw.length === 2) return stateByCode(raw) ?? null;
  return stateByName(raw) ?? null;
}

export function shouldIgnoreLaunchLocation(locationLocked: boolean): boolean {
  return locationLocked;
}
