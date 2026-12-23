import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { geometryToGeoJson, type ParkGeometry } from '../../shared/geometry.ts';
import { gpsToWorld, worldToGps, WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/geo.ts';
import { avatarSvg } from '../../shared/avatars.ts';
import { isActivityLive } from '../../shared/schedule.ts';
import { parkById } from '../../shared/parks.ts';
import { googleEarthUrl } from '../../shared/earth.ts';
import { basemapStyle, MAP_MAX_PITCH, MAP_MAX_ZOOM } from '../lib/basemap.ts';
import { EarthTiles } from './EarthTiles.tsx';
import { useParcumStore } from '../store/useParcumStore.ts';

type ParkView = 'aerial' | 'illustrated' | 'earth';

const TREE_COLORS: Record<string, string> = {
  oak: '#16a34a',
  maple: '#f59e0b',
  evergreen: '#047857',
};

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
  const approachActivity = useParcumStore((s) => s.approachActivity);
  const approachArcade = useParcumStore((s) => s.approachArcade);
  const approachChess = useParcumStore((s) => s.approachChess);
  const setPanel = useParcumStore((s) => s.setPanel);
  const avatarId = useParcumStore((s) => s.profile.avatarId);
  const playerName = useParcumStore((s) => s.profile.name);
  const toggleFavoritePark = useParcumStore((s) => s.toggleFavoritePark);
  const favoriteParks = useParcumStore((s) => s.profile.favoriteParks);
  const [view, setView] = useState<ParkView>('aerial');
  const park = parkId ? parkById(parkId) ?? useParcumStore.getState().parks.find((item) => item.id === parkId) : null;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !park) return;
    const map = new maplibregl.Map({
      container: mount,
      style: view === 'illustrated' ? arpgStyle() : basemapStyle('satellite'),
      center: [park.lng, park.lat],
      zoom: 18.2,
      maxZoom: MAP_MAX_ZOOM,
      maxPitch: MAP_MAX_PITCH,
      pitch: 48,
      bearing: -18,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true }), 'bottom-right');
    mapRef.current = map;
    const framePark = () => {
      map.resize();
      map.fitBounds(
        [
          [park.bounds.west, park.bounds.south],
          [park.bounds.east, park.bounds.north],
        ],
        { padding: 28, pitch: 48, duration: 0, maxZoom: 18.4 },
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
    map.on('mousedown', (event) => {
      if (!event.originalEvent.shiftKey) return;
      const mapped = gpsToWorld(event.lngLat.lat, event.lngLat.lng, park);
      walkTo(mapped.x, mapped.y);
    });
    const avatar = document.createElement('div');
    avatar.className = 'park-avatar';
    avatar.innerHTML = `<span class="park-avatar-shadow"></span><span class="park-avatar-cone"></span><span class="park-avatar-body">${avatarSvg(useParcumStore.getState().profile.avatarId)}</span><span class="park-avatar-name">${useParcumStore.getState().profile.name}</span>`;
    avatarRef.current = new maplibregl.Marker({ element: avatar, anchor: 'bottom' })
      .setLngLat([park.lng, park.lat])
      .addTo(map);
    return () => {
      avatarRef.current?.remove();
      avatarRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [park, view, walkTo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geometry) return;
    const apply = () => {
      paintGeometry(map, geometry, view === 'aerial');
      if (view === 'illustrated') paintScenery(map, geometry);
      else clearScenery(map);
    };
    if (map.isStyleLoaded()) apply();
    else map.once('load', apply);
  }, [geometry, view]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const markers = activities
      .filter((activity) => activity.parkId === park.id && isActivityLive(activity))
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
          approachActivity(activity.id);
        });
        return new maplibregl.Marker({ element: el }).setLngLat([gps.lng, gps.lat]).addTo(map);
      });
    return () => markers.forEach((marker) => marker.remove());
  }, [activities, park, view, approachActivity]);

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
  }, [livePeople, park, view]);

  useEffect(() => {
    if (!park || !avatarRef.current) return;
    const gps = worldToGps(player.x, player.y, park);
    avatarRef.current.setLngLat([gps.lng, gps.lat]);
    const root = avatarRef.current.getElement();
    const cone = root.querySelector('.park-avatar-cone') as HTMLElement | null;
    if (cone) cone.style.transform = `rotate(${heading}deg)`;
    root.classList.toggle('walking', walkMode === 'gps' || walkMode === 'sim');
    root.style.setProperty('--tilt', `${Math.max(-12, Math.min(12, heading / 8))}deg`);
    const body = root.querySelector('.park-avatar-body');
    if (body) body.innerHTML = avatarSvg(avatarId);
    const tag = root.querySelector('.park-avatar-name');
    if (tag) tag.textContent = playerName;
  }, [player, park, heading, walkMode, avatarId, playerName]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const gps = worldToGps(player.x, player.y, park);
    map.easeTo({ center: [gps.lng, gps.lat], duration: 500 });
  }, [recenterNonce, park]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const arcade = worldToGps(WORLD_WIDTH / 2 + 70, WORLD_HEIGHT / 2 - 40, park);
    const el = document.createElement('button');
    el.className = 'arcade-beacon';
    el.setAttribute('aria-label', 'Arcade Pavilion');
    el.textContent = 'Arcade';
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      approachArcade();
    });
    const marker = new maplibregl.Marker({ element: el }).setLngLat([arcade.lng, arcade.lat]).addTo(map);
    return () => {
      marker.remove();
    };
  }, [park, view, approachArcade]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !park) return;
    const chess = worldToGps(WORLD_WIDTH / 2 - 90, WORLD_HEIGHT / 2 + 55, park);
    const el = document.createElement('button');
    el.className = 'chess-beacon';
    el.setAttribute('aria-label', 'Play Chess');
    el.textContent = 'Play Chess';
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      approachChess();
    });
    const marker = new maplibregl.Marker({ element: el }).setLngLat([chess.lng, chess.lat]).addTo(map);
    return () => {
      marker.remove();
    };
  }, [park, view, approachChess]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geometry || view === 'earth') return;
    const markers = geometry.features
      .filter((feature) => feature.name && (feature.detail === 'statue' || feature.detail === 'fountain' || feature.detail === 'pavilion'))
      .slice(0, 24)
      .map((feature) => {
        const point = featurePoint(feature);
        if (!point) return null;
        const el = document.createElement('button');
        el.className = 'landmark-pin';
        el.setAttribute('aria-label', feature.name ?? 'Landmark');
        const tip = document.createElement('span');
        tip.className = 'park-tip';
        tip.textContent = feature.artist ? `${feature.name} · ${feature.artist}` : feature.name ?? 'Landmark';
        el.appendChild(tip);
        el.addEventListener('click', (event) => event.stopPropagation());
        return new maplibregl.Marker({ element: el }).setLngLat(point).addTo(map);
      })
      .filter((marker): marker is maplibregl.Marker => Boolean(marker));
    return () => markers.forEach((marker) => marker.remove());
  }, [geometry, view, park]);

  return (
    <div className="relative h-full w-full">
      {view === 'earth' && park ? (
        <EarthTiles lat={park.lat} lng={park.lng} onAerial={() => setView('aerial')} />
      ) : (
        <div ref={mountRef} className="h-full w-full" />
      )}
      {view === 'illustrated' && <div className="park-atmosphere" aria-hidden="true" />}
      <div className="absolute left-1/2 top-3 z-10 flex -translate-x-1/2 gap-2">
        {(['aerial', 'illustrated', 'earth'] as const).map((mode) => (
          <button key={mode} className={`chip park-ctrl ${view === mode ? 'active' : ''}`} onClick={() => setView(mode)}>
            {mode === 'aerial' ? 'Aerial Live' : mode === 'illustrated' ? 'Illustrated' : '3D Earth'}
          </button>
        ))}
      </div>
      <div className="absolute right-3 top-16 z-10 flex flex-col gap-2">
        {park && (
          <a className="ghost-btn park-ctrl !px-3 !py-1 text-xs" href={googleEarthUrl(park.lat, park.lng)} target="_blank" rel="noreferrer">
            Open in Google Earth
          </a>
        )}
        <button className="gold-btn !px-3 !py-1 text-xs" onClick={() => approachArcade()}>Arcade</button>
        <button className="emerald-btn !px-3 !py-1 text-xs" onClick={() => approachChess()}>Play Chess</button>
        <button className="emerald-btn !px-3 !py-1 text-xs" onClick={() => setPanel('volunteer')}>Volunteer</button>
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
    layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#166534' } }],
  };
}

