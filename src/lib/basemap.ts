import type { StyleSpecification } from 'maplibre-gl';

export type BasemapId = 'satellite' | 'dark';

export function basemapStyle(kind: BasemapId): StyleSpecification {
  if (kind === 'dark') {
    return {
      version: 8 as const,
      sources: {
        topo: {
          type: 'raster' as const,
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          attribution: 'Esri',
        },
        labels: {
          type: 'raster' as const,
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          attribution: 'Esri',
        },
      },
      layers: [
        {
          id: 'topo',
          type: 'raster' as const,
          source: 'topo',
          paint: { 'raster-brightness-max': 0.42, 'raster-saturation': -0.15, 'raster-contrast': 0.12 },
        },
        { id: 'labels', type: 'raster' as const, source: 'labels' },
      ],
    };
  }
  return {
    version: 8 as const,
    sources: {
      satellite: {
        type: 'raster' as const,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        attribution: 'Esri',
      },
      labels: {
        type: 'raster' as const,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        attribution: 'Esri',
      },
    },
    layers: [
      { id: 'satellite', type: 'raster' as const, source: 'satellite' },
      { id: 'labels', type: 'raster' as const, source: 'labels' },
    ],
  };
}
