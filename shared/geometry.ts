import type { GeoBounds, Park } from './types.ts';

export type GeometryKind = 'boundary' | 'path' | 'water' | 'green' | 'tree' | 'amenity';

export interface ParkGeometryFeature {
  kind: GeometryKind;
  name?: string;
  artist?: string;
  detail?: string;
  geometry:
    | { type: 'Point'; coordinates: [number, number] }
    | { type: 'LineString'; coordinates: [number, number][] }
    | { type: 'Polygon'; coordinates: [number, number][][] };
}

export interface ParkGeometry {
  slug: string;
  source: 'overpass' | 'cache' | 'fallback';
  version?: number;
  features: ParkGeometryFeature[];
}

export const GEOMETRY_VERSION = 3;

interface OverpassGeomElement {
  type: string;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: Array<{ lat: number; lon: number }>;
}

function kindFor(tags: Record<string, string> | undefined): GeometryKind | null {
  if (!tags) return null;
  if (tags.leisure === 'park' || tags.boundary === 'national_park') return 'boundary';
  if (['footway', 'path', 'pedestrian', 'cycleway', 'steps'].includes(tags.highway ?? '')) return 'path';
  if (tags.natural === 'water' || tags.waterway || tags.amenity === 'fountain' || tags.landuse === 'flowerbed') return tags.landuse === 'flowerbed' ? 'green' : 'water';
  if (
    tags.leisure === 'pitch' ||
    tags.leisure === 'playground' ||
    tags.natural === 'wood' ||
    tags.natural === 'grassland' ||
    tags.landuse === 'grass' ||
    tags.landuse === 'meadow' ||
    tags.landuse === 'forest'
  ) {
    return 'green';
  }
  if (tags.natural === 'tree' || tags.natural === 'tree_row') return 'tree';
  if (tags.barrier === 'wall' || tags.barrier === 'balustrade' || tags.barrier === 'fence') return 'path';
  if (
    tags.amenity === 'bench' ||
    tags.amenity === 'fountain' ||
    tags.highway === 'street_lamp' ||
    tags.historic === 'monument' ||
    tags.historic === 'memorial' ||
    tags.historic === 'artwork' ||
    tags.tourism === 'artwork' ||
    tags.artwork_type === 'statue' ||
    tags.artwork_type === 'sculpture' ||
    tags.building === 'pavilion' ||
    tags.building === 'gazebo' ||
    tags.building === 'kiosk' ||
    tags.building === 'roof' ||
    tags.bridge === 'yes' ||
    tags.leisure === 'garden' ||
    tags.leisure === 'pitch' ||
    tags.leisure === 'playground'
  ) {
    return tags.amenity === 'fountain' ? 'water' : tags.leisure === 'garden' || tags.leisure === 'pitch' || tags.leisure === 'playground' ? 'green' : 'amenity';
  }
  return null;
}

function detailFor(tags: Record<string, string> | undefined): string | undefined {
  if (!tags) return undefined;
  if (tags.amenity === 'fountain') return 'fountain';
  if (tags.landuse === 'flowerbed') return 'flowerbed';
  if (tags.amenity === 'bench') return 'bench';
  if (tags.highway === 'street_lamp') return 'lamp';
  if (tags.barrier === 'wall' || tags.barrier === 'balustrade' || tags.barrier === 'fence') return 'fence';
  if (
    tags.historic === 'monument' ||
    tags.historic === 'memorial' ||
    tags.historic === 'artwork' ||
    tags.tourism === 'artwork' ||
    tags.artwork_type === 'statue' ||
    tags.artwork_type === 'sculpture'
  ) return 'statue';
  if (tags.building === 'pavilion' || tags.building === 'gazebo' || tags.building === 'kiosk') return 'pavilion';
  if (tags.bridge === 'yes') return 'bridge';
  if (tags.leisure === 'garden') return 'garden';
  if (tags.leisure === 'pitch') return 'pitch';
  if (tags.leisure === 'playground') return 'playground';
  if (tags.natural === 'tree_row') return 'tree-row';
  if (tags.natural === 'tree') return tags.leaf_type === 'needleleaved' ? 'evergreen' : tags.genus === 'Acer' ? 'maple' : 'oak';
  return undefined;
}

function artistFor(tags: Record<string, string> | undefined): string | undefined {
  const artist = tags?.artist_name || tags?.artist;
  return artist?.trim() || undefined;
}

function lineFrom(geometry: Array<{ lat: number; lon: number }> | undefined): [number, number][] {
  return (geometry ?? [])
    .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lon))
    .map((point) => [point.lon, point.lat]);
}