function clearScenery(map: maplibregl.Map) {
  const existing = (map as maplibregl.Map & { __scenery?: maplibregl.Marker[] }).__scenery ?? [];
  existing.forEach((marker) => marker.remove());
  (map as maplibregl.Map & { __scenery?: maplibregl.Marker[] }).__scenery = [];
}

function paintGeometry(map: maplibregl.Map, geometry: ParkGeometry, aerial: boolean) {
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
      paint: { 'fill-color': '#22c55e', 'fill-opacity': aerial ? 0 : 0.72 },
    },
    {
      id: 'park-boundary',
      type: 'fill',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'boundary'],
      paint: { 'fill-color': '#16a34a', 'fill-opacity': aerial ? 0 : 0.88 },
    },
    {
      id: 'park-edge',
      type: 'line',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'boundary'],
      paint: { 'line-color': '#e2e8f0', 'line-width': aerial ? 2 : 5, 'line-opacity': aerial ? 0 : 0.55 },
    },
    {
      id: 'park-water',
      type: 'fill',
      source: 'park',
      filter: ['all', ['==', ['get', 'kind'], 'water'], ['==', ['geometry-type'], 'Polygon']],
      paint: { 'fill-color': '#38bdf8', 'fill-opacity': aerial ? 0 : 0.88 },
    },
    {
      id: 'park-path-edge',
      type: 'line',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'path'],
      paint: { 'line-color': '#cbd5e1', 'line-width': 8, 'line-opacity': aerial ? 0 : 0.9 },
    },
    {
      id: 'park-paths',
      type: 'line',
      source: 'park',
      filter: ['==', ['get', 'kind'], 'path'],
      paint: { 'line-color': '#f8fafc', 'line-width': 5, 'line-opacity': aerial ? 0 : 0.98 },
    },
    {
      id: 'park-streams',
      type: 'line',
      source: 'park',
      filter: ['all', ['==', ['get', 'kind'], 'water'], ['==', ['geometry-type'], 'LineString']],
      paint: { 'line-color': '#7dd3fc', 'line-width': 3, 'line-opacity': aerial ? 0 : 1 },
    },
    {
      id: 'park-fountains',
      type: 'circle',
      source: 'park',
      filter: ['all', ['==', ['get', 'kind'], 'water'], ['==', ['geometry-type'], 'Point']],
      paint: { 'circle-radius': 11, 'circle-color': '#7dd3fc', 'circle-stroke-color': '#e0f2fe', 'circle-stroke-width': 2, 'circle-blur': 0.15, 'circle-opacity': aerial ? 0 : 1 },
    },
  ];
  for (const layer of layers) {
    if (!map.getLayer(layer.id)) map.addLayer(layer);
    else if (layer.paint) {
      for (const [key, value] of Object.entries(layer.paint)) {
        map.setPaintProperty(layer.id, key, value);
      }
    }
  }
}

