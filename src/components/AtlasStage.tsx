import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { citiesForParks, parksInCity } from '../../shared/cities.ts';
import { formatMiles } from '../../shared/location.ts';
import { resolveStateQuery, stateByName, US_STATES } from '../../shared/states.ts';
import { basemapStyle, MAP_MAX_PITCH, MAP_MAX_ZOOM, type BasemapId } from '../lib/basemap.ts';
import { googleEarthUrl } from '../../shared/earth.ts';
import { useParcumStore } from '../store/useParcumStore.ts';

export function AtlasStage() {
  const mountRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const parks = useParcumStore((s) => s.parks);
  const activities = useParcumStore((s) => s.activities);
  const nearbyParks = useParcumStore((s) => s.nearbyParks);
  const cameraTarget = useParcumStore((s) => s.cameraTarget);
  const questLabel = useParcumStore((s) => s.questLabel);
  const activeState = useParcumStore((s) => s.activeState);
  const previewPark = useParcumStore((s) => s.previewPark);
  const previewParkSlug = useParcumStore((s) => s.previewParkSlug);
  const enterPark = useParcumStore((s) => s.enterPark);
  const selectedCity = useParcumStore((s) => s.selectedCity);
  const exploreCity = useParcumStore((s) => s.exploreCity);
  const toggleFavoritePark = useParcumStore((s) => s.toggleFavoritePark);
  const favoriteParks = useParcumStore((s) => s.profile.favoriteParks);
  const searchParksInArea = useParcumStore((s) => s.searchParksInArea);
  const exploreState = useParcumStore((s) => s.exploreState);
  const exploreQuery = useParcumStore((s) => s.exploreQuery);
  const query = useParcumStore((s) => s.query);
  const setQuery = useParcumStore((s) => s.setQuery);
  const authUser = useParcumStore((s) => s.authUser);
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
      maxZoom: MAP_MAX_ZOOM,
      maxPitch: MAP_MAX_PITCH,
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
    map.on('load', () => {
      void fetch('/us-states.json')
        .then((response) => response.json())
        .then((data) => {
          if (map.getSource('states')) return;
          map.addSource('states', { type: 'geojson', data });
          map.addLayer({
            id: 'state-fill',
            type: 'fill',
            source: 'states',
            paint: { 'fill-color': '#22d3ee', 'fill-opacity': 0.02 },
          });
          map.addLayer({
            id: 'state-line',
            type: 'line',
            source: 'states',
            paint: { 'line-color': '#34d399', 'line-width': 1.1, 'line-opacity': 0.45 },
          });
        })
        .catch(() => undefined);
    });
    map.on('mousemove', 'state-fill', (event) => {
      const name = event.features?.[0]?.properties?.name;
      map.getCanvas().style.cursor = name ? 'pointer' : '';
      if (typeof name === 'string') map.setFilter('state-line', ['==', ['get', 'name'], name]);
    });
    map.on('mouseleave', 'state-fill', () => {
      map.getCanvas().style.cursor = '';
      map.setFilter('state-line', null);
    });
    map.on('click', 'state-fill', (event) => {
      const name = event.features?.[0]?.properties?.name;
      const state = typeof name === 'string' ? stateByName(name) : undefined;
      if (state) void exploreState(state.code);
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
    if (!map || !cameraTarget) return;
    let flown = false;
    const fly = () => {
      if (flown || !mapRef.current) return;
      flown = true;
      map.flyTo({
        center: [cameraTarget.lng, cameraTarget.lat],
        zoom: cameraTarget.zoom,
        pitch: cameraTarget.zoom < 7 ? 0 : 28,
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
  }, [cameraTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const place = () => {
      markersRef.current.forEach((marker) => marker.remove());
      const source = useParcumStore.getState().authUser
        ? parksInCity(nearbyParks.length ? nearbyParks : parks, useParcumStore.getState().selectedCity, useParcumStore.getState().activeState)
        : [];
      markersRef.current = source.slice(0, 80).map((park, index) => {
        const count = activities.filter((activity) => activity.parkId === park.id).length;
        const el = document.createElement('button');
        el.className = 'park-beacon';
        el.setAttribute('aria-label', park.name);
        const tip = document.createElement('span');
        tip.className = 'park-tip';
        tip.textContent = `${park.name} · ${park.city}, ${park.state} · ${count} live`;
        el.appendChild(tip);
        el.addEventListener('click', (event) => {
          event.stopPropagation();
          event.preventDefault();
          if (useParcumStore.getState().panel === 'create') {
            useParcumStore.setState({ selectedParkId: park.id });
            return;
          }
          previewPark(park.slug);
        });
        const crowd = source.slice(0, index).filter((other) => Math.hypot(other.lat - park.lat, other.lng - park.lng) < 0.004).length;
        return new maplibregl.Marker({ element: el, offset: [crowd * 14, crowd * -10] }).setLngLat([park.lng, park.lat]).addTo(map);
      });
    };
    place();
    map.on('load', place);
    const retry = window.setInterval(place, 500);
    const stop = window.setTimeout(() => window.clearInterval(retry), 3000);
    return () => {
      window.clearInterval(retry);
      window.clearTimeout(stop);
      map.off('load', place);
    };
  }, [nearbyParks, parks, activities, previewPark, basemap, selectedCity, activeState, authUser]);

  const source = nearbyParks.length ? nearbyParks : [];
  const cities = citiesForParks(source, activeState);
  const list = parksInCity(source, selectedCity, activeState);
  const preview = list.find((park) => park.slug === previewParkSlug) ?? source.find((park) => park.slug === previewParkSlug) ?? parks.find((park) => park.slug === previewParkSlug);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      {authUser && <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center px-3">
        <div className="panel pointer-events-auto w-full max-w-xl rounded-3xl p-3">
          {questLabel && <p className="display text-sm text-[var(--gold)]">{questLabel}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (resolveStateQuery(e.target.value)) void exploreQuery(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void exploreQuery();
              }}
              placeholder="Search any US park, city, or state"
              className="min-w-[12rem] flex-1 rounded-full border border-[var(--line)] bg-transparent px-3 py-2 text-sm outline-none"
            />
            <select
              aria-label="Choose a state"
              className="rounded-full border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2 text-sm"
              value={activeState ?? ''}
              onChange={(e) => void exploreState(e.target.value)}
            >
              <option value="">All States</option>
              {US_STATES.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
            <button className={`chip ${basemap === 'satellite' ? 'active' : ''}`} onClick={() => setBasemap('satellite')}>
              Satellite
            </button>
            <button className={`chip ${basemap === 'dark' ? 'active' : ''}`} onClick={() => setBasemap('dark')}>
              Dark Topo
            </button>
          </div>
          {cities.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              <button className={`chip ${!selectedCity ? 'active' : ''}`} onClick={() => useParcumStore.setState({ selectedCity: null, previewParkSlug: null })}>
                All cities
              </button>
              {cities.slice(0, 12).map((city) => (
                <button key={`${city.state}-${city.city}`} className={`chip ${selectedCity === city.city ? 'active' : ''}`} onClick={() => exploreCity(city.city)}>
                  {city.city} · {city.count}
                </button>
              ))}
            </div>
          )}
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
      </div>}
      {authUser && (list.length > 0 || activeState) && (
        <div className="panel absolute bottom-24 left-3 z-10 max-h-[38vh] w-[min(92vw,320px)] overflow-auto rounded-3xl p-3">
          <p className="text-xs text-[var(--muted)]">{list.length ? `${list.length} real parks nearby` : 'No parks found in this state yet'}</p>
          {list.slice(0, 12).map((park) => (
            <button key={park.id} className="mt-2 block w-full rounded-2xl border border-[var(--line)] p-2 text-left" onClick={() => previewPark(park.slug)}>
              <strong className="text-sm">{park.name}</strong>
              <p className="text-xs text-[var(--gold)]">{park.city}, {park.state} · {park.distanceLabel ?? formatMiles(park.meters)}</p>
            </button>
          ))}
        </div>
      )}
      {preview && (
        <div className="panel absolute bottom-24 right-3 z-20 w-[min(92vw,340px)] rounded-3xl p-4">
          <p className="text-xs text-[var(--muted)]">{preview.city}, {preview.state}</p>
          <h3 className="display text-2xl">{preview.name}</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">{preview.blurb}</p>
          <p className="mt-2 text-sm">{preview.acreage} acres · {activities.filter((activity) => activity.parkId === preview.id).length} live activities</p>
          <div className="mt-3 flex gap-2">
            <button className="ghost-btn !px-3 !py-1 text-sm" onClick={() => void toggleFavoritePark(preview.id)}>
              {favoriteParks.includes(preview.id) ? '♥ Favorite Park' : '♡ Favorite Park'}
            </button>
            <button className="gold-btn !px-3 !py-1 text-sm" onClick={() => enterPark(preview.slug)}>Enter Park →</button>
            <a className="ghost-btn !px-3 !py-1 text-sm" href={googleEarthUrl(preview.lat, preview.lng)} target="_blank" rel="noreferrer">Open in Google Earth</a>
          </div>
        </div>
      )}
    </div>
  );
}
