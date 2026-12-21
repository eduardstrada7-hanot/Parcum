import { MapPin, Navigation, Search } from 'lucide-react';
import { ACTIVITY_CATEGORIES } from '../../shared/types.ts';
import { projectUsa } from '../../shared/geo.ts';
import { usaOutlinePath } from '../lib/usaOutline.ts';
import { filteredParks, useParcumStore } from '../store/useParcumStore.ts';

const US_PATH = usaOutlinePath();

export function UsaMapStage() {
  const query = useParcumStore((s) => s.query);
  const category = useParcumStore((s) => s.category);
  const liveOnly = useParcumStore((s) => s.liveOnly);
  const setQuery = useParcumStore((s) => s.setQuery);
  const setCategory = useParcumStore((s) => s.setCategory);
  const setLiveOnly = useParcumStore((s) => s.setLiveOnly);
  const enterPark = useParcumStore((s) => s.enterPark);
  const nearMe = useParcumStore((s) => s.nearMe);
  const parks = filteredParks();
  const allParks = useParcumStore((s) => s.parks);

  return (
    <div className="flex h-full flex-col gap-3 p-3 pb-24 md:p-5 md:pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="display text-xs tracking-[0.4em] text-[var(--gold)]">UNITED STATES</p>
          <h2 className="display text-3xl md:text-4xl">Choose a living park</h2>
        </div>
        <button className="gold-btn inline-flex items-center gap-2" onClick={() => void nearMe()}>
          <Navigation size={16} /> Near Me
        </button>
      </header>

      <div className="panel flex flex-col gap-3 rounded-3xl p-3 md:flex-row md:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-full border border-[var(--line)] px-3 py-2">
          <Search size={16} className="text-[var(--gold)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search park, city, state, or activity"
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
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="panel relative overflow-hidden rounded-[28px]">
          <svg viewBox="0 0 100 80" className="h-full w-full">
            <defs>
              <radialGradient id="usaGlow" cx="50%" cy="40%" r="70%">
                <stop offset="0%" stopColor="#1d5a40" />
                <stop offset="100%" stopColor="#0a1c16" />
              </radialGradient>
            </defs>
            <rect width="100" height="80" fill="url(#usaGlow)" />
            <path d={US_PATH} fill="#164833" stroke="#e0b85a" strokeWidth="0.35" opacity="0.95" />
            {allParks.map((park) => {
              const visible = parks.some((item) => item.id === park.id);
              const { x, y } = projectUsa(park.lat, park.lng);
              return (
                <g
                  key={park.id}
                  transform={`translate(${x} ${y * 0.8})`}
                  className="cursor-pointer"
                  opacity={visible ? 1 : 0.18}
                  onClick={() => enterPark(park.slug)}
                >
                  <circle r="2.4" fill="#f3d48a" opacity="0.25">
                    <animate attributeName="r" values="1.6;3.2;1.6" dur="2.4s" repeatCount="indefinite" />
                  </circle>
                  <circle r="0.9" fill="#f3d48a" />
                  {visible && (
                    <text y="-2.1" textAnchor="middle" fontSize="1.55" fill="#f6f0e4">
                      {park.state}
                    </text>
                  )}
                  <title>{`${park.name} · ${park.city}`}</title>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="panel min-h-0 overflow-auto rounded-[28px] p-3">
          <p className="mb-3 text-sm text-[var(--muted)]">{parks.length} parks match your lantern</p>
          <div className="flex flex-col gap-2">
            {parks.map((park) => (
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
                </p>
                <p className="mt-2 text-sm text-[var(--leaf)]">{park.blurb}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
