import { PARKS } from '../../shared/parks.ts';
import type { Activity, ActivityCategory, Archetype, ChatMessage, Explorer } from '../../shared/types.ts';

const CATEGORIES: ActivityCategory[] = [
  'Yoga',
  'Live Music',
  'Art',
  'Fitness',
  'Games',
  'Nature',
  'Social',
  'Wellness',
];

const TITLES: Record<ActivityCategory, string[]> = {
  Yoga: ['Sunrise Vinyasa', 'Lawn Flow Circle', 'Moon Salutation'],
  'Live Music': ['Oak Grove Session', 'Brass on the Lawn', 'Lantern Folk Set'],
  Art: ['Plein Air Sketch', 'Chalk Mandala Lab', 'Park Portrait Hour'],
  Fitness: ['Dawn Loop Intervals', 'Hill Repeats', 'Partner Mobility'],
  Games: ['Meadow Chess Open', 'Frisbee Quest', 'Lantern Scavenger'],
  Nature: ['Canopy Bird Walk', 'Pond Ecology Hour', 'Night Sky Sit'],
  Social: ['Picnic Commons', 'Newcomer Circle', 'Story Bench'],
  Wellness: ['Breathwork Grove', 'Tea Pavilion Sit', 'Sound Bath Lawn'],
};

const HOSTS = ['Mira Chen', 'Jonah Hale', 'Asha Raman', 'Leo Park', 'Nia Brooks', 'Owen Diaz'];
const ARCHETYPES: Archetype[] = ['Bard', 'Druid', 'Artisan', 'Ranger', 'Explorer'];
const NAMES = [
  'Willow', 'Reed', 'Sable', 'Juniper', 'Cedar', 'Lumen', 'Marlow', 'Pax', 'Ivy', 'Sol',
  'Fern', 'Atlas', 'Nova', 'Briar', 'Kite', 'Harbor',
];

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededActivities(now = Date.now()): Activity[] {
  const activities: Activity[] = [];
  for (const park of PARKS) {
    const count = 3 + (hash(park.id) % 2);
    for (let i = 0; i < count; i += 1) {
      const category = CATEGORIES[(hash(`${park.id}:${i}`) + i) % CATEGORIES.length];
      const titles = TITLES[category];
      const title = titles[hash(`${park.slug}:${i}:t`) % titles.length];
      const start = now + ((i - 1) * 45 + (hash(park.id) % 20)) * 60_000;
      const privateEvent = i === count - 1 && hash(park.id) % 3 === 0;
      activities.push({
        id: `${park.id}-act-${i}`,
        parkId: park.id,
        title,
        category,
        description: `${title} hosted on the ${park.name} lawns. Bring water, a blanket, and a curious spirit.`,
        hostName: HOSTS[hash(`${park.id}:h:${i}`) % HOSTS.length],
        hostId: `host-${park.id}-${i}`,
        startsAt: start,
        endsAt: start + 75 * 60_000,
        capacity: 12 + (hash(`${park.id}:c:${i}`) % 20),
        participants: NAMES.slice(0, 2 + (hash(`${park.id}:p:${i}`) % 5)).map((n, idx) => `${n}-${idx}`),
        visibility: privateEvent ? 'private' : 'public',
        inviteCode: privateEvent ? `PARC-${park.state}-${1000 + (hash(park.id) % 8000)}` : undefined,
        zkGate: privateEvent,
        x: 220 + ((hash(`${park.id}:x:${i}`) % 1100)),
        y: 180 + ((hash(`${park.id}:y:${i}`) % 820)),
      });
    }
  }
  return activities;
}

export function seededExplorers(): Explorer[] {
  const explorers: Explorer[] = [];
  for (const park of PARKS) {
    const n = 4 + (hash(park.id) % 3);
    for (let i = 0; i < n; i += 1) {
      explorers.push({
        id: `npc-${park.id}-${i}`,
        name: `${NAMES[(hash(park.id) + i) % NAMES.length]} ${ARCHETYPES[i % ARCHETYPES.length]}`,
        archetype: ARCHETYPES[(hash(park.slug) + i) % ARCHETYPES.length],
        bio: `Wandering ${park.city} with a ${ARCHETYPES[i % ARCHETYPES.length].toLowerCase()} stride.`,
        avatarHue: (hash(`${park.id}:${i}`) % 360),
        xp: 120 + (hash(`${park.id}:xp:${i}`) % 1800),
        badges: i % 2 === 0 ? ['park-pioneer'] : ['park-pioneer', 'community-bard'],
        parkId: park.id,
        x: 180 + (hash(`${park.id}:ex:${i}`) % 1200),
        y: 160 + (hash(`${park.id}:ey:${i}`) % 860),
        privacyShield: i % 3 === 0,
        guest: i % 4 === 0,
      });
    }
  }
  return explorers;
}

export function seededChat(now = Date.now()): ChatMessage[] {
  return [
    {
      id: 'g1',
      channel: 'global',
      authorId: 'npc-central-park-0',
      authorName: 'Willow Bard',
      text: 'Golden hour sessions lighting up from Brooklyn to the Bay.',
      kind: 'text',
      ts: now - 1000 * 60 * 12,
    },
    {
      id: 'g2',
      channel: 'global',
      authorId: 'system',
      authorName: 'Parcum',
      text: 'Juniper Ranger earned Park Pioneer.',
      kind: 'badge',
      ts: now - 1000 * 60 * 8,
      meta: { badgeId: 'park-pioneer' },
    },
    {
      id: 'g3',
      channel: 'global',
      authorId: 'npc-zilker-park-1',
      authorName: 'Sable Druid',
      text: 'Kudos to the Zilker dawn movers — that loop was luminous.',
      kind: 'kudos',
      ts: now - 1000 * 60 * 3,
    },
  ];
}
