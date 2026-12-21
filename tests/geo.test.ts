import { describe, expect, it } from 'vitest';
import { PARKS } from '../shared/parks.ts';
import { gpsToWorld, nearestPark, pointInBounds, worldToGps } from '../shared/geo.ts';
import { levelFromXp } from '../shared/levels.ts';

describe('park seed', () => {
  it('includes at least 16 iconic US parks', () => {
    expect(PARKS.length).toBeGreaterThanOrEqual(16);
    expect(PARKS.some((park) => park.city === 'New York')).toBe(true);
    expect(PARKS.some((park) => park.city === 'San Francisco')).toBe(true);
  });
});

describe('geo mapping', () => {
  it('maps park center inside world bounds', () => {
    const park = PARKS[0];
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
    const nearest = nearestPark(40.78, -73.96, PARKS);
    expect(nearest?.park.slug).toBe('central-park');
  });
});

describe('loyalty levels', () => {
  it('starts at level 1 and progresses', () => {
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(500).level).toBeGreaterThan(1);
  });
});
