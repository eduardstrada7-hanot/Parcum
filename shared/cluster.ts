import { projectUsa } from './geo.ts';
import type { Park } from './types.ts';

export interface MapCluster {
  id: string;
  kind: 'city' | 'park';
  label: string;
  lat: number;
  lng: number;
  parks: Park[];
}

export function clusterParks(parks: Park[], zoom: number, selectedCity: string | null): MapCluster[] {
  if (zoom >= 3.1 || selectedCity) {
    const visible = selectedCity
      ? parks.filter((park) => `${park.city}, ${park.state}` === selectedCity)
      : parks;
    return visible.map((park) => ({
      id: park.id,
      kind: 'park',
      label: park.name,
      lat: park.lat,
      lng: park.lng,
      parks: [park],
    }));
  }

  const groups = new Map<string, Park[]>();
  for (const park of parks) {
    const key = `${park.city}, ${park.state}`;
    const list = groups.get(key) ?? [];
    list.push(park);
    groups.set(key, list);
  }

  const clusters: MapCluster[] = [];
  for (const [key, list] of groups) {
    if (list.length === 1 && zoom >= 1.8) {
      const park = list[0];
      clusters.push({
        id: park.id,
        kind: 'park',
        label: park.name,
        lat: park.lat,
        lng: park.lng,
        parks: list,
      });
      continue;
    }
    const lat = list.reduce((sum, park) => sum + park.lat, 0) / list.length;
    const lng = list.reduce((sum, park) => sum + park.lng, 0) / list.length;
    clusters.push({
      id: `city:${key}`,
      kind: list.length > 1 ? 'city' : 'park',
      label: list.length > 1 ? `${list[0].city} · ${list.length}` : list[0].name,
      lat,
      lng,
      parks: list,
    });
  }

  // Nudge overlapping projected clusters apart at low zoom.
  const placed: { x: number; y: number }[] = [];
  return clusters.map((cluster) => {
    const point = projectUsa(cluster.lat, cluster.lng);
    let { x, y } = point;
    for (const other of placed) {
      const dx = x - other.x;
      const dy = y - other.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2.2 && dist > 0) {
        x += (dx / dist) * (2.2 - dist);
        y += (dy / dist) * (2.2 - dist);
      }
    }
    placed.push({ x, y });
    return cluster;
  });
}
