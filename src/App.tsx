import { useEffect } from 'react';
import { Bell, Map, MessageCircle, QrCode, Shield, UserRound } from 'lucide-react';
import { levelFromXp } from '../shared/levels.ts';
import { Arcade } from './components/Arcade.tsx';
import { ChessArena } from './components/ChessArena.tsx';
import { AtlasStage } from './components/AtlasStage.tsx';
import { CharacterHud } from './components/CharacterHud.tsx';
import { WelcomeGate } from './components/WelcomeGate.tsx';
import { VolunteerPanel } from './components/VolunteerPanel.tsx';
import { AvatarPortrait } from './components/AvatarPortrait.tsx';
import { Joystick } from './components/Joystick.tsx';
import { ParkWorld } from './components/ParkWorld.tsx';
import {
  ActivityPanel,
  ChatPanel,
  CreatePanel,
  PrivacyPanel,
  ProfilePanel,
  QrPanel,
  ScanPanel,
} from './components/Panels.tsx';
import { useParcumStore } from './store/useParcumStore.ts';

export default function App() {
  const stage = useParcumStore((s) => s.stage);
  const boot = useParcumStore((s) => s.boot);
  const panel = useParcumStore((s) => s.panel);
  const setPanel = useParcumStore((s) => s.setPanel);
  const leavePark = useParcumStore((s) => s.leavePark);
  const parkId = useParcumStore((s) => s.selectedParkId);
  const enableGps = useParcumStore((s) => s.enableGps);
  const walkMode = useParcumStore((s) => s.walkMode);
  const toast = useParcumStore((s) => s.toast);
  const celebrate = useParcumStore((s) => s.celebrate);
  const setToast = useParcumStore((s) => s.setToast);
  const setCelebrate = useParcumStore((s) => s.setCelebrate);
  const setKey = useParcumStore((s) => s.setKey);
  const profile = useParcumStore((s) => s.profile);
  const authUser = useParcumStore((s) => s.authUser);
  const continueAsGuest = useParcumStore((s) => s.continueAsGuest);
  const recenterOnMe = useParcumStore((s) => s.recenterOnMe);
  const parks = useParcumStore((s) => s.parks);
  const park = parks.find((item) => item.id === parkId);
  const questLabel = useParcumStore((s) => s.questLabel);
  const unreadNotifications = useParcumStore((s) => s.unreadNotifications);
  const notifications = useParcumStore((s) => s.notifications);
  const markNotificationsRead = useParcumStore((s) => s.markNotificationsRead);
  const openNotification = useParcumStore((s) => s.openNotification);
  const level = levelFromXp(profile.xp);

  useEffect(() => {
    void boot();
  }, [boot]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      useParcumStore.getState().tick(dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      const state = useParcumStore.getState();
      if (state.backendLive) void state.refreshLiveData();
      else useParcumStore.setState({ activities: [...state.activities] });
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => setKey(e.key.toLowerCase(), true);
    const up = (e: KeyboardEvent) => setKey(e.key.toLowerCase(), false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [setKey]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast, setToast]);

  useEffect(() => {
    if (!celebrate) return;
    const id = window.setTimeout(() => setCelebrate(null), 3200);
    return () => window.clearTimeout(id);
  }, [celebrate, setCelebrate]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {(
        <header className="panel absolute inset-x-2 top-2 z-30 flex items-center justify-between gap-2 rounded-2xl px-3 py-2">
          <div>
            <p className="display text-sm text-[var(--gold)]">PARCUM</p>
            <p className="text-xs text-[var(--muted)]">
              {stage === 'park' ? `${park?.name ?? 'Park'} · ${park?.city ?? ''}` : questLabel ?? 'United States parks'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(stage === 'park' || panel === 'create') && (
              <button className="ghost-btn !px-3 !py-1 text-sm" onClick={() => { setPanel('none'); leavePark(); }}>
                ← Back to Map
              </button>
            )}
            {!authUser && (
              <button className="ghost-btn !px-3 !py-1 text-sm" onClick={() => void continueAsGuest()}>
                Continue as Guest
              </button>
            )}
            <button className="relative ghost-btn !px-2 !py-1" onClick={() => setPanel(panel === 'notifications' ? 'none' : 'notifications')} aria-label="Notifications">
              <Bell size={16} />
              {unreadNotifications > 0 && <span className="notify-badge">{unreadNotifications}</span>}
            </button>
            <button className="emerald-btn inline-flex items-center gap-2 !px-3 !py-1 text-sm" onClick={() => setPanel('profile')}>
              <AvatarPortrait id={profile.avatarId} size={22} />
              {authUser ? `${authUser.displayName} · ${authUser.guest ? 'Guest · ' : ''}Lv ${level.level} · ${profile.xp} XP` : 'Sign Up / Sign In'}
            </button>
          </div>
        </header>
      )}

      <div className="h-full pt-16">
        {stage !== 'park' && <AtlasStage />}
        {stage === 'park' && (
          <div className="relative h-full w-full">
            <ParkWorld />
            <div className="absolute left-3 top-3 z-10 flex flex-col gap-2">
              <button className="emerald-btn inline-flex items-center gap-2 !px-4 !py-2 text-sm" onClick={() => void enableGps()}>
                {walkMode === 'gps' && <span className="live-dot" />}
                {walkMode === 'gps' ? 'Live GPS Active' : "I'm in the park — Use GPS"}
              </button>
              <button className="ghost-btn park-ctrl !px-3 !py-1 text-xs" onClick={() => useParcumStore.setState({ walkMode: 'sim', gpsStatus: 'Walk preview' })}>
                {walkMode === 'gps' ? 'Walk preview' : 'Simulate walk'}
              </button>
              <button className="ghost-btn park-ctrl !px-3 !py-1 text-xs" onClick={() => recenterOnMe()}>
                Recenter on Me
              </button>
              <button className="emerald-btn !px-3 !py-1 text-xs" onClick={() => setPanel('volunteer')}>
                Volunteer in the Park
              </button>
            </div>
            <div className="absolute bottom-24 right-16 md:bottom-8">
              <Joystick />
            </div>
          </div>
        )}
      </div>

      <WelcomeGate />
      <CharacterHud />
      {panel === 'chat' && <ChatPanel />}
      {panel === 'profile' && <ProfilePanel />}
      {panel === 'privacy' && <PrivacyPanel />}
      {panel === 'qr' && <QrPanel />}
      {panel === 'scan' && <ScanPanel />}
      {panel === 'activity' && <ActivityPanel />}
      {panel === 'create' && <CreatePanel />}
      {panel === 'arcade' && stage === 'park' && <Arcade />}
      {panel === 'chess' && stage === 'park' && <ChessArena />}
      {panel === 'volunteer' && <VolunteerPanel />}
      {panel === 'notifications' && (
        <aside className="panel absolute right-3 top-16 z-40 w-[min(92vw,340px)] rounded-3xl p-3">
          <div className="flex items-center justify-between">
            <p className="display text-sm text-[var(--gold)]">Notifications</p>
            <button className="chip" onClick={() => void markNotificationsRead()}>Mark all read</button>
          </div>
          {notifications.length === 0 && <p className="mt-2 text-sm text-[var(--muted)]">No notifications yet.</p>}
          {notifications.map((note) => (
            <button key={note.id} className="mt-2 block w-full rounded-2xl border border-[var(--line)] p-2 text-left" onClick={() => openNotification(note)}>
              <strong className="text-sm">{note.title}</strong>
              <p className="text-xs text-[var(--muted)]">{note.body}</p>
            </button>
          ))}
        </aside>
      )}

      {celebrate && (
        <div className="panel absolute left-1/2 top-16 z-40 -translate-x-1/2 rounded-2xl px-4 py-2 text-sm text-[var(--gold)]">{celebrate}</div>
      )}
      {toast && !celebrate && (
        <div className="panel absolute left-1/2 top-16 z-40 -translate-x-1/2 rounded-full px-4 py-2 text-sm">{toast}</div>
      )}

      {(
        <nav className="hud-safe panel absolute inset-x-2 bottom-2 z-30 flex items-center justify-around rounded-3xl px-1 py-2">
          <button className="ghost-btn flex flex-col items-center !px-2 !py-1 text-[10px]" onClick={() => useParcumStore.getState().enterUsa()}>
            <Map size={16} /> Parks
          </button>
          <button className="ghost-btn flex flex-col items-center !px-2 !py-1 text-[10px]" onClick={() => setPanel(panel === 'chat' ? 'none' : 'chat')}>
            <MessageCircle size={16} /> Chat
          </button>
          <button className="ghost-btn flex flex-col items-center !px-2 !py-1 text-[10px]" onClick={() => setPanel(panel === 'profile' ? 'none' : 'profile')}>
            <UserRound size={16} /> Profile
          </button>
          <button className="ghost-btn flex flex-col items-center !px-2 !py-1 text-[10px]" onClick={() => setPanel(panel === 'privacy' ? 'none' : 'privacy')}>
            <Shield size={16} /> Privacy
          </button>
          <button className="ghost-btn flex flex-col items-center !px-2 !py-1 text-[10px]" onClick={() => setPanel(panel === 'qr' ? 'none' : 'qr')}>
            <QrCode size={16} /> QR Code
          </button>
          <button className="emerald-btn !px-3 !py-2 text-xs" onClick={() => setPanel('create')}>
            + Create Activity
          </button>
        </nav>
      )}
    </div>
  );
}
