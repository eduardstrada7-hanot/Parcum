import { geometryFromOverpass, type ParkGeometry } from '../shared/geometry';
import { parkFromOverpass, type OverpassElement } from '../shared/nearby';

interface OsmNode {
  id: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
}

interface OsmWay {
  id: number;
  refs: string[];
  tags: Record<string, string>;
}

function tagsOf(block: string): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const match of block.matchAll(/<tag k="([^"]*)" v="([^"]*)"/g)) {
    tags[decode(match[1])] = decode(match[2]);
  }
  return tags;
}

function decode(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function parseOsmMap(xml: string): { nodes: OsmNode[]; ways: OsmWay[] } {
  const nodes: OsmNode[] = [];
  const ways: OsmWay[] = [];
  for (const match of xml.matchAll(/<node id="(\d+)"[^>]*lat="([^"]+)" lon="([^"]+)"[^>]*\/>/g)) {
    nodes.push({ id: match[1], lat: Number(match[2]), lon: Number(match[3]), tags: {} });
  }
  for (const match of xml.matchAll(/<node id="(\d+)"[^>]*lat="([^"]+)" lon="([^"]+)"[^>]*>([\s\S]*?)<\/node>/g)) {
    nodes.push({ id: match[1], lat: Number(match[2]), lon: Number(match[3]), tags: tagsOf(match[4]) });
  }
  for (const match of xml.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) {
    const refs = [...match[2].matchAll(/<nd ref="(\d+)"/g)].map((item) => item[1]);
    ways.push({ id: Number(match[1]), refs, tags: tagsOf(match[2]) });
  }
  return { nodes, ways };
}

export async function fetchOsmMap(bounds: { south: number; west: number; north: number; east: number }): Promise<string> {
  const bbox = `${bounds.west},${bounds.south},${bounds.east},${bounds.north}`;
  const response = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`, {
    headers: {
      Accept: 'application/xml',
      'User-Agent': 'ParcumParkDiscovery/1.0 (https://github.com/eduardstrada7-hanot/Parcum)',
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('osm map unavailable');
  return response.text();
}

export function geometryFromOsmXml(slug: string, xml: string): ParkGeometry {
  const { nodes, ways } = parseOsmMap(xml);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const elements = [
    ...nodes
      .filter((node) => Object.keys(node.tags).length > 0)
      .map((node) => ({ type: 'node', lat: node.lat, lon: node.lon, tags: node.tags })),
    ...ways.map((way) => ({
      type: 'way',
      tags: way.tags,
      geometry: way.refs
        .map((ref) => byId.get(ref))
        .filter((node): node is OsmNode => Boolean(node))
        .map((node) => ({ lat: node.lat, lon: node.lon })),
    })),
  ];
  return { ...geometryFromOverpass(slug, elements), source: 'overpass' };
}

export function parksFromOsmXml(xml: string, city: string, state: string) {
  const { nodes, ways } = parseOsmMap(xml);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return ways
    .map((way) => {
      const points = way.refs.map((ref) => byId.get(ref)).filter((node): node is OsmNode => Boolean(node));
      if (!points.length || !way.tags.name) return null;
      const lat = points.reduce((sum, point) => sum + point.lat, 0) / points.length;
      const lon = points.reduce((sum, point) => sum + point.lon, 0) / points.length;
      const element: OverpassElement = {
        type: 'way',
        id: way.id,
        center: { lat, lon },
        tags: way.tags,
        bounds: {
          minlat: Math.min(...points.map((point) => point.lat)),
          minlon: Math.min(...points.map((point) => point.lon)),
          maxlat: Math.max(...points.map((point) => point.lat)),
          maxlon: Math.max(...points.map((point) => point.lon)),
        },
      };
      return parkFromOverpass(element, city, state);
    })
    .filter((park): park is NonNullable<typeof park> => Boolean(park));
}
