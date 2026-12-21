import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { formatMiles } from '../../shared/location.ts';
import { basemapStyle, type BasemapId } from '../lib/basemap.ts';
import { useParcumStore } from '../store/useParcumStore.ts';

export function AtlasStage() {
  const mountRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const parks = useParcumStore((s) => s.parks);
  const nearbyParks = useParcumStore((s) => s.nearbyParks);
  const userLocation = useParcumStore((s) => s.userLocation);
  const questLabel = useParcumStore((s) => s.questLabel);
  const enterPark = useParcumStore((s) => s.enterPark);
  const searchParksInArea = useParcumStore((s) => s.searchParksInArea);
  const query = useParcumStore((s) => s.query);
  const setQuery = useParcumStore((s) => s.setQuery);
  const searchRemoteParks = useParcumStore((s) => s.searchRemoteParks);
  const [basemap, setBasemap] = useState<BasemapId>('satellite');
  const [areaDirty, setAreaDirty] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const map = new maplibregl.Map({
      container: mount,
      style: basemapStyle(basemap),
      center: [-98.5, 39.8],
      zoom: 1.35,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.on('load', () => {
      map.setProjection({ type: 'globe' });
      map.setSky({
        'sky-color': '#07141f',
        'horizon-color': '#8eb7d8',
        'fog-color': '#d7e6f2',
        'sky-horizon-blend': 0.7,
        'horizon-fog-blend': 0.6,
        'fog-ground-blend': 0.4,
        'atmosphere-blend': 0.9,
      });
    });
    map.on('moveend', () => {
      if (map.getZoom() >= 9) setAreaDirty(true);
    });
    mapRef.current = map;
    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) return;
    let flown = false;
    const fly = () => {
      if (flown || !mapRef.current) return;
      flown = true;
      map.flyTo({
        center: [userLocation.lng, userLocation.lat],
        zoom: 11.2,
        pitch: 28,
        speed: 0.7,
        curve: 1.4,
        essential: true,
      });
    };
    map.on('load', fly);
    map.on('idle', fly);
    fly();
    const retry = window.setInterval(fly, 400);
    const stop = window.setTimeout(() => window.clearInterval(retry), 4000);
    return () => {
      window.clearInterval(retry);
      window.clearTimeout(stop);
      map.off('load', fly);
      map.off('idle', fly);
    };
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const place = () => {
      markersRef.current.forEach((marker) => marker.remove());
      const source = nearbyParks.length ? nearbyParks : parks;
      markersRef.current = source.slice(0, 80).map((park) => {
        const el = document.createElement('button');
        el.className = 'park-beacon';
        el.title = park.name;
        el.setAttribute('aria-label', park.name);
        el.addEventListener('click', (event) => {
          event.stopPropagation();
          map.flyTo({ center: [park.lng, park.lat], zoom: 14.5, pitch: 40, speed: 0.9 });
          window.setTimeout(() => enterPark(park.slug), 700);
        });
        return new maplibregl.Marker({ element: el }).setLngLat([park.lng, park.lat]).addTo(map);
      });
    };
    if (map.loaded()) place();
    else map.once('load', place);
  }, [nearbyParks, parks, enterPark, basemap]);

  const list = nearbyParks.length ? nearbyParks : [];

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center px-3">
        <div className="panel pointer-events-auto w-full max-w-xl rounded-3xl p-3">
          {questLabel && <p className="display text-sm text-[var(--gold)]">{questLabel}</p>}
          <div className="mt-2 flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void searchRemoteParks();
              }}
              placeholder="Search any US park, city, or state"
              className="flex-1 rounded-full border border-[var(--line)] bg-transparent px-3 py-2 text-sm outline-none"
            />
            <button className={`chip ${basemap === 'satellite' ? 'active' : ''}`} onClick={() => setBasemap('satellite')}>
              Satellite
            </button>
            <button className={`chip ${basemap === 'dark' ? 'active' : ''}`} onClick={() => setBasemap('dark')}>
              Dark Topo
            </button>
          </div>
          {areaDirty && (
            <button
              className="ghost-btn mt-2 w-full !py-1 text-sm"
              onClick={() => {
                const center = mapRef.current?.getCenter();
                if (!center) return;
                setAreaDirty(false);
                void searchParksInArea(center.lat, center.lng);
              }}
            >
              Search parks in this area
            </button>
          )}
        </div>
      </div>
      {list.length > 0 && (
        <div className="panel absolute bottom-24 left-3 z-10 max-h-[38vh] w-[min(92vw,320px)] overflow-auto rounded-3xl p-3">
          <p className="text-xs text-[var(--muted)]">{list.length} real parks nearby</p>
          {list.slice(0, 12).map((park) => (
            <button key={park.id} className="mt-2 block w-full rounded-2xl border border-[var(--line)] p-2 text-left" onClick={() => enterPark(park.slug)}>
              <strong className="text-sm">{park.name}</strong>
              <p className="text-xs text-[var(--gold)]">{park.distanceLabel ?? formatMiles(park.meters)}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
