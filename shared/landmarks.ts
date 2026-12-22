import type { Park } from './types.ts';
import type { ParkGeometry, ParkGeometryFeature } from './geometry.ts';

export interface ParkLandmark {
  name: string;
  artist?: string;
  kind: 'statue' | 'fountain' | 'bridge' | 'pavilion' | 'garden' | 'lamp' | 'bench';
  dLat: number;
  dLng: number;
}

const LANDMARKS: Record<string, ParkLandmark[]> = {
  'rittenhouse-square': [
    { name: 'Central Reflecting Fountain', kind: 'fountain', dLat: 0, dLng: 0 },
    { name: 'Lion Crushing a Serpent', artist: 'Antoine-Louis Barye', kind: 'statue', dLat: 0.00018, dLng: -0.00022 },
    { name: 'Billy the Goat', artist: 'Albert Laessle', kind: 'statue', dLat: -0.00016, dLng: 0.0002 },
    { name: 'Stone Balustrade', kind: 'pavilion', dLat: 0.00042, dLng: 0 },
    { name: 'Flowerbed Walk', kind: 'garden', dLat: -0.00028, dLng: -0.0003 },
    { name: 'Promenade Lamp', kind: 'lamp', dLat: 0.00022, dLng: 0.00034 },
    { name: 'Lawn Bench', kind: 'bench', dLat: -0.0003, dLng: 0.00028 },
  ],
  'central-park': [
    { name: 'Bethesda Fountain', kind: 'fountain', dLat: -0.0024, dLng: 0.0004 },
    { name: 'Bow Bridge', kind: 'bridge', dLat: -0.0012, dLng: -0.0011 },
    { name: 'Bethesda Terrace', kind: 'pavilion', dLat: -0.0021, dLng: 0.0002 },
  ],
  'millennium-park': [
    { name: 'Cloud Gate', kind: 'statue', dLat: 0.0002, dLng: -0.0003 },
    { name: 'Crown Fountain', kind: 'fountain', dLat: -0.0004, dLng: 0.0005 },
    { name: 'Pritzker Pavilion', kind: 'pavilion', dLat: 0.0005, dLng: 0.0002 },
  ],
  'washington-square-park': [
    { name: 'Washington Arch', kind: 'statue', dLat: 0.0005, dLng: 0 },
    { name: 'Central Fountain', kind: 'fountain', dLat: 0, dLng: 0 },
  ],
  'grant-park': [{ name: 'Buckingham Fountain', kind: 'fountain', dLat: 0, dLng: 0 }],
};

export function landmarksForPark(park: Park): ParkGeometryFeature[] {
  const listed = LANDMARKS[park.slug] ?? park.landmarks.map((name, index) => ({
    name,
    kind: (index % 2 === 0 ? 'statue' : 'fountain') as ParkLandmark['kind'],
    dLat: (index - 1) * 0.00018,
    dLng: (index % 2 === 0 ? -1 : 1) * 0.00016,
  }));
  return listed.map((landmark) => ({
    kind: landmark.kind === 'fountain' ? 'water' : 'amenity',
    name: landmark.name,
    artist: landmark.artist,
    detail: landmark.kind,
    geometry: { type: 'Point', coordinates: [park.lng + landmark.dLng, park.lat + landmark.dLat] },
  }));
}

export function withParkLandmarks(park: Park, geometry: ParkGeometry): ParkGeometry {
  const extras = landmarksForPark(park);
  const names = new Set(geometry.features.map((feature) => feature.name).filter(Boolean));
  return {
    ...geometry,
    features: [...geometry.features, ...extras.filter((feature) => !feature.name || !names.has(feature.name))],
  };
}
