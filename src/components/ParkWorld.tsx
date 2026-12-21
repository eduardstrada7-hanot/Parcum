import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { geometryToGeoJson, type ParkGeometry } from '../../shared/geometry.ts';
import { gpsToWorld, worldToGps } from '../../shared/geo.ts';
import { parkById } from '../../shared/parks.ts';
import { basemapStyle } from '../lib/basemap.ts';
import { useParcumStore } from '../store/useParcumStore.ts';

export function ParkWorld() {
  const mountRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const avatarRef = useRef<maplibregl.Marker | null>(null);
  const parkId = useParcumStore((s) => s.selectedParkId);
  const geometry = useParcumStore((s) => (parkId ? s.parkGeometry[parkId] : undefined));
  const player = useParcumStore((s) => s.player);
  const heading = useParcumStore((s) => s.heading);
  const walkMode = useParcumStore((s) => s.walkMode);
  const recenterNonce = useParcumStore((s) => s.recenterNonce);
  const activities = useParcumStore((s) => s.activities);
  const walkTo = useParcumStore((s) => s.walkTo);
  const selectActivity = useParcumStore((s) => s.selectActivity);
  const [satellite, setSatellite] = useState(false);
  const park = parkId ? parkById(parkId) ?? useParcumStore.getState().parks.find((item) => item.id === parkId) : null;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !park) return;
    const map = new maplibregl.Map({
      container: mount,
      style: satellite ? basemapStyle('satellite') : arpgStyle(),
      center: [park.lng, park.lat],
      zoom: 18.5,
      pitch: 42,
      bearing: -18,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    const framePark = () => {
      map.resize();
      map.fitBounds(
        [
          [park.bounds.west, park.bounds.south],
          [park.bounds.east, park.bounds.north],
        ],
        { padding: 28, pitch: 24, duration: 0, maxZoom: 19.4 },
      );
      if (map.getZoom() < 18.7) map.setZoom(18.7);
    };
    map.on('load', framePark);
    window.setTimeout(framePark, 250);
    map.on('click', (event) => {
      const mapped = gpsToWorld(event.lngLat.lat, event.lngLat.lng, park);
      walkTo(mapped.x, mapped.y);
    });
    const avatar = document.createElement('div');
    avatar.className = 'park-avatar';
    avatar.innerHTML = '<span class="park-avatar-cone"></span><span class="park-avatar-body"></span>';
    avatarRef.current = new maplibregl.Marker({ element: avatar, anchor: 'center' })
      .setLngLat([park.lng, park.lat])
      .addTo(map);
    return () => {
      avatarRef.current?.remove();
      avatarRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [park, satellite, walkTo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geometry) return;
    const apply = () => paintGeometry(map, geometry, satellite);
    if (map.isStyleLoaded()) apply();
    else map.once('load', apply);
  }, [geometry, satellite]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const markers = activities
      .filter((activity) => activity.parkId === park.id)
      .map((activity) => {
        const gps = worldToGps(activity.x, activity.y, park);
        const el = document.createElement('button');
        el.className = 'activity-beacon';
        el.title = activity.title;
        el.setAttribute('aria-label', activity.title);
        el.textContent = '';
        el.addEventListener('click', (event) => {
          event.stopPropagation();
          selectActivity(activity.id);
        });
        return new maplibregl.Marker({ element: el }).setLngLat([gps.lng, gps.lat]).addTo(map);
      });
    return () => markers.forEach((marker) => marker.remove());
  }, [activities, park, satellite, selectActivity]);

  useEffect(() => {
    if (!park || !avatarRef.current) return;
    const gps = worldToGps(player.x, player.y, park);
    avatarRef.current.setLngLat([gps.lng, gps.lat]);
    const cone = avatarRef.current.getElement().querySelector('.park-avatar-cone') as HTMLElement | null;
    if (cone) cone.style.transform = `rotate(${heading}deg)`;
    avatarRef.current.getElement().classList.toggle('walking', walkMode === 'gps' || walkMode === 'sim');
  }, [player, park, heading, walkMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const gps = worldToGps(player.x, player.y, park);
    map.easeTo({ center: [gps.lng, gps.lat], duration: 500 });
  }, [recenterNonce, park]);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      <div className="absolute right-3 top-16 z-10 flex flex-col gap-2">
        <button className="ghost-btn !px-3 !py-1 text-xs" onClick={() => setSatellite((value) => !value)}>
          {satellite ? 'ARPG Real-Map' : 'Satellite Overlay'}
        </button>
      </div>
    </div>
  );
}

function arpgStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#143325' } }],
  };
}

function paintGeometry(map: maplibregl.Map, geometry: ParkGeometry, satellite: boolean) {
  const data = geometryToGeoJson(geometry);
  if (map.getSource('park')) {
    (map.getSource('park') as maplibregl.GeoJSONSource).setData(data);
  } else {
    map.addSource('park', { type: 'geojson', data });
  }
  const layers: maplibregl.LayerSpecification[] = [
    {
      id: 'park-green',
      type: 'fill',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'green'],
      paint: { 'fill-color': '#2f8a4e', 'fill-opacity': satellite ? 0.28 : 0.72 },
    },
    {
      id: 'park-boundary',
      type: 'fill',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'boundary'],
      paint: { 'fill-color': '#1f6b3c', 'fill-opacity': satellite ? 0.18 : 0.55 },
    },
    {
      id: 'park-water',
      type: 'fill',
      source: 'park',
      filter: ['all', ['==', ['get', 'kind'], 'water'], ['==', ['geometry-type'], 'Polygon']],
      paint: { 'fill-color': '#3aa0c8', 'fill-opacity': 0.78 },
    },
    {
      id: 'park-paths',
      type: 'line',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'path'],
      paint: { 'line-color': '#e2c48a', 'line-width': 4, 'line-opacity': 0.95 },
    },
    {
      id: 'park-streams',
      type: 'line',
      source: 'park',
      filter: ['all', ['==', ['get', 'kind'], 'water'], ['==', ['geometry-type'], 'LineString']],
      paint: { 'line-color': '#7ec8e8', 'line-width': 3 },
    },
    {
      id: 'park-fountains',
      type: 'circle',
      source: 'park',
      filter: ['all', ['==', ['get', 'kind'], 'water'], ['==', ['geometry-type'], 'Point']],
      paint: { 'circle-radius': 8, 'circle-color': '#9fe7ff', 'circle-stroke-color': '#f3d48a', 'circle-stroke-width': 2 },
    },
    {
      id: 'park-trees',
      type: 'circle',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'tree'],
      paint: { 'circle-radius': 5, 'circle-color': '#1f7a3e', 'circle-stroke-color': '#0d2a18', 'circle-stroke-width': 1 },
    },
    {
      id: 'park-amenities',
      type: 'circle',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'amenity'],
      paint: { 'circle-radius': 3.5, 'circle-color': '#f3d48a' },
    },
  ];
  for (const layer of layers) {
    if (!map.getLayer(layer.id)) map.addLayer(layer);
  }
}
