import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Minus, Navigation, Plus, Search } from 'lucide-react';
import { ACTIVITY_CATEGORIES } from '../../shared/types.ts';
import { clusterParks } from '../../shared/cluster.ts';
import { projectUsa } from '../../shared/geo.ts';
import { usaOutlinePath } from '../lib/usaOutline.ts';
import { filteredParks, useParcumStore } from '../store/useParcumStore.ts';

const US_PATH = usaOutlinePath();

export function UsaMapStage() {
  const query = useParcumStore((s) => s.query);
  const category = useParcumStore((s) => s.category);
  const liveOnly = useParcumStore((s) => s.liveOnly);
  const searchStatus = useParcumStore((s) => s.searchStatus);
  const selectedCity = useParcumStore((s) => s.selectedCity);
  const setQuery = useParcumStore((s) => s.setQuery);
  const setCategory = useParcumStore((s) => s.setCategory);
  const setLiveOnly = useParcumStore((s) => s.setLiveOnly);
  const setSelectedCity = useParcumStore((s) => s.setSelectedCity);
  const searchRemoteParks = useParcumStore((s) => s.searchRemoteParks);
  const enterPark = useParcumStore((s) => s.enterPark);
  const nearMe = useParcumStore((s) => s.nearMe);
  const parks = useParcumStore((s) => s.parks);
  const activities = useParcumStore((s) => s.activities);
  const visibleParks = filteredParks();
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const zoom = view.zoom;
  const pan = { x: view.x, y: view.y };
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const pinch = useRef<number | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void searchRemoteParks();
    }, 450);
    return () => window.clearTimeout(handle);
  }, [query, searchRemoteParks]);

  const clusters = useMemo(
    () => clusterParks(visibleParks, zoom, selectedCity),
    [visibleParks, zoom, selectedCity],
  );

  const zoomBy = (delta: number) => {
    setView((current) => {
      const next = Math.min(8, Math.max(1, current.zoom + delta));
      const focusX = (50 - current.x) / current.zoom;
      const focusY = (40 - current.y) / current.zoom;
      return { zoom: next, x: 50 - next * focusX, y: 40 - next * focusY };
    });
  };

  const focusCity = (cityKey: string, lat: number, lng: number) => {
    const point = projectUsa(lat, lng);
    const nextZoom = 5.4;
    setSelectedCity(cityKey);
    setView({ zoom: nextZoom, x: 50 - nextZoom * point.x, y: 40 - nextZoom * point.y * 0.8 });
  };

  useEffect(() => {
    const node = mapRef.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomBy(event.deltaY > 0 ? -0.25 : 0.25);
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <div className="flex h-full flex-col gap-3 p-3 pb-24 pt-2 md:p-5 md:pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="display text-xs tracking-[0.4em] text-[var(--gold)]">UNITED STATES</p>
          <h2 className="display text-3xl md:text-4xl">Choose a living park</h2>
        </div>
        <button className="gold-btn inline-flex items-center gap-2" onClick={() => void nearMe()}>
          <Navigation size={16} /> Near Me
        </button>
      </header>

      <div className="panel flex flex-col gap-3 rounded-3xl p-3">
        <label className="flex flex-1 items-center gap-2 rounded-full border border-[var(--line)] px-3 py-2">
          <Search size={16} className="text-[var(--gold)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any US park, city, state, or activity"
            className="w-full bg-transparent outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={`chip ${category === 'All' ? 'active' : ''}`} onClick={() => setCategory('All')}>
            All
          </button>
          {ACTIVITY_CATEGORIES.map((item) => (
            <button
              key={item}
              className={`chip ${category === item ? 'active' : ''}`}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
          <button className={`chip ${liveOnly ? 'active' : ''}`} onClick={() => setLiveOnly(!liveOnly)}>
            Live now
          </button>
          {selectedCity && (
            <button
              className="chip active"
              onClick={() => {
                setSelectedCity(null);
                setView({ zoom: 1, x: 0, y: 0 });
              }}
            >
              {selectedCity} · clear
            </button>
          )}
        </div>
        {searchStatus && <p className="text-xs text-[var(--leaf)]">{searchStatus}</p>}
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1.4fr_0.8fr]">
        <div
          ref={mapRef}
          className="panel relative overflow-hidden rounded-[28px]"
          onPointerDown={(event) => {
            drag.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const svg = event.currentTarget.querySelector('svg');
            const rect = svg?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
            const scale = Math.min(rect.width / 100, rect.height / 80);
            const dx = (event.clientX - drag.current.x) / scale;
            const dy = (event.clientY - drag.current.y) / scale;
            setView((current) => ({ ...current, x: drag.current!.panX + dx, y: drag.current!.panY + dy }));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onTouchStart={(event) => {
            if (event.touches.length === 2) {
              const [a, b] = [event.touches[0], event.touches[1]];
              pinch.current = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
            }
          }}
          onTouchMove={(event) => {
            if (event.touches.length === 2 && pinch.current) {
              const [a, b] = [event.touches[0], event.touches[1]];
              const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
              zoomBy((dist - pinch.current) / 80);
              pinch.current = dist;
            }
          }}
        >
          <svg viewBox="0 0 100 80" className="h-full w-full touch-none">
            <defs>
              <radialGradient id="usaGlow" cx="50%" cy="40%" r="70%">
                <stop offset="0%" stopColor="#1d5a40" />
                <stop offset="100%" stopColor="#0a1c16" />
              </radialGradient>
            </defs>
            <rect width="100" height="80" fill="url(#usaGlow)" />
            <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
              <path d={US_PATH} fill="#164833" stroke="#e0b85a" strokeWidth={0.35 / zoom} opacity="0.95" />
              {clusters.map((cluster, index) => {
                const projected = projectUsa(cluster.lat, cluster.lng);
                const spread = selectedCity || zoom >= 3.1
                  ? {
                      x: projected.x + Math.cos((index / Math.max(clusters.length, 1)) * Math.PI * 2) * (clusters.length > 1 ? 2.6 : 0),
                      y: projected.y * 0.8 + Math.sin((index / Math.max(clusters.length, 1)) * Math.PI * 2) * (clusters.length > 1 ? 2.6 : 0),
                    }
                  : { x: projected.x, y: projected.y * 0.8 };
                const x = spread.x;
                const y = spread.y;
                const park = cluster.parks[0];
                const showLabel = zoom >= 1.8 || Boolean(selectedCity);
                const labelY = index % 2 === 0 ? -2.1 : 3.1;
                return (
                  <g
                    key={cluster.id}
                    transform={`translate(${x} ${y}) scale(${1 / zoom})`}
                    className="cursor-pointer"
                    onClick={(event) => {
                      event.stopPropagation();
                      if (cluster.kind === 'city') {
                        focusCity(`${park.city}, ${park.state}`, cluster.lat, cluster.lng);
                        return;
                      }
                      enterPark(park.slug);
                    }}
                  >
                    <circle r={cluster.kind === 'city' ? 2.3 : 1.5} fill="#f3d48a" opacity="0.22" />
                    <circle r={cluster.kind === 'city' ? 1.15 : 0.75} fill="#f3d48a" />
                    {showLabel && (
                      <text y={labelY} textAnchor="middle" fontSize="1.45" fill="#f6f0e4">
                        {cluster.kind === 'city' ? cluster.label : park.name}
                      </text>
                    )}
                    <title>
                      {cluster.kind === 'city'
                        ? `${park.city}: ${cluster.parks.map((item) => item.name).join(', ')}`
                        : `${park.name} · ${park.city}`}
                    </title>
                  </g>
                );
              })}
            </g>
          </svg>
          <div className="absolute right-3 top-3 flex flex-col gap-2">
            <button className="ghost-btn !px-3" onClick={() => zoomBy(0.4)} aria-label="Zoom in">
              <Plus size={16} />
            </button>
            <button className="ghost-btn !px-3" onClick={() => zoomBy(-0.4)} aria-label="Zoom out">
              <Minus size={16} />
            </button>
          </div>
        </div>

        <div className="panel min-h-0 overflow-auto rounded-[28px] p-3">
          <p className="mb-3 text-sm text-[var(--muted)]">
            {visibleParks.length} parks match · {parks.length} on the lantern
          </p>
          <div className="flex flex-col gap-2">
            {visibleParks.map((park) => (
              <button
                key={park.id}
                onClick={() => enterPark(park.slug)}
                className="rounded-2xl border border-[var(--line)] bg-white/3 p-3 text-left hover:border-[var(--gold)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong>{park.name}</strong>
                  <span className="text-xs text-[var(--gold)]">{park.state}</span>
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs text-[var(--muted)]">
                  <MapPin size={12} /> {park.city} · {park.acreage} acres
                  {park.source === 'osm' ? ' · discovered' : ''}
                </p>
                <p className="mt-2 text-sm text-[var(--leaf)]">{park.blurb}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {activities.filter((activity) => activity.parkId === park.id).length} live activities
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
