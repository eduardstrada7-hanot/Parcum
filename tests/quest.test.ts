import { describe, expect, it } from 'vitest';
import { fallbackParkGeometry, geometryFromOverpass } from '../shared/geometry.ts';
import { guestNickname } from '../shared/guest.ts';
import { usernameCandidates } from '../shared/username.ts';
import { chooseLaunchLocation, formatMiles, questBanner } from '../shared/location.ts';
import { mergeNearbyParks, parkFromOverpass } from '../shared/nearby.ts';
import { PARKS } from '../shared/parks.ts';

describe('guest nickname', () => {
  it('keeps a custom guest name and falls back when blank', () => {
    expect(guestNickname('  Lantern  ')).toBe('Lantern');
    expect(guestNickname('')).toBe('Guest Explorer');
  });
});

describe('username suggestions', () => {
  it('offers several alternate handles from a taken username', () => {
    expect(usernameCandidates('Eddie')).toEqual(['eddiepark', 'eddiewalk', 'eddie2', 'eddie_dawn', 'eddie3', 'eddietrail']);
  });
});

describe('launch location fallback', () => {
  it('prefers GPS, then IP, then a US fallback city', () => {
    const gps = { lat: 39.95, lng: -75.17, city: 'Philadelphia', state: 'PA', source: 'gps' as const };
    const ip = { lat: 38.9, lng: -77.03, city: 'Washington', state: 'DC', source: 'ip' as const };
    expect(chooseLaunchLocation(gps, ip).city).toBe('Philadelphia');
    expect(chooseLaunchLocation(null, ip).source).toBe('ip');
    expect(chooseLaunchLocation(null, null).city).toBe('Philadelphia');
    expect(questBanner(ip)).toBe('Your Quest Begins • Washington, DC');
  });
});

describe('nearby park merge', () => {
  it('dedupes curated parks and sorts by distance', () => {
    const rittenhouse = PARKS.find((park) => park.slug === 'rittenhouse-square')!;
    const discovered = parkFromOverpass(
      {
        type: 'way',
        id: 99,
        center: { lat: rittenhouse.lat, lon: rittenhouse.lng },
        tags: { name: 'Rittenhouse Square', leisure: 'park' },
      },
      'Philadelphia',
      'PA',
    )!;
    const local = parkFromOverpass(
      {
        type: 'way',
        id: 42,
        center: { lat: 39.951, lon: -75.17 },
        tags: { name: 'Local Pocket Park', leisure: 'park' },
      },
      'Philadelphia',
      'PA',
    )!;
    const merged = mergeNearbyParks(PARKS, [discovered, local], { lat: 39.9496, lng: -75.1718 }, 8000, formatMiles);
    expect(merged.some((park) => park.slug === 'rittenhouse-square')).toBe(true);
    expect(merged.filter((park) => park.name === 'Rittenhouse Square')).toHaveLength(1);
    expect(merged[0].meters).toBeLessThanOrEqual(merged[1].meters);
    expect(merged.find((park) => park.name === 'Local Pocket Park')?.distanceLabel).toMatch(/mi/);
  });
});

describe('park geometry', () => {
  it('classifies real Overpass paths and fountains, with a fallback polygon', () => {
    const geometry = geometryFromOverpass('rittenhouse-square', [
      {
        type: 'way',
        tags: { leisure: 'park', name: 'Rittenhouse Square' },
        geometry: [
          { lat: 39.9488, lon: -75.173 },
          { lat: 39.9488, lon: -75.1706 },
          { lat: 39.9504, lon: -75.1706 },
          { lat: 39.9504, lon: -75.173 },
          { lat: 39.9488, lon: -75.173 },
        ],
      },
      {
        type: 'way',
        tags: { highway: 'footway' },
        geometry: [
          { lat: 39.9492, lon: -75.1724 },
          { lat: 39.95, lon: -75.1712 },
        ],
      },
      { type: 'node', lat: 39.9496, lon: -75.1718, tags: { amenity: 'fountain' } },
    ]);
    expect(geometry.features.some((feature) => feature.kind === 'boundary')).toBe(true);
    expect(geometry.features.some((feature) => feature.kind === 'path')).toBe(true);
    expect(geometry.features.some((feature) => feature.kind === 'water')).toBe(true);
    const fallback = fallbackParkGeometry(PARKS.find((park) => park.slug === 'rittenhouse-square')!);
    expect(fallback.source).toBe('fallback');
    expect(fallback.features.length).toBeGreaterThan(2);
  });
});