export function geometryFromOverpass(slug: string, elements: OverpassGeomElement[]): ParkGeometry {
  const features: ParkGeometryFeature[] = [];
  for (const element of elements) {
    const kind = kindFor(element.tags);
    if (!kind) continue;
    if (element.type === 'node' && element.lat != null && element.lon != null) {
      features.push({
        kind: kind === 'boundary' ? 'amenity' : kind,
        name: element.tags?.name,
        artist: artistFor(element.tags),
        detail: detailFor(element.tags),
        geometry: { type: 'Point', coordinates: [element.lon, element.lat] },
      });
      continue;
    }
    const line = lineFrom(element.geometry);
    if (line.length < 2) continue;
    const closed = line.length >= 4 && line[0][0] === line[line.length - 1][0] && line[0][1] === line[line.length - 1][1];
    if (closed && (kind === 'boundary' || kind === 'water' || kind === 'green')) {
      features.push({ kind, name: element.tags?.name, artist: artistFor(element.tags), detail: detailFor(element.tags), geometry: { type: 'Polygon', coordinates: [line] } });
    } else {
      features.push({ kind: kind === 'boundary' ? 'path' : kind, name: element.tags?.name, artist: artistFor(element.tags), detail: detailFor(element.tags), geometry: { type: 'LineString', coordinates: line } });
    }
  }
  return { slug, source: 'overpass', version: GEOMETRY_VERSION, features };
}

export function fallbackParkGeometry(park: Park): ParkGeometry {
  const { bounds } = park;
  const ring: [number, number][] = [
    [bounds.west, bounds.south],
    [bounds.east, bounds.south],
    [bounds.east, bounds.north],
    [bounds.west, bounds.north],
    [bounds.west, bounds.south],
  ];
  return {
    slug: park.slug,
    source: 'fallback',
    version: GEOMETRY_VERSION,
    features: [
      { kind: 'boundary', name: park.name, geometry: { type: 'Polygon', coordinates: [ring] } },
      {
        kind: 'path',
        geometry: {
          type: 'LineString',
          coordinates: [
            [bounds.west, park.lat],
            [bounds.east, park.lat],
          ],
        },
      },
      {
        kind: 'path',
        geometry: {
          type: 'LineString',
          coordinates: [
            [park.lng, bounds.south],
            [park.lng, bounds.north],
          ],
        },
      },
      { kind: 'water', name: 'Fountain', detail: 'fountain', geometry: { type: 'Point', coordinates: [park.lng, park.lat] } },
      { kind: 'tree', detail: 'oak', geometry: { type: 'Point', coordinates: [park.lng - (park.bounds.east - park.bounds.west) * 0.2, park.lat + (park.bounds.north - park.bounds.south) * 0.15] } },
      { kind: 'tree', detail: 'maple', geometry: { type: 'Point', coordinates: [park.lng + (park.bounds.east - park.bounds.west) * 0.18, park.lat - (park.bounds.north - park.bounds.south) * 0.12] } },
      { kind: 'amenity', name: 'Lawn Bench', detail: 'bench', geometry: { type: 'Point', coordinates: [park.lng + (park.bounds.east - park.bounds.west) * 0.12, park.lat + (park.bounds.north - park.bounds.south) * 0.1] } },
    ],
  };
}

export function overpassGeometryQuery(bounds: GeoBounds): string {
  const bbox = `${bounds.south},${bounds.west},${bounds.north},${bounds.east}`;
  return `[out:json][timeout:25];
(
  way["leisure"~"park|garden"](${bbox});
  relation["leisure"~"park|garden"](${bbox});
  way["highway"~"footway|path|pedestrian|cycleway|steps"](${bbox});
  way["natural"="water"](${bbox});
  relation["natural"="water"](${bbox});
  way["waterway"](${bbox});
  node["amenity"="fountain"](${bbox});
  way["amenity"="fountain"](${bbox});
  way["leisure"~"pitch|playground"](${bbox});
  way["natural"~"wood|grassland"](${bbox});
  way["landuse"~"grass|meadow|forest"](${bbox});
  node["natural"="tree"](${bbox});
  way["natural"="tree_row"](${bbox});
  node["amenity"="bench"](${bbox});
  node["highway"="street_lamp"](${bbox});
  node["historic"~"monument|memorial|artwork"](${bbox});
  node["tourism"="artwork"](${bbox});
  node["artwork_type"~"statue|sculpture"](${bbox});
  way["building"~"pavilion|gazebo|kiosk|roof"](${bbox});
  way["bridge"="yes"](${bbox});
  way["leisure"="garden"](${bbox});
  way["landuse"="flowerbed"](${bbox});
  way["barrier"~"wall|balustrade|fence"](${bbox});
);
out geom;`;
}

export function geometryToGeoJson(geometry: ParkGeometry) {
  return {
    type: 'FeatureCollection' as const,
    features: geometry.features.map((feature) => ({
      type: 'Feature' as const,
      properties: { kind: feature.kind, name: feature.name ?? '', artist: feature.artist ?? '', detail: feature.detail ?? '' },
      geometry: feature.geometry,
    })),
  };
}
