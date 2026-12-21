import { create } from 'zustand';
import { catalogParks, parkById, parkBySlug, registerPark, registerParks } from '../../shared/parks.ts';
import { filterCatalog } from '../../shared/search.ts';
import { BADGES } from '../../shared/badges.ts';
import { gpsToWorld, nearestPark, worldToGps, WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/geo.ts';
import type {
  Activity,
  ActivityCategory,
  ChatMessage,
  Explorer,
  Park,
  Profile,
} from '../../shared/types.ts';
import { seededActivities, seededChat, seededExplorers } from '../data/seed.ts';
import { loadJson, saveJson } from '../lib/storage.ts';
import { openRealtime, pingBackend } from '../lib/api.ts';
import { searchUsParks } from '../lib/parkSearch.ts';
import { discloseBadge, proveParkPresence, provisionMidnightIdentity } from '../lib/midnight/adapter.ts';
import { backupIdentityWithPasskey } from '../lib/midnight/identity.ts';
import type { MidnightConnection, ZkProofBundle } from '../lib/midnight/types.ts';

export type Stage = 'globe' | 'usa' | 'park';
export type Panel = 'none' | 'chat' | 'profile' | 'privacy' | 'qr' | 'create' | 'scan' | 'activity';

interface ParcumState {
  stage: Stage;
  parks: Park[];
  discoveredParks: Park[];
  searchStatus: string;
  selectedCity: string | null;
  selectedParkId: string | null;
  query: string;
  category: ActivityCategory | 'All';
  liveOnly: boolean;
  profile: Profile;
  activities: Activity[];
  explorers: Explorer[];
  chat: ChatMessage[];
  player: { x: number; y: number };
  walkMode: 'sim' | 'gps';
  gpsStatus: string;
  keys: Record<string, boolean>;
  stick: { x: number; y: number };
  target: { x: number; y: number } | null;
  panel: Panel;
  chatChannel: string;
  dmPeerId: string | null;
  selectedActivityId: string | null;
  backendLive: boolean;
  midnight: MidnightConnection | null;
  lastProof: ZkProofBundle | null;
  toast: string | null;
  visitedParks: string[];
  boot: () => Promise<void>;
  enterUsa: () => void;
  enterPark: (slug: string) => void;
  leavePark: () => void;
  setQuery: (query: string) => void;
  searchRemoteParks: () => Promise<void>;
  adoptPark: (park: Park) => void;
  setSelectedCity: (city: string | null) => void;
  setCategory: (category: ActivityCategory | 'All') => void;
  setLiveOnly: (liveOnly: boolean) => void;
  setPanel: (panel: Panel) => void;
  setChatChannel: (channel: string) => void;
  openDm: (peerId: string) => void;
  selectActivity: (id: string | null) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  guestCheckIn: (name: string, activityId: string) => void;
  joinActivity: (activityId: string, inviteCode?: string) => Promise<boolean>;
  createActivity: (input: Omit<Activity, 'id' | 'participants' | 'hostId' | 'hostName'>) => void;
  sendChat: (text: string, kind?: ChatMessage['kind'], meta?: Record<string, string>) => void;
  sendKudos: (peerName: string) => void;
  sendInvite: (peerId: string, activityId: string) => void;
  setKey: (key: string, down: boolean) => void;
  setStick: (x: number, y: number) => void;
  walkTo: (x: number, y: number) => void;
  tick: (dt: number) => void;
  enableGps: () => Promise<void>;
  nearMe: () => Promise<void>;
  togglePrivacy: () => void;
  backupPasskey: () => Promise<void>;
  generatePresenceProof: () => Promise<void>;
  discloseOwnedBadge: (badgeId: string) => Promise<void>;
  setToast: (toast: string | null) => void;
}

const defaultProfile: Profile = {
  id: 'local-explorer',
  name: 'Guest Explorer',
  archetype: 'Explorer',
  bio: 'Walking parks, collecting dawn light.',
  avatarHue: 142,
  xp: 40,
  badges: [],
  history: [],
  guest: true,
  privacyShield: false,
};

function award(profile: Profile, badgeId: string, xp: number): Profile {
  const badges = profile.badges.includes(badgeId) ? profile.badges : [...profile.badges, badgeId];
  return { ...profile, badges, xp: profile.xp + xp };
}

let socket: WebSocket | null = null;
let gpsWatch: number | null = null;
let booted = false;

function appendChat(existing: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  if (existing.some((message) => message.id === incoming.id)) return existing;
  return [...existing, incoming];
}

export const useParcumStore = create<ParcumState>((set, get) => ({
  stage: 'globe',
  parks: catalogParks(),
  discoveredParks: loadJson('discovered', []),
  searchStatus: '',
  selectedCity: null,
  selectedParkId: null,
  query: '',
  category: 'All',
  liveOnly: false,
  profile: loadJson('profile', defaultProfile),
  activities: loadJson('activities', seededActivities()),
  explorers: seededExplorers(),
  chat: loadJson('chat', seededChat()),
  player: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 },
  walkMode: 'sim',
  gpsStatus: 'Walk simulator ready',
  keys: {},
  stick: { x: 0, y: 0 },
  target: null,
  panel: 'none',
  chatChannel: 'global',
  dmPeerId: null,
  selectedActivityId: null,
  backendLive: false,
  midnight: null,
  lastProof: null,
  toast: null,
  visitedParks: loadJson('visited', []),

  boot: async () => {
    if (booted) return;
    booted = true;
    const discovered = loadJson<Park[]>('discovered', []);
    registerParks(discovered);
    const parks = catalogParks();
    const existingActivities = get().activities;
    const known = new Set(existingActivities.map((activity) => activity.parkId));
    const missing = parks.filter((park) => !known.has(park.id));
    const activities = missing.length ? [...existingActivities, ...seededActivities(missing)] : existingActivities;
    const explorerIds = new Set(get().explorers.map((explorer) => explorer.parkId));
    const missingExplorers = parks.filter((park) => !explorerIds.has(park.id));
    saveJson('activities', activities);
    set({
      parks,
      discoveredParks: discovered,
      activities,
      explorers: missingExplorers.length ? [...get().explorers, ...seededExplorers(missingExplorers)] : get().explorers,
    });
    const identity = await provisionMidnightIdentity();
    set({
      midnight: {
        mode: 'device',
        networkId: 'undeployed',
        identityId: identity.id,
        passkeyId: identity.passkeyId,
      },
      profile: { ...get().profile, privacyShield: true },
    });
    const live = await pingBackend();
    set({ backendLive: live });
    if (live) {
      socket = openRealtime((payload) => {
        const data = payload as { type?: string; explorers?: Explorer[]; chat?: ChatMessage };
        if (data.type === 'presence' && data.explorers) {
          const incoming = new Set(data.explorers.map((explorer) => explorer.parkId));
          const kept = get().explorers.filter((explorer) => explorer.parkId && !incoming.has(explorer.parkId));
          set({ explorers: [...data.explorers, ...kept] });
        }
        if (data.type === 'chat' && data.chat) {
          set((state) => ({ chat: appendChat(state.chat, data.chat!) }));
        }
      });
    }
    const path = window.location.pathname.match(/^\/park\/([a-z0-9-]+)/i);
    if (path) get().enterPark(path[1]);
    try {
      const { App } = await import('@capacitor/app');
      await App.addListener('appUrlOpen', ({ url }) => {
        const match = url.match(/park\/([a-z0-9-]+)/i);
        if (match) get().enterPark(match[1]);
      });
    } catch {
      // web
    }
  },

  enterUsa: () => set({ stage: 'usa', panel: 'none' }),

  enterPark: (slug) => {
    const park = parkBySlug(slug) ?? get().parks.find((item) => item.slug === slug);
    if (!park) {
      set({ toast: 'That park is not on the Parcum map yet.' });
      return;
    }
    get().adoptPark(park);
    const visited = Array.from(new Set([...get().visitedParks, park.id]));
    saveJson('visited', visited);
    let profile = get().profile;
    if (visited.length >= 3) profile = award(profile, 'trail-cartographer', 40);
    saveJson('profile', profile);
    window.history.replaceState({}, '', `/park/${park.slug}`);
    set({
      stage: 'park',
      selectedParkId: park.id,
      player: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 + 80 },
      chatChannel: `park:${park.id}`,
      panel: 'none',
      visitedParks: visited,
      profile,
      target: null,
    });
  },

  leavePark: () => {
    window.history.replaceState({}, '', '/');
    set({ stage: 'usa', selectedParkId: null, panel: 'none', chatChannel: 'global' });
  },

  setQuery: (query) => set({ query }),
  setSelectedCity: (selectedCity) => set({ selectedCity }),
  adoptPark: (park) => {
    const registered = registerPark(park);
    const parks = catalogParks();
    const discovered = parks.filter((item) => item.source === 'osm');
    saveJson('discovered', discovered);
    const hasActivities = get().activities.some((activity) => activity.parkId === registered.id);
    const hasExplorers = get().explorers.some((explorer) => explorer.parkId === registered.id);
    const activities = hasActivities ? get().activities : [...get().activities, ...seededActivities([registered])];
    const explorers = hasExplorers ? get().explorers : [...get().explorers, ...seededExplorers([registered])];
    saveJson('activities', activities);
    set({ parks, discoveredParks: discovered, activities, explorers });
  },
  searchRemoteParks: async () => {
    const query = get().query.trim();
    if (query.length < 3) {
      set({ searchStatus: '' });
      return;
    }
    set({ searchStatus: 'Searching US parks…' });
    const remote = await searchUsParks(query, get().backendLive);
    for (const park of remote) get().adoptPark(park);
    set({
      searchStatus: remote.length
        ? `${remote.length} live US park${remote.length === 1 ? '' : 's'} found`
        : get().backendLive
          ? 'No extra US parks matched'
          : 'Offline — showing the curated catalog',
    });
  },
  setCategory: (category) => set({ category }),
  setLiveOnly: (liveOnly) => set({ liveOnly }),
  setPanel: (panel) => set({ panel }),
  setChatChannel: (chatChannel) => set({ chatChannel, dmPeerId: chatChannel.startsWith('dm:') ? get().dmPeerId : null }),
  openDm: (peerId) => {
    const ids = [get().profile.id, peerId].sort();
    set({ panel: 'chat', chatChannel: `dm:${ids[0]}:${ids[1]}`, dmPeerId: peerId });
  },
  selectActivity: (selectedActivityId) => set({ selectedActivityId, panel: selectedActivityId ? 'activity' : 'none' }),

  updateProfile: (patch) => {
    const profile = { ...get().profile, ...patch, guest: false };
    saveJson('profile', profile);
    set({ profile });
  },

  guestCheckIn: (name, activityId) => {
    const profile = { ...get().profile, name: name.trim() || 'Guest Explorer', guest: true };
    saveJson('profile', profile);
    set({ profile });
    void get().joinActivity(activityId);
  },

  joinActivity: async (activityId, inviteCode) => {
    const activity = get().activities.find((item) => item.id === activityId);
    if (!activity) return false;
    if (activity.visibility === 'private') {
      if (!inviteCode || inviteCode !== activity.inviteCode) {
        set({ toast: 'Private activity — invite code required.' });
        return false;
      }
    }
    const profileId = get().profile.id;
    const activities = get().activities.map((item) =>
      item.id === activityId && !item.participants.includes(profileId)
        ? { ...item, participants: [...item.participants, profileId] }
        : item,
    );
    let profile = get().profile;
    profile = award(profile, 'park-pioneer', 55);
    const hour = new Date(activity.startsAt).getHours();
    if ((activity.category === 'Fitness' || activity.category === 'Wellness') && hour < 10) {
      profile = award(profile, 'dawn-mover', 30);
    }
    if (activity.category === 'Live Music' || activity.category === 'Art') {
      profile = award(profile, 'night-lantern', 20);
    }
    profile = {
      ...profile,
      history: [
        { activityId, parkId: activity.parkId, title: activity.title, at: Date.now() },
        ...profile.history,
      ].slice(0, 40),
    };
    saveJson('activities', activities);
    saveJson('profile', profile);
    const park = parkById(activity.parkId);
    get().sendChat(
      `${profile.name} checked in to ${activity.title} at ${park?.name ?? 'a park'}.`,
      'system',
    );
    set({ activities, profile, toast: `Checked in · +55 XP`, panel: 'none' });
    return true;
  },

  createActivity: (input) => {
    const activity: Activity = {
      ...input,
      id: `local-${Date.now()}`,
      participants: [get().profile.id],
      hostId: get().profile.id,
      hostName: get().profile.name,
    };
    const activities = [activity, ...get().activities];
    let profile = award(get().profile, 'verified-host', 80);
    saveJson('activities', activities);
    saveJson('profile', profile);
    set({ activities, profile, panel: 'none', toast: 'Activity pinned to the park map.' });
    get().sendChat(`${profile.name} opened ${activity.title}.`, 'system');
  },

  sendChat: (text, kind = 'text', meta) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const message: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      channel: get().chatChannel,
      authorId: get().profile.id,
      authorName: get().profile.name,
      text: trimmed,
      kind,
      ts: Date.now(),
      meta,
    };
    const chat = appendChat(get().chat, message);
    saveJson('chat', chat.slice(-200));
    let profile = get().profile;
    if (kind === 'kudos') profile = award(profile, 'community-bard', 15);
    saveJson('profile', profile);
    set({ chat, profile });
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'chat', message }));
    }
  },

  sendKudos: (peerName) => {
    get().sendChat(`Kudos to ${peerName} — the park felt brighter.`, 'kudos');
  },

  sendInvite: (peerId, activityId) => {
    const activity = get().activities.find((item) => item.id === activityId);
    const park = activity ? parkById(activity.parkId) : null;
    if (!activity || !park) return;
    get().openDm(peerId);
    get().sendChat(`Join me at ${activity.title} in ${park.name}.`, 'invite', {
      activityId,
      parkSlug: park.slug,
      parkName: park.name,
      title: activity.title,
    });
  },

  setKey: (key, down) => set({ keys: { ...get().keys, [key]: down } }),
  setStick: (x, y) => set({ stick: { x, y } }),
  walkTo: (x, y) => set({ target: { x, y }, walkMode: 'sim' }),

  tick: (dt) => {
    const state = get();
    if (state.stage !== 'park') return;
    if (state.walkMode === 'gps') {
      // explorers still wander
    } else {
      let dx = state.stick.x;
      let dy = state.stick.y;
      if (state.keys.w || state.keys.arrowup) dy -= 1;
      if (state.keys.s || state.keys.arrowdown) dy += 1;
      if (state.keys.a || state.keys.arrowleft) dx -= 1;
      if (state.keys.d || state.keys.arrowright) dx += 1;
      if (state.target && dx === 0 && dy === 0) {
        const tx = state.target.x - state.player.x;
        const ty = state.target.y - state.player.y;
        const dist = Math.hypot(tx, ty);
        if (dist < 6) set({ target: null });
        else {
          dx = tx / dist;
          dy = ty / dist;
        }
      }
      const mag = Math.hypot(dx, dy);
      if (mag > 0) {
        const speed = 150 * dt;
        const player = {
          x: Math.min(WORLD_WIDTH - 20, Math.max(20, state.player.x + (dx / mag) * speed)),
          y: Math.min(WORLD_HEIGHT - 20, Math.max(20, state.player.y + (dy / mag) * speed)),
        };
        set({ player });
      }
    }

    if (Math.random() < 0.04) {
      set({
        explorers: get().explorers.map((npc) => {
          if (npc.parkId !== get().selectedParkId) return npc;
          return {
            ...npc,
            x: Math.min(WORLD_WIDTH - 30, Math.max(30, npc.x + (Math.random() - 0.5) * 18)),
            y: Math.min(WORLD_HEIGHT - 30, Math.max(30, npc.y + (Math.random() - 0.5) * 18)),
          };
        }),
      });
    }
  },

  enableGps: async () => {
    const park = parkById(get().selectedParkId ?? '');
    if (!park) return;
    const onFix = (lat: number, lng: number) => {
      const mapped = gpsToWorld(lat, lng, park);
      set({
        walkMode: 'gps',
        player: { x: mapped.x, y: mapped.y },
        gpsStatus: mapped.inside ? 'GPS walking the park' : 'GPS outside park bounds — avatar clamped',
      });
    };
    try {
      const cap = await import('@capacitor/geolocation');
      const perm = await cap.Geolocation.requestPermissions();
      if (perm.location === 'denied') throw new Error('denied');
      if (gpsWatch !== null) await cap.Geolocation.clearWatch({ id: String(gpsWatch) });
      const id = await cap.Geolocation.watchPosition({ enableHighAccuracy: true }, (pos, err) => {
        if (err || !pos) return;
        onFix(pos.coords.latitude, pos.coords.longitude);
      });
      gpsWatch = Number(id) || 1;
      set({ gpsStatus: 'Capacitor GPS watch started' });
      return;
    } catch {
      // browser fallback
    }
    if (!navigator.geolocation) {
      set({ gpsStatus: 'Geolocation unavailable — use the walk simulator' });
      return;
    }
    if (gpsWatch !== null) navigator.geolocation.clearWatch(gpsWatch);
    gpsWatch = navigator.geolocation.watchPosition(
      (pos) => onFix(pos.coords.latitude, pos.coords.longitude),
      () => set({ gpsStatus: 'GPS permission denied — simulator remains available' }),
      { enableHighAccuracy: true },
    );
  },

  nearMe: async () => {
    const locate = () =>
      new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) reject(new Error('no geo'));
        else navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 4000 });
      });
    try {
      const pos = await locate();
      const nearest = nearestPark(pos.coords.latitude, pos.coords.longitude, get().parks);
      if (!nearest) return;
      set({
        toast: `Nearest beacon: ${nearest.park.name} · ${(nearest.meters / 1000).toFixed(1)} km`,
        query: nearest.park.city,
      });
      get().enterPark(nearest.park.slug);
    } catch {
      set({ toast: 'Location unavailable. Search a city or tap a beacon.' });
    }
  },

  togglePrivacy: () => {
    const profile = { ...get().profile, privacyShield: !get().profile.privacyShield };
    saveJson('profile', profile);
    set({
      profile,
      toast: profile.privacyShield ? 'Privacy Shield: Active' : 'Privacy Shield paused',
    });
  },

  backupPasskey: async () => {
    try {
      const identity = await backupIdentityWithPasskey();
      set({
        midnight: {
          mode: 'device',
          networkId: get().midnight?.networkId ?? 'undeployed',
          identityId: identity.id,
          passkeyId: identity.passkeyId,
        },
        toast: 'Passkey backup saved on this device.',
      });
    } catch (error) {
      set({ toast: error instanceof Error ? error.message : 'Passkey backup unavailable.' });
    }
  },

  generatePresenceProof: async () => {
    const park = parkById(get().selectedParkId ?? '');
    if (!park) {
      set({ toast: 'Enter a park to confirm you are here.' });
      return;
    }
    const gps = worldToGps(get().player.x, get().player.y, park);
    const sponsored = await proveParkPresence(
      {
        parkId: park.id,
        lat: gps.lat,
        lng: gps.lng,
        bounds: park.bounds,
        epoch: 1,
      },
      get().backendLive,
    );
    const proof = sponsored.proof;
    let profile = get().profile;
    if (proof.verified && sponsored.receipt.accepted) profile = award(profile, 'zk-guardian', 70);
    saveJson('profile', profile);
    set({
      lastProof: proof,
      profile,
      toast: proof.verified && sponsored.receipt.accepted ? 'You are here. Protected and free.' : 'Could not confirm this park visit.',
    });
    if (proof.verified) {
      get().sendChat(`${profile.name} shared a park visit badge.`, 'badge', { badgeId: 'zk-guardian' });
    }
  },

  discloseOwnedBadge: async (badgeId) => {
    if (!get().profile.badges.includes(badgeId)) {
      set({ toast: 'Badge not yet earned.' });
      return;
    }
    const sponsored = await discloseBadge(badgeId, get().backendLive);
    const badge = BADGES.find((item) => item.id === badgeId);
    set({ lastProof: sponsored.proof, toast: `Shared ${badge?.name ?? badgeId}` });
    get().sendChat(`${get().profile.name} shared ${badge?.name ?? badgeId}.`, 'badge', { badgeId });
  },

  setToast: (toast) => set({ toast }),
}));

export function filteredParks(): Park[] {
  const { parks, query, category, liveOnly, activities, selectedCity } = useParcumStore.getState();
  const matched = filterCatalog(parks, query, category, liveOnly, activities);
  if (!selectedCity) return matched;
  return matched.filter((park) => `${park.city}, ${park.state}` === selectedCity);
}
