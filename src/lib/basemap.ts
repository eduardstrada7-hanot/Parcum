import type { StyleSpecification } from 'maplibre-gl';

export type BasemapId = 'satellite' | 'dark';

const ESRI_IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const USGS_IMAGERY = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}';
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const MAP_MAX_ZOOM = 22;
export const MAP_MAX_PITCH = 60;

export function basemapStyle(kind: BasemapId): StyleSpecification {
  if (kind === 'dark') {
    return {
      version: 8 as const,
      sources: {
        topo: {
          type: 'raster' as const,
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 19,
          attribution: 'Esri',
        },
        labels: {
          type: 'raster' as const,
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 19,
          attribution: 'Esri',
        },
      },
      layers: [
        {
          id: 'topo',
          type: 'raster' as const,
          source: 'topo',
          paint: { 'raster-brightness-max': 0.42, 'raster-saturation': -0.15, 'raster-contrast': 0.12, 'raster-resampling': 'linear' },
        },
        { id: 'labels', type: 'raster' as const, source: 'labels' },
      ],
    };
  }
  return {
    version: 8 as const,
    sources: {
      osm: {
        type: 'raster' as const,
        tiles: [OSM_TILES],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'OpenStreetMap',
      },
      usgs: {
        type: 'raster' as const,
        tiles: [USGS_IMAGERY],
        tileSize: 256,
        maxzoom: 16,
        attribution: 'USGS',
      },
      satellite: {
        type: 'raster' as const,
        tiles: [ESRI_IMAGERY],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Esri, Maxar, Earthstar Geographics',
      },
      labels: {
        type: 'raster' as const,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Esri',
      },
    },
    layers: [
      { id: 'osm', type: 'raster' as const, source: 'osm', paint: { 'raster-resampling': 'linear' } },
      { id: 'usgs', type: 'raster' as const, source: 'usgs', paint: { 'raster-resampling': 'linear' } },
      { id: 'satellite', type: 'raster' as const, source: 'satellite', paint: { 'raster-resampling': 'linear' } },
      { id: 'labels', type: 'raster' as const, source: 'labels', minzoom: 4 },
    ],
  };
}
