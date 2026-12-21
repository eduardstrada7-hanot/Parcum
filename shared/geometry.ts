import type { GeoBounds, Park } from './types.ts';

export type GeometryKind = 'boundary' | 'path' | 'water' | 'green' | 'tree' | 'amenity';

export interface ParkGeometryFeature {
  kind: GeometryKind;
  name?: string;
  geometry:
    | { type: 'Point'; coordinates: [number, number] }
    | { type: 'LineString'; coordinates: [number, number][] }
    | { type: 'Polygon'; coordinates: [number, number][][] };
}

export interface ParkGeometry {
  slug: string;
  source: 'overpass' | 'cache' | 'fallback';
  features: ParkGeometryFeature[];
}

interface OverpassGeomElement {
  type: string;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: Array<{ lat: number; lon: number }>;
}

function kindFor(tags: Record<string, string> | undefined): GeometryKind | null {
  if (!tags) return null;
  if (tags.leisure === 'park' || tags.leisure === 'garden' || tags.boundary === 'national_park') return 'boundary';
  if (['footway', 'path', 'pedestrian', 'cycleway', 'steps'].includes(tags.highway ?? '')) return 'path';
  if (tags.natural === 'water' || tags.waterway || tags.amenity === 'fountain') return 'water';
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
  if (tags.natural === 'tree') return 'tree';
  if (tags.amenity === 'bench' || tags.historic === 'monument' || tags.historic === 'memorial' || tags.building === 'pavilion' || tags.building === 'roof') {
    return 'amenity';
  }
  return null;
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
        geometry: { type: 'Point', coordinates: [element.lon, element.lat] },
      });
      continue;
    }
    const line = lineFrom(element.geometry);
    if (line.length < 2) continue;
    const closed = line.length >= 4 && line[0][0] === line[line.length - 1][0] && line[0][1] === line[line.length - 1][1];
    if (closed && (kind === 'boundary' || kind === 'water' || kind === 'green')) {
      features.push({ kind, name: element.tags?.name, geometry: { type: 'Polygon', coordinates: [line] } });
    } else {
      features.push({ kind: kind === 'boundary' ? 'path' : kind, name: element.tags?.name, geometry: { type: 'LineString', coordinates: line } });
    }
  }
  return { slug, source: 'overpass', features };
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
      { kind: 'water', name: 'Fountain', geometry: { type: 'Point', coordinates: [park.lng, park.lat] } },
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
  node["amenity"="bench"](${bbox});
  node["historic"~"monument|memorial"](${bbox});
  way["building"~"pavilion|roof"](${bbox});
);
out geom;`;
}

export function geometryToGeoJson(geometry: ParkGeometry) {
  return {
    type: 'FeatureCollection' as const,
    features: geometry.features.map((feature) => ({
      type: 'Feature' as const,
      properties: { kind: feature.kind, name: feature.name ?? '' },
      geometry: feature.geometry,
    })),
  };
}
