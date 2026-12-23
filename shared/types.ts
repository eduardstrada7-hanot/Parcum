export const ACTIVITY_CATEGORIES = [
  'Yoga',
  'Live Music',
  'Art',
  'Fitness',
  'Games',
  'Nature',
  'Social',
  'Wellness',
  'Volunteering',
] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const ARCHETYPES = ['Bard', 'Druid', 'Artisan', 'Ranger', 'Explorer'] as const;
export type Archetype = (typeof ARCHETYPES)[number];

export type ActivityVisibility = 'public' | 'private';

export interface GeoBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export type ParkLayout =
  | 'plaza-square'
  | 'meadow'
  | 'lakefront'
  | 'linear'
  | 'forest'
  | 'waterfront'
  | 'garden';

export type ParkSource = 'curated' | 'osm';

export interface Park {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  bounds: GeoBounds;
  blurb: string;
  acreage: number;
  biome: 'meadow' | 'coastal' | 'urban' | 'bayou' | 'mountain' | 'forest' | 'garden';
  layout: ParkLayout;
  seed: number;
  landmarks: string[];
  source: ParkSource;
}

export interface Activity {
  id: string;
  parkId: string;
  title: string;
  category: ActivityCategory;
  description: string;
  hostName: string;
  hostId: string;
  startsAt: number;
  endsAt: number;
  capacity: number;
  participants: string[];
  visibility: ActivityVisibility;
  inviteCode?: string;
  zkGate: boolean;
  x: number;
  y: number;
}

export interface Explorer {
  id: string;
  name: string;
  archetype: Archetype;
  bio: string;
  avatarHue: number;
  xp: number;
  badges: string[];
  parkId: string | null;
  x: number;
  y: number;
  privacyShield: boolean;
  guest: boolean;
}

export type ChatKind = 'text' | 'kudos' | 'badge' | 'invite' | 'system' | 'announcement';

export interface ChatMessage {
  id: string;
  channel: string;
  authorId: string;
  authorName: string;
  text: string;
  kind: ChatKind;
  ts: number;
  meta?: Record<string, string>;
}

export interface Profile {
  id: string;
  name: string;
  archetype: Archetype;
  bio: string;
  avatarHue: number;
  avatarId: string;
  xp: number;
  chips: number;
  interests: string[];
  favoriteParks: string[];
  badges: string[];
  history: { activityId: string; parkId: string; title: string; at: number }[];
  guest: boolean;
  privacyShield: boolean;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  goal?: number;
  track?:
    | 'hosted'
    | 'privateHosted'
    | 'hostedCheckins'
    | 'checkins'
    | 'parks'
    | 'socialCheckins'
    | 'zkCheckins'
    | 'kudos'
    | 'volunteerSessions'
    | 'volunteerPoints'
    | 'arcadeWins'
    | 'arcadePlays'
    | 'chessWins';
  rarity?: 'common' | 'rare' | 'epic' | 'legendary';
  xp?: number;
}
