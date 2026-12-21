import { useEffect } from 'react';
import { Globe2, Map, MessageCircle, QrCode, Shield, UserRound } from 'lucide-react';
import { GlobeStage } from './components/GlobeStage.tsx';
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
import { UsaMapStage } from './components/UsaMapStage.tsx';
import { useParcumStore } from './store/useParcumStore.ts';

export default function App() {
  const stage = useParcumStore((s) => s.stage);
  const boot = useParcumStore((s) => s.boot);
  const panel = useParcumStore((s) => s.panel);
  const setPanel = useParcumStore((s) => s.setPanel);
  const leavePark = useParcumStore((s) => s.leavePark);
  const parkId = useParcumStore((s) => s.selectedParkId);
  const enableGps = useParcumStore((s) => s.enableGps);
  const gpsStatus = useParcumStore((s) => s.gpsStatus);
  const walkMode = useParcumStore((s) => s.walkMode);
  const toast = useParcumStore((s) => s.toast);
  const setToast = useParcumStore((s) => s.setToast);
  const backendLive = useParcumStore((s) => s.backendLive);
  const setKey = useParcumStore((s) => s.setKey);
  const profile = useParcumStore((s) => s.profile);
  const parks = useParcumStore((s) => s.parks);
  const park = parks.find((item) => item.id === parkId);

  useEffect(() => {
    void boot();
  }, [boot]);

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

  return (
    <div className="relative h-full w-full overflow-hidden">
      {stage === 'globe' && <GlobeStage />}
      {stage === 'usa' && <UsaMapStage />}
      {stage === 'park' && (
        <div className="relative h-full w-full">
          <ParkWorld />
          <div className="pointer-events-none absolute left-3 top-3 right-3 flex items-start justify-between gap-2">
            <div className="panel pointer-events-auto rounded-2xl px-3 py-2">
              <p className="display text-lg">{park?.name}</p>
              <p className="text-xs text-[var(--muted)]">
                {park?.city} · {walkMode === 'gps' ? 'GPS walk' : 'Walk simulator'} · {gpsStatus}
              </p>
            </div>
            <div className="pointer-events-auto flex gap-2">
              <button className="ghost-btn" onClick={leavePark}>
                USA map
              </button>
              <button className="gold-btn" onClick={() => void enableGps()}>
                GPS
              </button>
            </div>
          </div>
          <div className="absolute bottom-24 left-3 md:bottom-8">
            <Joystick />
          </div>
          <p className="pointer-events-none absolute bottom-24 right-3 hidden text-xs text-[var(--muted)] md:block">
            WASD / arrows · tap to walk · approach a beacon
          </p>
        </div>
      )}

      {panel === 'chat' && <ChatPanel />}
      {panel === 'profile' && <ProfilePanel />}
      {panel === 'privacy' && <PrivacyPanel />}
      {panel === 'qr' && <QrPanel />}
      {panel === 'scan' && <ScanPanel />}
      {panel === 'activity' && <ActivityPanel />}
      {panel === 'create' && <CreatePanel />}

      {toast && (
        <div className="panel absolute left-1/2 top-4 z-30 -translate-x-1/2 rounded-full px-4 py-2 text-sm">{toast}</div>
      )}

      {stage !== 'globe' && (
        <nav className="hud-safe panel absolute inset-x-2 bottom-2 z-30 flex items-center justify-around rounded-3xl px-2 py-2">
          <button className="ghost-btn !px-3" onClick={() => useParcumStore.getState().enterUsa()}>
            <Map size={18} />
          </button>
          <button className="ghost-btn !px-3" onClick={() => setPanel(panel === 'chat' ? 'none' : 'chat')}>
            <MessageCircle size={18} />
          </button>
          <button className="ghost-btn !px-3" onClick={() => setPanel(panel === 'profile' ? 'none' : 'profile')}>
            <UserRound size={18} />
          </button>
          <button className="ghost-btn !px-3" onClick={() => setPanel(panel === 'privacy' ? 'none' : 'privacy')}>
            <Shield size={18} />
          </button>
          <button className="ghost-btn !px-3" onClick={() => setPanel(panel === 'qr' ? 'none' : 'qr')}>
            <QrCode size={18} />
          </button>
          <button className="ghost-btn !px-3" onClick={() => setPanel(panel === 'scan' ? 'none' : 'scan')}>
            <Globe2 size={18} />
          </button>
          {stage === 'park' && (
            <button className="gold-btn !px-3" onClick={() => setPanel('create')}>
              Pin
            </button>
          )}
        </nav>
      )}

      <div className="pointer-events-none absolute right-3 top-3 hidden text-[10px] uppercase tracking-[0.25em] text-[var(--muted)] md:block">
        {backendLive ? 'live mesh' : 'offline lantern'} · {profile.archetype}
      </div>
    </div>
  );
}
