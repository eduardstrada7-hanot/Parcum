import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { geometryToGeoJson, type ParkGeometry } from '../../shared/geometry.ts';
import { gpsToWorld, worldToGps } from '../../shared/geo.ts';
import { avatarSvg } from '../../shared/avatars.ts';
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
  const livePeople = useParcumStore((s) => s.livePeople);
  const walkTo = useParcumStore((s) => s.walkTo);
  const selectActivity = useParcumStore((s) => s.selectActivity);
  const setPanel = useParcumStore((s) => s.setPanel);
  const avatarId = useParcumStore((s) => s.profile.avatarId);
  const toggleFavoritePark = useParcumStore((s) => s.toggleFavoritePark);
  const favoriteParks = useParcumStore((s) => s.profile.favoriteParks);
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
      const span = Math.max(park.bounds.north - park.bounds.south, park.bounds.east - park.bounds.west);
      if (span < 0.006 && map.getZoom() < 18.4) map.setZoom(18.4);
    };
    map.on('load', framePark);
    window.setTimeout(framePark, 250);
    map.on('click', (event) => {
      const mapped = gpsToWorld(event.lngLat.lat, event.lngLat.lng, park);
      walkTo(mapped.x, mapped.y);
    });
    const avatar = document.createElement('div');
    avatar.className = 'park-avatar';
    avatar.innerHTML = `<span class="park-avatar-cone"></span><span class="park-avatar-body">${avatarSvg(useParcumStore.getState().profile.avatarId)}</span>`;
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
        const label = document.createElement('span');
        label.className = 'activity-label';
        label.textContent = activity.title;
        el.appendChild(label);
        el.addEventListener('click', (event) => {
          event.stopPropagation();
          selectActivity(activity.id);
        });
        return new maplibregl.Marker({ element: el }).setLngLat([gps.lng, gps.lat]).addTo(map);
      });
    return () => markers.forEach((marker) => marker.remove());
  }, [activities, park, satellite, selectActivity]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const people = livePeople
      .filter((person) => person.parkId === park.id && person.id !== useParcumStore.getState().authUser?.id)
      .map((person) => {
        const el = document.createElement('div');
        el.className = 'live-person';
        el.title = person.name;
        el.style.background = `hsl(${person.hue} 55% 58%)`;
        return new maplibregl.Marker({ element: el }).setLngLat([person.lng, person.lat]).addTo(map);
      });
    return () => people.forEach((marker) => marker.remove());
  }, [livePeople, park, satellite]);

  useEffect(() => {
    if (!park || !avatarRef.current) return;
    const gps = worldToGps(player.x, player.y, park);
    avatarRef.current.setLngLat([gps.lng, gps.lat]);
    const cone = avatarRef.current.getElement().querySelector('.park-avatar-cone') as HTMLElement | null;
    if (cone) cone.style.transform = `rotate(${heading}deg)`;
    avatarRef.current.getElement().classList.toggle('walking', walkMode === 'gps' || walkMode === 'sim');
    const body = avatarRef.current.getElement().querySelector('.park-avatar-body');
    if (body) body.innerHTML = avatarSvg(avatarId);
  }, [player, park, heading, walkMode, avatarId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const gps = worldToGps(player.x, player.y, park);
    map.easeTo({ center: [gps.lng, gps.lat], duration: 500 });
  }, [recenterNonce, park]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const el = document.createElement('button');
    el.className = 'arcade-beacon';
    el.setAttribute('aria-label', 'Arcade Pavilion');
    el.textContent = 'Arcade';
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      setPanel('arcade');
    });
    const marker = new maplibregl.Marker({ element: el }).setLngLat([park.lng + 0.00035, park.lat + 0.0002]).addTo(map);
    return () => {
      marker.remove();
    };
  }, [park, satellite, setPanel]);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      <div className="absolute right-3 top-16 z-10 flex flex-col gap-2">
        <button className="ghost-btn !px-3 !py-1 text-xs" onClick={() => setSatellite((value) => !value)}>
          {satellite ? 'ARPG Real-Map' : 'Satellite Overlay'}
        </button>
        <button className="gold-btn !px-3 !py-1 text-xs" onClick={() => setPanel('arcade')}>Arcade</button>
        {park && (
          <button className="ghost-btn !px-3 !py-1 text-xs" onClick={() => void toggleFavoritePark(park.id)}>
            {favoriteParks.includes(park.id) ? '♥ Favorite Park' : '♡ Favorite Park'}
          </button>
        )}
      </div>
    </div>
  );
}

function arpgStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#24312c' } }],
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
      paint: { 'fill-color': '#3f8f58', 'fill-opacity': satellite ? 0.22 : 0.88 },
    },
    {
      id: 'park-edge',
      type: 'line',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'boundary'],
      paint: { 'line-color': '#123322', 'line-width': 6, 'line-opacity': satellite ? 0.25 : 0.45, 'line-blur': 1.2 },
    },
    {
      id: 'park-water',
      type: 'fill',
      source: 'park',
      filter: ['all', ['==', ['get', 'kind'], 'water'], ['==', ['geometry-type'], 'Polygon']],
      paint: { 'fill-color': '#6ec8d4', 'fill-opacity': 0.82 },
    },
    {
      id: 'park-paths',
      type: 'line',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'path'],
      paint: { 'line-color': '#f2e2b8', 'line-width': 5, 'line-opacity': 0.95 },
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
      paint: { 'circle-radius': 8, 'circle-color': '#1d6b38', 'circle-stroke-color': 'rgba(8,30,16,0.35)', 'circle-stroke-width': 4 },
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
