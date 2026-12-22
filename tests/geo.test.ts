import { describe, expect, it } from 'vitest';
import { PARKS, parkBySlug } from '../shared/parks.ts';
import { gpsToWorld, nearestPark, pointInBounds, worldToGps } from '../shared/geo.ts';
import { levelFromXp } from '../shared/levels.ts';
import { filterCatalog } from '../shared/search.ts';
import { clusterParks } from '../shared/cluster.ts';
import { dedupeDiscoveredParks, parkFromNominatim } from '../shared/discover.ts';
import { seededActivities } from '../src/data/seed.ts';

describe('park seed', () => {
  it('includes a comprehensive curated catalog with Rittenhouse Square', () => {
    expect(PARKS.length).toBeGreaterThanOrEqual(65);
    const rittenhouse = parkBySlug('rittenhouse-square');
    expect(rittenhouse?.city).toBe('Philadelphia');
    expect(rittenhouse?.layout).toBe('plaza-square');
    expect(rittenhouse?.landmarks).toContain('Central Fountain');
    expect(PARKS.some((park) => park.slug === 'washington-square-park')).toBe(true);
    expect(PARKS.some((park) => park.slug === 'clark-park')).toBe(true);
    expect(PARKS.filter((park) => park.city === 'Philadelphia').length).toBeGreaterThanOrEqual(4);
  });
});

describe('geo mapping', () => {
  it('maps park center inside world bounds', () => {
    const park = parkBySlug('rittenhouse-square')!;
    const mapped = gpsToWorld(park.lat, park.lng, park);
    expect(mapped.inside).toBe(true);
    expect(mapped.x).toBeGreaterThan(0);
    expect(mapped.y).toBeGreaterThan(0);
  });

  it('round-trips world coordinates', () => {
    const park = PARKS[1];
    const gps = worldToGps(800, 600, park);
    expect(pointInBounds(gps.lat, gps.lng, park.bounds)).toBe(true);
  });

  it('finds a nearest park', () => {
    const nearest = nearestPark(39.9496, -75.1718, PARKS);
    expect(nearest?.park.slug).toBe('rittenhouse-square');
  });
});

describe('search and clustering', () => {
  it('filters Rittenhouse Square by name and Philadelphia by city', () => {
    const activities = seededActivities(PARKS, 1_700_000_000_000);
    const byName = filterCatalog(PARKS, 'rittenhouse', 'All', false, activities);
    expect(byName.map((park) => park.slug)).toEqual(['rittenhouse-square']);
    const byCity = filterCatalog(PARKS, 'philadelphia', 'All', false, activities);
    expect(byCity.length).toBeGreaterThanOrEqual(4);
  });

  it('clusters dense cities at low zoom and expands when a city is selected', () => {
    const clustered = clusterParks(PARKS, 1, null);
    const philly = clustered.find((cluster) => cluster.id === 'city:Philadelphia, PA');
    expect(philly?.parks.length).toBeGreaterThanOrEqual(4);
    const expanded = clusterParks(PARKS, 1, 'Philadelphia, PA');
    expect(expanded.every((cluster) => cluster.kind === 'park')).toBe(true);
    expect(expanded.some((cluster) => cluster.parks[0].slug === 'rittenhouse-square')).toBe(true);
  });
});

describe('dynamic park generation', () => {
  it('builds a deterministic ARPG park from a Nominatim result', () => {
    const park = parkFromNominatim({
      osm_type: 'way',
      osm_id: 12345,
      lat: '39.9523',
      lon: '-75.1636',
      display_name: 'Franklin Square, Philadelphia, Pennsylvania, USA',
      name: 'Franklin Square',
      class: 'leisure',
      type: 'park',
      boundingbox: ['39.9510', '39.9536', '-75.1650', '-75.1622'],
      address: { city: 'Philadelphia', state: 'Pennsylvania' },
    });
    expect(park).not.toBeNull();
    expect(park?.source).toBe('osm');
    expect(park?.city).toBe('Philadelphia');
    expect(park?.bounds.north).toBeCloseTo(39.9536);
    const again = parkFromNominatim({
      osm_type: 'way',
      osm_id: 12345,
      lat: '39.9523',
      lon: '-75.1636',
      display_name: 'Franklin Square, Philadelphia, Pennsylvania, USA',
      name: 'Franklin Square',
      class: 'leisure',
      type: 'park',
      boundingbox: ['39.9510', '39.9536', '-75.1650', '-75.1622'],
      address: { city: 'Philadelphia', state: 'Pennsylvania' },
    });
    expect(again?.slug).toBe(park?.slug);
    expect(again?.seed).toBe(park?.seed);
    expect(dedupeDiscoveredParks(park ? [park] : [], PARKS)).toHaveLength(1);
    const curatedTwin = parkFromNominatim({
      osm_type: 'way',
      osm_id: 99,
      lat: '39.9496',
      lon: '-75.1718',
      display_name: 'Rittenhouse Square, Philadelphia, Pennsylvania, USA',
      name: 'Rittenhouse Square',
      class: 'leisure',
      type: 'park',
      address: { city: 'Philadelphia', state: 'Pennsylvania' },
    });
    expect(dedupeDiscoveredParks(curatedTwin ? [curatedTwin] : [], PARKS)).toHaveLength(0);
  });
});

describe('loyalty levels', () => {
  it('starts at level 1 and progresses', () => {
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(500).level).toBeGreaterThan(1);
  });
});
