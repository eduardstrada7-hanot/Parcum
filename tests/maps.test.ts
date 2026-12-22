import { describe, expect, it } from 'vitest';
import { google3dTilesConfigured, googleEarthUrl } from '../shared/earth.ts';
import { geometryFromOverpass } from '../shared/geometry.ts';
import { mapsConfig } from '../server/maps.ts';

describe('google earth links', () => {
  it('builds an angled Google Earth web view for a park', () => {
    expect(googleEarthUrl(39.94948374, -75.17204941)).toBe(
      'https://earth.google.com/web/@39.94948374,-75.17204941,35a,430d,35y,0h,45t,0r',
    );
  });
});

describe('maps capability', () => {
  it('reports 3D tiles only when a key is configured', () => {
    expect(google3dTilesConfigured('')).toBe(false);
    expect(google3dTilesConfigured('short')).toBe(false);
    expect(google3dTilesConfigured('a-real-looking-key')).toBe(true);
    const previous = process.env.GOOGLE_MAPS_API_KEY;
    delete process.env.GOOGLE_MAPS_API_KEY;
    expect(mapsConfig()).toEqual({ google3dTilesEnabled: false });
    process.env.GOOGLE_MAPS_API_KEY = 'a-real-looking-key';
    expect(mapsConfig()).toEqual({ google3dTilesEnabled: true });
    if (previous === undefined) delete process.env.GOOGLE_MAPS_API_KEY;
    else process.env.GOOGLE_MAPS_API_KEY = previous;
  });
});

describe('rich park geometry parser', () => {
  it('keeps named statues, artists, trees, and flowerbeds', () => {
    const geometry = geometryFromOverpass('rittenhouse-square', [
      {
        type: 'node',
        lat: 39.9494,
        lon: -75.1721,
        tags: { historic: 'memorial', tourism: 'artwork', artwork_type: 'statue', name: 'Billy the Goat', artist_name: 'Albert Laessle' },
      },
      {
        type: 'node',
        lat: 39.9496,
        lon: -75.1719,
        tags: { natural: 'tree', leaf_type: 'broadleaved', name: 'Corner oak' },
      },
      {
        type: 'way',
        tags: { natural: 'tree_row' },
        geometry: [
          { lat: 39.9492, lon: -75.1724 },
          { lat: 39.9498, lon: -75.1716 },
        ],
      },
      {
        type: 'way',
        tags: { landuse: 'flowerbed', name: 'South beds' },
        geometry: [
          { lat: 39.9491, lon: -75.1722 },
          { lat: 39.9492, lon: -75.172 },
          { lat: 39.94915, lon: -75.1719 },
          { lat: 39.9491, lon: -75.1722 },
        ],
      },
    ]);
    const goat = geometry.features.find((feature) => feature.name === 'Billy the Goat');
    expect(goat?.detail).toBe('statue');
    expect(goat?.artist).toBe('Albert Laessle');
    expect(geometry.features.some((feature) => feature.kind === 'tree' && feature.detail === 'oak')).toBe(true);
    expect(geometry.features.some((feature) => feature.detail === 'tree-row')).toBe(true);
    expect(geometry.features.some((feature) => feature.detail === 'flowerbed' && feature.name === 'South beds')).toBe(true);
  });
});
