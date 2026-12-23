import { create } from 'zustand';
import { catalogParks, PARKS, parkById, parkBySlug, registerPark, registerParks } from '../../shared/parks.ts';
import { filterCatalog } from '../../shared/search.ts';
import { BADGES } from '../../shared/badges.ts';
import { gpsToWorld, nearestPark, worldToGps, WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/geo.ts';
import type { ParkGeometry } from '../../shared/geometry.ts';
import { guestNickname } from '../../shared/guest.ts';
import { chooseLaunchLocation, questBanner, type LocatedPlace } from '../../shared/location.ts';
import type { NearbyPark } from '../../shared/nearby.ts';
import { resolveStateQuery, shouldIgnoreLaunchLocation, stateByCode } from '../../shared/states.ts';
import { citiesForParks, parksInCity } from '../../shared/cities.ts';
import { DEFAULT_AVATAR } from '../../shared/avatars.ts';
import { normalizeGuestMemory } from '../../shared/guestMemory.ts';
import { canJoinActivity, isActivityLive } from '../../shared/schedule.ts';
import { primaryFavoritePark, welcomeBackMessage } from '../../shared/favorites.ts';
import { withParkLandmarks } from '../../shared/landmarks.ts';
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
import { openRealtime, pingBackend, sendRealtime } from '../lib/api.ts';
import { backend, type AppNotification, type AuthUser } from '../lib/backend.ts';
import { searchUsParks } from '../lib/parkSearch.ts';
import { discloseBadge, proveParkPresence, provisionMidnightIdentity } from '../lib/midnight/adapter.ts';
import { backupIdentityWithPasskey } from '../lib/midnight/identity.ts';
import type { MidnightConnection, ZkProofBundle } from '../lib/midnight/types.ts';

export type Stage = 'globe' | 'usa' | 'park';
export type Panel = 'none' | 'chat' | 'profile' | 'privacy' | 'qr' | 'create' | 'scan' | 'activity' | 'arcade' | 'notifications' | 'volunteer' | 'chess';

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
  authUser: AuthUser | null;
  authError: string | null;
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
  applyUser: (user: AuthUser) => void;
  signUp: (input: { displayName?: string; username: string; email: string; password: string; archetype?: string }) => Promise<boolean>;
  usernameSuggestions: string[];
  checkUsername: (username: string) => Promise<void>;
  signIn: (login: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  upgradeGuest: (input: { displayName: string; username: string; email: string; password: string; archetype: string }) => Promise<boolean>;
  refreshLiveData: () => Promise<void>;
  loadChatChannel: (channel: string) => Promise<void>;
  rewards: Array<{ id: string; name: string; description: string; unlocked: boolean; earnedAt: number | null; rarity?: string; xp?: number; progress: { current: number; goal: number } }>;
  friends: Array<{ id: string; username: string; display_name: string; current_park_id: string | null }>;
  incomingFriends: Array<{ id: string; username: string; display_name: string }>;
  muteParkChat: boolean;
  mutedParks: string[];
  celebrate: string | null;
  addFriend: (username: string) => Promise<void>;
  acceptFriend: (id: string) => Promise<void>;
  removeFriend: (id: string) => Promise<void>;
  toggleParkChatMute: (parkId?: string) => Promise<void>;
  refreshSocial: () => Promise<void>;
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
  setCelebrate: (celebrate: string | null) => void;
  nearbyParks: NearbyPark[];
  userLocation: LocatedPlace | null;
  questLabel: string | null;
  parkGeometry: Record<string, ParkGeometry>;
  heading: number;
  recenterNonce: number;
  continueAsGuest: (nickname?: string) => Promise<boolean>;
  continueWithGoogle: (credential?: string) => Promise<boolean>;
  beginQuest: () => Promise<void>;
  searchParksInArea: (lat: number, lng: number, fromLaunch?: boolean) => Promise<void>;
  loadParkGeometry: (slug: string) => Promise<void>;
  recenterOnMe: () => void;
  locationLocked: boolean;
  activeState: string | null;
  cameraTarget: { lat: number; lng: number; zoom: number; nonce: number } | null;
  livePeople: Array<{ id: string; name: string; parkId: string; lat: number; lng: number; hue: number }>;
  exploreState: (code: string) => Promise<void>;
  exploreQuery: (query?: string) => Promise<void>;
  previewParkSlug: string | null;
  previewPark: (slug: string) => void;
  exploreCity: (city: string) => void;
  notifications: AppNotification[];
  unreadNotifications: number;
  refreshNotifications: () => Promise<void>;
  markNotificationsRead: (id?: string) => Promise<void>;
  toggleFavoritePark: (parkId: string) => Promise<void>;
  openNotification: (note: AppNotification) => void;
  parties: Array<{ id: string; name: string; hostId: string; members: Array<{ id: string; username: string | null; displayName: string }> }>;
  partyInvites: Array<{ id: string; partyId: string; partyName: string; fromName: string; status: string }>;
  partyMessages: Array<{ id: string; partyId: string; authorId: string; authorName: string; text: string; kind: string; ts: number; meta?: Record<string, string> }>;
  activePartyId: string | null;
  refreshParties: () => Promise<void>;
  createParty: (name: string) => Promise<void>;
  openParty: (partyId: string) => Promise<void>;
  inviteToParty: (partyId: string, username: string) => Promise<void>;
  respondPartyInvite: (partyId: string, inviteId: string, accept: boolean) => Promise<void>;
  sendPartyMessage: (partyId: string, text: string, kind?: string) => Promise<void>;
  leaveParty: (partyId: string) => Promise<void>;
  enterFavoritePark: () => boolean;
  pendingArrival: { kind: 'activity' | 'arcade' | 'chess'; id?: string } | null;
  approachActivity: (id: string) => void;
  approachArcade: () => void;
  approachChess: () => void;
  chessMatch: unknown;
  setChessMatch: (match: unknown) => void;
  liveActivities: () => Activity[];
}

const defaultProfile: Profile = {
  id: 'local-explorer',
  name: 'Guest Explorer',
  archetype: 'Explorer',
  bio: 'Walking parks, collecting dawn light.',
  avatarHue: 142,
  avatarId: DEFAULT_AVATAR,
  xp: 40,
  chips: 500,
  interests: [],
  favoriteParks: [],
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
let realtimeHandler: ((payload: unknown) => void) | null = null;

function connectRealtime() {
  if (!realtimeHandler) return;
  socket?.close();
  socket = openRealtime(realtimeHandler);
}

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
  profile: (() => {
    const saved = { ...defaultProfile, ...loadJson('profile', defaultProfile) };
    const guest = normalizeGuestMemory(loadJson('guestIdentity', null));
    return guest ? { ...saved, name: guest.name, avatarId: guest.avatarId } : saved;
  })(),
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
  authUser: null,
  authError: null,
  lastProof: null,
  rewards: [],
  friends: [],
  incomingFriends: [],
  muteParkChat: false,
  mutedParks: [],
  celebrate: null,
  nearbyParks: [],
  userLocation: null,
  questLabel: null,
  parkGeometry: {},
  heading: 0,
  recenterNonce: 0,
  locationLocked: false,
  activeState: null,
  cameraTarget: null,
  livePeople: [],
  usernameSuggestions: [],
  toast: null,
  visitedParks: loadJson('visited', []),
  previewParkSlug: null,
  notifications: [],
  unreadNotifications: 0,
  pendingArrival: null,
  chessMatch: null,
  parties: [],
  partyInvites: [],
  partyMessages: [],
  activePartyId: null,

  boot: async () => {
    if (booted) return;
    booted = true;
    const discovered = loadJson<Park[]>('discovered', []);
    registerParks(discovered);
    const parks = catalogParks();
    const existingActivities = get().activities;
    const known = new Set(existingActivities.map((activity) => activity.parkId));
    const missing = parks.filter((park) => !known.has(park.id));
    const revived = existingActivities.some((activity) => isActivityLive(activity)) ? existingActivities : seededActivities(parks);
    const activities = missing.length ? [...revived, ...seededActivities(missing)] : revived;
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
      try {
        const me = await backend.me();
        if (me.user) {
          get().applyUser(me.user);
          const guest = normalizeGuestMemory(loadJson('guestIdentity', null));
          if (me.user.guest && guest && (guest.name !== me.user.displayName || guest.avatarId !== me.user.avatarId)) {
            get().updateProfile({ name: guest.name, avatarId: guest.avatarId });
          }
        }
        await get().refreshLiveData();
        await get().refreshSocial();
        await get().refreshNotifications();
        await get().refreshParties();
      } catch {
        // session optional
      }
      realtimeHandler = (payload) => {
        const data = payload as { type?: string; explorers?: Explorer[]; chat?: ChatMessage; activity?: Activity; notification?: AppNotification; people?: Array<{ id: string; name: string; parkId: string; lat: number; lng: number; hue: number }> };
        if (data.type === 'notification' && data.notification) {
          const note = data.notification;
          set((state) => ({
            notifications: [note, ...state.notifications.filter((item) => item.id !== note.id)],
            unreadNotifications: state.unreadNotifications + (note.read ? 0 : 1),
            toast: note.title,
          }));
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(note.title, { body: note.body });
          }
        }
        if (data.type === 'live' && data.people) {
          set({ livePeople: data.people });
        }
        if (data.type === 'presence' && data.explorers) {
          const incoming = new Set(data.explorers.map((explorer) => explorer.parkId));
          const kept = get().explorers.filter((explorer) => explorer.parkId && !incoming.has(explorer.parkId));
          set({ explorers: [...data.explorers, ...kept] });
        }
        if (data.type === 'party-message' && (payload as { message?: { id: string; partyId: string; authorId: string; authorName: string; text: string; kind: string; ts: number } }).message) {
          const message = (payload as { message: { id: string; partyId: string; authorId: string; authorName: string; text: string; kind: string; ts: number } }).message;
          if (message.partyId === get().activePartyId) {
            set((state) => ({ partyMessages: state.partyMessages.some((item) => item.id === message.id) ? state.partyMessages : [...state.partyMessages, message] }));
          }
          void get().refreshParties();
        }
        if (data.type === 'party-invite') {
          void get().refreshParties();
          set({ toast: 'You have a party invite.', panel: 'chat' });
        }
        if (data.type === 'chess' && (payload as { match?: unknown }).match) {
          set({ chessMatch: (payload as { match: unknown }).match });
        }
        if (data.type === 'chat' && data.chat) {
          const muted = data.chat.channel.startsWith('park:') && (get().muteParkChat || get().mutedParks.includes(data.chat.channel.slice(5)));
          if (!muted) set((state) => ({ chat: appendChat(state.chat, data.chat!) }));
        }
        if (data.type === 'activity' && data.activity) {
          const activity = data.activity;
          const me = get().authUser?.id ?? get().profile.id;
          const visible =
            activity.visibility !== 'private' ||
            activity.hostId === me ||
            activity.participants.includes(me);
          if (!visible) return;
          set((state) => ({
            activities: [activity, ...state.activities.filter((item) => item.id !== activity.id)],
          }));
        }
      };
      connectRealtime();
    }
    const path = window.location.pathname.match(/^\/park\/([a-z0-9-]+)/i);
    if (path) get().enterPark(path[1]);
    else if (get().authUser && primaryFavoritePark(get().profile.favoriteParks, get().parks)) get().enterFavoritePark();
    else if (get().authUser) void get().beginQuest();
    else set({ stage: 'globe', cameraTarget: { lat: 20, lng: -30, zoom: 1.45, nonce: Date.now() } });
    const googleStatus = new URLSearchParams(window.location.search);
    if (googleStatus.get('google') === 'setup') {
      set({ toast: 'Google sign-in needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the app secrets.', panel: 'profile' });
    } else if (googleStatus.get('google') === 'failed') {
      set({ toast: googleStatus.get('reason') || 'Google sign-in did not finish.', panel: 'profile' });
    }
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
      previewParkSlug: null,
      player: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 + 80 },
      chatChannel: `park:${park.id}`,
      panel: 'none',
      visitedParks: visited,
      profile,
      target: null,
    });
    if (get().backendLive) {
      void get().refreshLiveData();
      void get().loadParkGeometry(park.slug);
      if (get().authUser) void backend.presence(park.id);
    } else {
      void get().loadParkGeometry(park.slug);
    }
  },

  leavePark: () => {
    window.history.replaceState({}, '', '/');
    set({ stage: 'usa', selectedParkId: null, panel: 'none', chatChannel: 'global', previewParkSlug: null });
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
  setChatChannel: (chatChannel) => {
    set({ chatChannel, dmPeerId: chatChannel.startsWith('dm:') ? get().dmPeerId : null });
    if (get().backendLive) void get().loadChatChannel(chatChannel);
  },
  openDm: (peerId) => {
    const ids = [get().profile.id, peerId].sort();
    const channel = `dm:${ids[0]}:${ids[1]}`;
    set({ panel: 'chat', chatChannel: channel, dmPeerId: peerId });
    if (get().backendLive) {
      void backend.chat(channel).then((messages) => {
        set({ chat: [...get().chat.filter((message) => message.channel !== channel), ...(messages as ChatMessage[])] });
      }).catch((error: unknown) => {
        set({ toast: error instanceof Error ? error.message : 'You can message people in your park, or friends. Add them by @username first.' });
      });
    }
  },
  selectActivity: (selectedActivityId) => set({ selectedActivityId, panel: selectedActivityId ? 'activity' : 'none' }),

  liveActivities: () => get().activities.filter((activity) => isActivityLive(activity)),

  approachActivity: (id) => {
    const activity = get().activities.find((item) => item.id === id);
    if (!activity) return;
    if (!isActivityLive(activity)) {
      set({ toast: 'That activity is not live on the park map right now.' });
      return;
    }
    const dist = Math.hypot(activity.x - get().player.x, activity.y - get().player.y);
    if (dist <= 16) {
      get().selectActivity(id);
      return;
    }
    set({ pendingArrival: { kind: 'activity', id }, target: { x: activity.x, y: activity.y }, walkMode: 'sim', panel: 'none' });
  },

  approachArcade: () => {
    const arcade = { x: WORLD_WIDTH / 2 + 70, y: WORLD_HEIGHT / 2 - 40 };
    const dist = Math.hypot(arcade.x - get().player.x, arcade.y - get().player.y);
    if (dist <= 16) {
      set({ panel: 'arcade', pendingArrival: null });
      return;
    }
    set({ pendingArrival: { kind: 'arcade' }, target: arcade, walkMode: 'sim', panel: 'none' });
  },

  setChessMatch: (match) => set({ chessMatch: match }),

  approachChess: () => {
    const chess = { x: WORLD_WIDTH / 2 - 90, y: WORLD_HEIGHT / 2 + 55 };
    const dist = Math.hypot(chess.x - get().player.x, chess.y - get().player.y);
    if (dist <= 16) {
      set({ panel: 'chess', pendingArrival: null });
      return;
    }
    set({ pendingArrival: { kind: 'chess' }, target: chess, walkMode: 'sim', panel: 'none' });
  },

  applyUser: (user: AuthUser) => {
    const profile: Profile = {
      ...get().profile,
      id: user.id,
      name: user.displayName,
      archetype: user.archetype as Profile['archetype'],
      bio: user.bio,
      avatarHue: user.avatarHue,
      avatarId: user.avatarId ?? DEFAULT_AVATAR,
      xp: user.xp,
      chips: user.chips ?? get().profile.chips ?? 500,
      interests: user.interests ?? [],
      favoriteParks: user.favoriteParks ?? [],
      badges: user.badges,
      guest: user.guest,
      privacyShield: user.privacyShield,
    };
    saveJson('profile', profile);
    if (user.guest) saveJson('guestIdentity', { name: profile.name, avatarId: profile.avatarId });
    const previousId = get().authUser?.id;
    set({ authUser: user, profile, authError: null });
    if (get().backendLive && previousId !== user.id) connectRealtime();
  },

  loadChatChannel: async (channel) => {
    if (!get().backendLive) return;
    try {
      const messages = (await backend.chat(channel)) as ChatMessage[];
      set((state) => ({
        chat: [...state.chat.filter((message) => message.channel !== channel), ...messages],
      }));
    } catch {
      // private channel or signed out
    }
  },

  refreshLiveData: async () => {
    if (!get().backendLive) return;
    const parkId = get().selectedParkId ?? undefined;
    const channels = new Set(['global', get().chatChannel]);
    if (parkId) channels.add(`park:${parkId}`);
    const [activities, ...histories] = await Promise.all([
      backend.activities(parkId) as Promise<Activity[]>,
      ...[...channels].map((channel) => backend.chat(channel).catch(() => []) as Promise<ChatMessage[]>),
    ]);
    const loaded = new Set(channels);
    set((state) => ({
      activities: parkId
        ? [...activities, ...state.activities.filter((item) => item.parkId !== parkId)]
        : activities,
      chat: [...state.chat.filter((message) => !loaded.has(message.channel)), ...histories.flat()],
    }));
  },

  refreshSocial: async () => {
    if (!get().backendLive || !get().authUser) return;
    try {
      const [rewards, friends, prefs] = await Promise.all([backend.rewards(), backend.friends(), backend.prefs()]);
      set({
        rewards: rewards.badges,
        friends: friends.friends,
        incomingFriends: friends.incoming,
        muteParkChat: prefs.muteParkChat,
        mutedParks: prefs.mutedParks,
      });
    } catch {
      // signed out or guest
    }
  },

  addFriend: async (username) => {
    try {
      const result = await backend.addFriend(username);
      set({ toast: result.status === 'requested' ? `Friend request sent to @${username.replace(/^@/, '')}` : 'You are now friends.' });
      await get().refreshSocial();
    } catch (error) {
      set({ toast: error instanceof Error ? error.message : 'Could not add friend.' });
    }
  },

  acceptFriend: async (id) => {
    await backend.acceptFriend(id);
    await get().refreshSocial();
  },

  removeFriend: async (id) => {
    await backend.removeFriend(id);
    await get().refreshSocial();
  },

  toggleParkChatMute: async (parkId) => {
    const mutedParks = parkId
      ? get().mutedParks.includes(parkId)
        ? get().mutedParks.filter((id) => id !== parkId)
        : [...get().mutedParks, parkId]
      : get().mutedParks;
    const muteParkChat = parkId ? get().muteParkChat : !get().muteParkChat;
    const prefs = await backend.savePrefs({ muteParkChat, mutedParks });
    set({
      muteParkChat: prefs.muteParkChat,
      mutedParks: prefs.mutedParks,
      toast: prefs.muteParkChat || (parkId && prefs.mutedParks.includes(parkId)) ? 'Park chat muted' : 'Park chat on',
    });
  },

  continueAsGuest: async (nickname) => {
    try {
      const chosenAvatar = get().profile.avatarId;
      const chosenName = guestNickname(nickname ?? get().profile.name);
      const result = await backend.guest(chosenName);
      get().applyUser(result.user);
      if (result.user.avatarId !== chosenAvatar || result.user.displayName !== chosenName) {
        const saved = await backend.updateProfile({ displayName: chosenName, avatarId: chosenAvatar });
        get().applyUser(saved.user);
      }
      void get().refreshNotifications();
      void get().refreshParties();
      set({ toast: `Continuing as ${chosenName}` });
      if (!get().enterFavoritePark()) void get().beginQuest();
      return true;
    } catch (error) {
      set({ authError: error instanceof Error ? error.message : 'Could not continue as a guest.' });
      return false;
    }
  },

  continueWithGoogle: async (credential) => {
    try {
      const providers = await backend.providers();
      if (!providers.google) {
        set({ authError: providers.message ?? 'Google sign-in is not configured yet.', panel: 'profile' });
        return false;
      }
      if (!credential) {
        window.location.href = '/api/auth/google';
        return false;
      }
      const result = await backend.google(credential);
      get().applyUser(result.user);
      set({ toast: `Welcome, ${result.user.displayName}` });
      if (!get().enterFavoritePark()) void get().beginQuest();
      return true;
    } catch (error) {
      set({ authError: error instanceof Error ? error.message : 'Google sign-in failed.' });
      return false;
    }
  },

  exploreState: async (code) => {
    if (!code) {
      set({
        activeState: null,
        locationLocked: false,
        query: '',
        cameraTarget: { lat: 39.8, lng: -98.5, zoom: 3.6, nonce: Date.now() },
        questLabel: 'United States parks',
      });
      return;
    }
    const state = stateByCode(code);
    if (!state) return;
    set({
      locationLocked: true,
      activeState: state.code,
      selectedCity: null,
      previewParkSlug: null,
      query: state.name,
      questLabel: state.name,
      cameraTarget: { lat: state.lat, lng: state.lng, zoom: state.zoom, nonce: Date.now() },
      stage: 'usa',
    });
    try {
      const parks = get().backendLive
        ? ((await backend.stateParks(state.code)) as unknown as NearbyPark[])
        : PARKS.filter((park) => park.state === state.code).map((park) => ({ ...park, meters: 0, distanceLabel: state.code }));
      for (const park of parks) registerPark(park);
      set({ nearbyParks: parks, parks: catalogParks() });
    } catch {
      const parks = PARKS.filter((park) => park.state === state.code).map((park) => ({
        ...park,
        meters: 0,
        distanceLabel: state.code,
      }));
      set({ nearbyParks: parks, toast: `Showing curated parks in ${state.name}.` });
    }
  },

  previewPark: (slug) => {
    const park = parkBySlug(slug) ?? get().parks.find((item) => item.slug === slug) ?? get().nearbyParks.find((item) => item.slug === slug);
    if (!park) {
      set({ toast: 'That park is not on the Parcum map yet.' });
      return;
    }
    get().adoptPark(park);
    if (get().previewParkSlug === park.slug) {
      get().enterPark(park.slug);
      return;
    }
    set({
      previewParkSlug: park.slug,
      selectedParkId: park.id,
      locationLocked: true,
      cameraTarget: { lat: park.lat, lng: park.lng, zoom: 15.5, nonce: Date.now() },
      questLabel: `${park.name} · ${park.city}, ${park.state}`,
    });
  },

  exploreCity: (city) => {
    const parks = parksInCity(get().nearbyParks.length ? get().nearbyParks : get().parks, city, get().activeState);
    const option = citiesForParks(parks, get().activeState)[0];
    if (!option) return;
    set({
      selectedCity: option.city,
      previewParkSlug: null,
      locationLocked: true,
      questLabel: `${option.city}, ${option.state}`,
      cameraTarget: { lat: option.lat, lng: option.lng, zoom: 12, nonce: Date.now() },
    });
  },

  refreshNotifications: async () => {
    if (!get().backendLive || !get().authUser) return;
    try {
      const result = await backend.notifications();
      set({ notifications: result.notifications, unreadNotifications: result.unread });
    } catch {
      // optional
    }
  },

  markNotificationsRead: async (id) => {
    if (!get().backendLive || !get().authUser) return;
    const result = await backend.readNotifications(id);
    set({ notifications: result.notifications, unreadNotifications: result.unread });
  },

  toggleFavoritePark: async (parkId) => {
    if (!get().authUser) {
      await get().continueAsGuest(get().profile.name);
    }
    const favorite = !get().profile.favoriteParks.includes(parkId);
    const favoriteParks = favorite ? [...get().profile.favoriteParks, parkId] : get().profile.favoriteParks.filter((id) => id !== parkId);
    const profile = { ...get().profile, favoriteParks };
    saveJson('profile', profile);
    set({ profile, toast: favorite ? 'Saved as a favorite park.' : 'Removed from favorite parks.' });
    if (get().backendLive) {
      try {
        const result = await backend.favoritePark(parkId, favorite);
        get().applyUser(result.user);
      } catch {
        // local favorite still kept
      }
    }
  },

  openNotification: (note) => {
    void get().markNotificationsRead(note.id);
    if (note.parkSlug) get().enterPark(note.parkSlug);
    if (note.activityId) get().selectActivity(note.activityId);
    set({ panel: note.activityId ? 'activity' : 'none' });
  },

  enterFavoritePark: () => {
    const park = primaryFavoritePark(get().profile.favoriteParks, get().parks);
    if (!park) return false;
    set({ toast: welcomeBackMessage(park.name) });
    get().enterPark(park.slug);
    return true;
  },

  refreshParties: async () => {
    if (!get().backendLive || !get().authUser) return;
    try {
      const result = await backend.parties();
      set({ parties: result.parties, partyInvites: result.invites });
    } catch {
      // signed out
    }
  },

  createParty: async (name) => {
    try {
      if (!get().authUser) await get().continueAsGuest(get().profile.name);
      const result = await backend.createParty(name);
      await get().refreshParties();
      await get().openParty(result.party.id);
    } catch (error) {
      set({ toast: error instanceof Error ? error.message : 'Could not create the party.' });
    }
  },

  openParty: async (partyId) => {
    try {
      const result = await backend.partyMessages(partyId);
      set({ activePartyId: partyId, partyMessages: result.messages, panel: 'chat' });
    } catch (error) {
      set({ toast: error instanceof Error ? error.message : 'Could not open the party.' });
    }
  },

  inviteToParty: async (partyId, username) => {
    try {
      await backend.inviteParty(partyId, username);
      set({ toast: `Invite sent to @${username.replace(/^@/, '')}` });
    } catch (error) {
      set({ toast: error instanceof Error ? error.message : 'Could not send the invite.' });
    }
  },

  respondPartyInvite: async (partyId, inviteId, accept) => {
    try {
      await backend.respondParty(partyId, inviteId, accept);
      await get().refreshParties();
      if (accept) await get().openParty(partyId);
    } catch (error) {
      set({ toast: error instanceof Error ? error.message : 'Could not answer the invite.' });
    }
  },

  sendPartyMessage: async (partyId, text, kind = 'text') => {
    if (!text.trim()) return;
    try {
      const result = await backend.sendPartyMessage(partyId, text, kind);
      const message = result.message as { id: string; partyId: string; authorId: string; authorName: string; text: string; kind: string; ts: number };
      set((state) => ({ partyMessages: state.partyMessages.some((item) => item.id === message.id) ? state.partyMessages : [...state.partyMessages, message] }));
    } catch (error) {
      set({ toast: error instanceof Error ? error.message : 'Could not send the party message.' });
    }
  },

  leaveParty: async (partyId) => {
    await backend.leaveParty(partyId);
    set({ activePartyId: null, partyMessages: [] });
    await get().refreshParties();
  },

  exploreQuery: async (raw) => {
    const query = (raw ?? get().query).trim();
    if (!query) return;
    const state = resolveStateQuery(query);
    if (state) {
      await get().exploreState(state.code);
      return;
    }
    const cityPark = get().parks.find((park) => park.city.toLowerCase() === query.toLowerCase());
    if (cityPark) {
      set({
        locationLocked: true,
        activeState: cityPark.state,
        questLabel: `${cityPark.city}, ${cityPark.state}`,
        cameraTarget: { lat: cityPark.lat, lng: cityPark.lng, zoom: 11, nonce: Date.now() },
      });
      await get().searchParksInArea(cityPark.lat, cityPark.lng);
      return;
    }
    set({ locationLocked: true });
    await get().searchRemoteParks();
    const found = get().parks.find((park) => park.name.toLowerCase().includes(query.toLowerCase()) || park.city.toLowerCase().includes(query.toLowerCase()));
    if (found) {
      set({
        activeState: found.state,
        questLabel: `${found.city}, ${found.state}`,
        cameraTarget: { lat: found.lat, lng: found.lng, zoom: 11, nonce: Date.now() },
      });
      await get().searchParksInArea(found.lat, found.lng);
    }
  },

  beginQuest: async () => {
    const gps = await new Promise<LocatedPlace | null>((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      const timer = window.setTimeout(() => resolve(null), 2000);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          window.clearTimeout(timer);
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            city: 'Nearby',
            state: 'US',
            source: 'gps',
          });
        },
        () => {
          window.clearTimeout(timer);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 2000, maximumAge: 60_000 },
      );
    });
    let ip: LocatedPlace | null = null;
    if (!gps && get().backendLive) {
      try {
        ip = await backend.locate();
      } catch {
        ip = null;
      }
    }
    if (shouldIgnoreLaunchLocation(get().locationLocked)) return;
    const place = chooseLaunchLocation(gps, ip);
    if (gps && get().backendLive) {
      try {
        const located = await backend.reverse(gps.lat, gps.lng);
        place.city = located.city;
        place.state = located.state;
      } catch {
        // keep GPS coordinates with a generic label
      }
    }
    if (shouldIgnoreLaunchLocation(get().locationLocked)) return;
    set({
      userLocation: place,
      questLabel: questBanner(place),
      cameraTarget: { lat: place.lat, lng: place.lng, zoom: 11.2, nonce: Date.now() },
      stage: 'usa',
      panel: 'none',
    });
    await get().searchParksInArea(place.lat, place.lng, true);
  },

  searchParksInArea: async (lat, lng, fromLaunch = false) => {
    if (!get().backendLive) return;
    try {
      const parks = (await backend.nearby(lat, lng)) as unknown as NearbyPark[];
      if (fromLaunch && shouldIgnoreLaunchLocation(get().locationLocked)) return;
      for (const park of parks) registerPark(park);
      set({
        nearbyParks: parks,
        parks: catalogParks(),
        questLabel: get().questLabel,
      });
    } catch {
      set({ toast: 'Nearby parks are temporarily unavailable. Curated parks are still on the map.' });
    }
  },

  loadParkGeometry: async (slug) => {
    const park = parkBySlug(slug) ?? get().parks.find((item) => item.slug === slug);
    try {
      const geometry = (await backend.geometry(slug, park?.bounds)) as unknown as ParkGeometry;
      const rich = park ? withParkLandmarks(park, geometry) : geometry;
      set((state) => ({ parkGeometry: { ...state.parkGeometry, [park?.id ?? slug]: rich } }));
    } catch {
      // fallback drawing still works from park bounds
    }
  },

  recenterOnMe: () => set({ recenterNonce: get().recenterNonce + 1 }),

  checkUsername: async (username) => {
    if (username.trim().length < 3) {
      set({ usernameSuggestions: [] });
      return;
    }
    try {
      const result = await backend.checkUsername(username);
      set({ usernameSuggestions: result.available ? [] : result.suggestions });
    } catch {
      set({ usernameSuggestions: [] });
    }
  },

  signUp: async (input) => {
    try {
      const result = await backend.signup({
        username: input.username,
        email: input.email,
        password: input.password,
        displayName: input.displayName || input.username,
        archetype: input.archetype || 'Explorer',
      });
      get().applyUser(result.user);
      set({ toast: `Welcome, ${result.user.displayName}`, usernameSuggestions: [], panel: 'none' });
      if (!get().enterFavoritePark()) void get().beginQuest();
      return true;
    } catch (error) {
      const suggestions = error instanceof Error ? (error as Error & { suggestions?: string[] }).suggestions ?? [] : [];
      set({
        authError: error instanceof Error ? error.message : 'Could not create account.',
        usernameSuggestions: suggestions,
      });
      return false;
    }
  },

  signIn: async (login, password) => {
    try {
      const result = await backend.signin({ login, password });
      get().applyUser(result.user);
      set({ toast: `Signed in as ${result.user.displayName}` });
      if (!get().enterFavoritePark()) void get().beginQuest();
      return true;
    } catch (error) {
      set({ authError: error instanceof Error ? error.message : 'Could not sign in.' });
      return false;
    }
  },

  signOut: async () => {
    await backend.signout();
    set({ authUser: null, toast: 'Signed out' });
    if (get().backendLive) connectRealtime();
  },

  upgradeGuest: async (input) => {
    try {
      const result = await backend.upgrade(input);
      get().applyUser(result.user);
      set({ toast: 'Account saved. Your XP and badges stayed with you.' });
      return true;
    } catch (error) {
      set({ authError: error instanceof Error ? error.message : 'Could not save account.' });
      return false;
    }
  },

  updateProfile: (patch) => {
    const profile = { ...get().profile, ...patch, guest: get().authUser?.guest ?? false };
    saveJson('profile', profile);
    if (profile.guest || get().authUser?.guest || !get().authUser) {
      saveJson('guestIdentity', { name: profile.name, avatarId: profile.avatarId });
    }
    set({ profile });
    if (get().backendLive && get().authUser) {
      void backend.updateProfile({
        displayName: profile.name,
        bio: profile.bio,
        archetype: profile.archetype,
        avatarHue: profile.avatarHue,
        avatarId: profile.avatarId,
        privacyShield: profile.privacyShield,
        interests: profile.interests,
        favoriteParks: profile.favoriteParks,
        username: get().authUser?.username ?? undefined,
        notifyInterests: get().authUser?.notifyInterests,
        notifyFavorites: get().authUser?.notifyFavorites,
        notifyInterestScope: get().authUser?.notifyInterestScope,
      }).then((result) => get().applyUser(result.user)).catch(() => undefined);
    }
  },

  guestCheckIn: (name, activityId) => {
    const displayName = name.trim() || 'Guest Explorer';
    const profile = { ...get().profile, name: displayName, guest: true };
    saveJson('profile', profile);
    set({ profile });
    if (get().backendLive) {
      void backend.guest(displayName).then((result) => {
        get().applyUser(result.user);
        void get().joinActivity(activityId);
      }).catch((error: unknown) => {
        set({ toast: error instanceof Error ? error.message : 'Guest check-in failed.' });
      });
      return;
    }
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
    const join = canJoinActivity(activity, get().authUser?.id ?? get().profile.id);
    if (!join.ok) {
      set({ toast: join.reason ?? 'You cannot join this activity.' });
      return false;
    }
    if (get().backendLive) {
      try {
        if (!get().authUser) {
          const guest = await backend.guest(get().profile.name);
          get().applyUser(guest.user);
        }
        const park = parkById(activity.parkId);
        let receipt: unknown;
        let nullifier: string | undefined;
        if (park && get().profile.privacyShield) {
          const gps = worldToGps(get().player.x, get().player.y, park);
          const sponsored = await proveParkPresence(
            { parkId: park.id, lat: gps.lat, lng: gps.lng, bounds: park.bounds, epoch: 1 },
            true,
          );
          receipt = sponsored.receipt;
          nullifier = sponsored.proof.disclosed.nullifier;
          set({ lastProof: sponsored.proof });
        }
        const result = await backend.checkin(activityId, { inviteCode, receipt, nullifier });
        get().applyUser(result.user);
        const updated = result.activity as Activity;
        const unlocked = (result as { unlocked?: string[] }).unlocked ?? [];
        set({
          activities: get().activities.map((item) => (item.id === updated.id ? updated : item)),
          toast: unlocked.length ? `Checked in · unlocked ${unlocked.join(', ')}` : 'Checked in · +55 XP',
          celebrate: unlocked.length ? `Badge unlocked: ${unlocked.join(', ')}` : 'Checked in · +55 XP',
          panel: get().authUser?.guest ? 'profile' : 'none',
        });
        void get().refreshSocial();
        return true;
      } catch (error) {
        set({ toast: error instanceof Error ? error.message : 'Check-in failed.' });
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
    if (get().backendLive) {
      if (!get().authUser || get().authUser?.guest) {
        set({ toast: 'Sign in to host an activity.', panel: 'profile' });
        return;
      }
      void backend.createActivity(input).then((result) => {
        const activity = result.activity as Activity;
        if (result.user) get().applyUser(result.user);
        set({
          activities: [activity, ...get().activities.filter((item) => item.id !== activity.id)],
          panel: 'none',
          toast: activity.visibility === 'private' && activity.inviteCode
            ? `Private activity saved. Invite code ${activity.inviteCode}`
            : 'Activity saved and live in this park.',
          celebrate: result.unlocked?.length ? `Badge unlocked: ${result.unlocked.join(', ')}` : 'Host reward unlocked',
        });
        void get().refreshSocial();
      }).catch((error: unknown) => {
        set({ toast: error instanceof Error ? error.message : 'Could not host activity.' });
      });
      return;
    }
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
    if (get().backendLive) {
      if (!get().authUser) {
        void get().continueAsGuest(get().profile.name).then((ok) => {
          if (ok) get().sendChat(trimmed, kind, meta);
        });
        return;
      }
      void backend.sendChat({ text: trimmed, channel: get().chatChannel, kind, meta }).then((result) => {
        const saved = result.message as ChatMessage;
        set({ chat: appendChat(get().chat, saved) });
      }).catch((error: unknown) => {
        set({ toast: error instanceof Error ? error.message : 'Message failed.' });
      });
      return;
    }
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
        set({ player, heading: (Math.atan2(dx, -dy) * 180) / Math.PI });
      }
      const pending = get().pendingArrival;
      if (pending) {
        const goal = pending.kind === 'arcade'
          ? { x: WORLD_WIDTH / 2 + 70, y: WORLD_HEIGHT / 2 - 40 }
          : pending.kind === 'chess'
            ? { x: WORLD_WIDTH / 2 - 90, y: WORLD_HEIGHT / 2 + 55 }
            : get().activities.find((activity) => activity.id === pending.id);
        if (goal && Math.hypot(goal.x - get().player.x, goal.y - get().player.y) <= 16) {
          if (pending.kind === 'arcade') set({ pendingArrival: null, target: null, panel: 'arcade' });
          else if (pending.kind === 'chess') set({ pendingArrival: null, target: null, panel: 'chess' });
          else if (pending.id) {
            set({ pendingArrival: null, target: null });
            get().selectActivity(pending.id);
          }
        }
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
      const previous = get().player;
      const heading = Math.hypot(mapped.x - previous.x, mapped.y - previous.y) > 1
        ? (Math.atan2(mapped.x - previous.x, previous.y - mapped.y) * 180) / Math.PI
        : get().heading;
      set({
        walkMode: 'gps',
        player: { x: mapped.x, y: mapped.y },
        heading,
        gpsStatus: mapped.inside ? 'Live GPS Active' : 'GPS outside park bounds — avatar clamped',
      });
      const profile = get().profile;
      sendRealtime(socket, {
        type: 'here',
        parkId: park.id,
        lat,
        lng,
        name: profile.name,
        hue: profile.avatarHue,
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
      () => set({ gpsStatus: 'GPS permission denied — simulator remains available', toast: 'Location permission is off. Use Walk preview, or allow GPS to walk live.' }),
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
  setCelebrate: (celebrate) => set({ celebrate }),
}));

export function filteredParks(): Park[] {
  const { parks, query, category, liveOnly, activities, selectedCity } = useParcumStore.getState();
  const matched = filterCatalog(parks, query, category, liveOnly, activities);
  if (!selectedCity) return matched;
  return matched.filter((park) => `${park.city}, ${park.state}` === selectedCity);
}