function featurePoint(feature: ParkGeometry['features'][number]): [number, number] | null {
  if (feature.geometry.type === 'Point') return feature.geometry.coordinates;
  const ring = feature.geometry.type === 'Polygon' ? feature.geometry.coordinates[0] : feature.geometry.coordinates;
  if (!ring?.length) return null;
  const lng = ring.reduce((sum, coord) => sum + coord[0], 0) / ring.length;
  const lat = ring.reduce((sum, coord) => sum + coord[1], 0) / ring.length;
  return [lng, lat];
}

function propMarkup(detail: string): string {
  if (detail === 'statue') return '<span class="park-statue"><i></i><b></b></span>';
  if (detail === 'lamp') return '<span class="park-lamp"><i></i></span>';
  if (detail === 'fountain') return '<span class="park-fountain"><i></i><i></i></span>';
  if (detail === 'bench') return '<span class="park-bench"></span>';
  if (detail === 'pavilion' || detail === 'bridge') return '<span class="park-pavilion"></span>';
  return '<span class="park-flower"></span>';
}

function paintScenery(map: maplibregl.Map, geometry: ParkGeometry) {
  const existing = (map as maplibregl.Map & { __scenery?: maplibregl.Marker[] }).__scenery ?? [];
  existing.forEach((marker) => marker.remove());
  const markers: maplibregl.Marker[] = [];
  const trees = geometry.features.filter((feature) => feature.kind === 'tree' && feature.geometry.type === 'Point').slice(0, 48);
  trees.forEach((feature, index) => {
    if (feature.geometry.type !== 'Point') return;
    const el = document.createElement('div');
    const kind = feature.detail === 'maple' || feature.detail === 'evergreen' ? feature.detail : index % 3 === 0 ? 'maple' : index % 3 === 1 ? 'evergreen' : 'oak';
    el.className = 'park-marker';
    el.innerHTML = `<span class="park-tree park-tree-${kind}" style="--canopy:${TREE_COLORS[kind]}"></span>`;
    markers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(feature.geometry.coordinates).addTo(map));
  });
  geometry.features
    .filter((feature) => feature.kind === 'amenity' || feature.detail === 'fountain' || feature.kind === 'water')
    .slice(0, 48)
    .forEach((feature) => {
      const point = featurePoint(feature);
      if (!point) return;
      if (feature.kind === 'water' && feature.geometry.type !== 'Point' && feature.detail !== 'fountain') return;
      const el = document.createElement('div');
      const detail = feature.detail || (feature.kind === 'water' ? 'fountain' : 'bench');
      el.className = 'park-marker';
      el.title = feature.name ?? detail;
      el.innerHTML = propMarkup(detail);
      markers.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(point).addTo(map));
    });
  (map as maplibregl.Map & { __scenery?: maplibregl.Marker[] }).__scenery = markers;
}
