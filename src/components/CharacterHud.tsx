import { useState } from 'react';
import { levelFromXp } from '../../shared/levels.ts';
import { AvatarPortrait } from './AvatarPortrait.tsx';
import { useParcumStore } from '../store/useParcumStore.ts';

export function CharacterHud() {
  const authUser = useParcumStore((s) => s.authUser);
  const profile = useParcumStore((s) => s.profile);
  const activities = useParcumStore((s) => s.activities);
  const parks = useParcumStore((s) => s.parks);
  const visitedParks = useParcumStore((s) => s.visitedParks);
  const enterPark = useParcumStore((s) => s.enterPark);
  const setPanel = useParcumStore((s) => s.setPanel);
  const stage = useParcumStore((s) => s.stage);
  const [open, setOpen] = useState(true);
  if (!authUser) return null;
  const level = levelFromXp(profile.xp);
  const hosted = activities.filter((activity) => activity.hostId === authUser.id).length;
  const joined = profile.history.length;
  const upcoming = activities.filter((activity) => activity.hostId === authUser.id && activity.startsAt > Date.now()).length;

  return (
    <aside className={`panel absolute bottom-24 z-20 w-[min(72vw,250px)] rounded-3xl p-3 ${stage === 'park' ? 'left-3' : 'right-3'}`}>
      <button className="flex w-full items-center gap-2 text-left" onClick={() => setOpen((value) => !value)}>
        <span className="hud-hover">
          <AvatarPortrait id={profile.avatarId} size={52} />
        </span>
        <span>
          <strong className="block text-sm">{profile.name}</strong>
          <span className="text-xs text-[var(--gold)]">Lv {level.level} · {profile.xp} XP</span>
        </span>
      </button>
      {open && (
        <div className="mt-2">
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-[var(--emerald)]" style={{ width: `${Math.round(level.progress * 100)}%` }} />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-[var(--muted)]">
            <p>Badges {profile.badges.length}</p>
            <p>Parks {visitedParks.length}</p>
            <p>Chips {profile.chips}</p>
            <p>Joined {joined}</p>
            <p>Hosted {hosted}</p>
            <p>Upcoming {upcoming}</p>
          </div>
          <p className="mt-2 text-xs text-[var(--gold)]">Favorite parks</p>
          {profile.favoriteParks.length === 0 && <p className="text-[11px] text-[var(--muted)]">Star a park to fly there next time.</p>}
          {profile.favoriteParks.slice(0, 3).map((parkId) => {
            const park = parks.find((item) => item.id === parkId);
            return (
              <button key={parkId} className="ghost-btn mt-1 w-full !py-1 text-left text-xs" onClick={() => park && enterPark(park.slug)}>
                {park?.name ?? parkId}
              </button>
            );
          })}
          <div className="mt-2 flex gap-2">
            <button className="chip" onClick={() => setPanel('profile')}>Swap character</button>
            <button className="chip" onClick={() => setPanel('profile')}>Profile</button>
          </div>
        </div>
      )}
    </aside>
  );
}
