import { catalogParks } from '../../shared/parks.ts';
import { hashString } from '../../shared/hash.ts';
import type { Activity, ActivityCategory, Archetype, ChatMessage, Explorer, Park } from '../../shared/types.ts';

const CATEGORIES: ActivityCategory[] = [
  'Yoga',
  'Live Music',
  'Art',
  'Fitness',
  'Games',
  'Nature',
  'Social',
  'Wellness',
  'Volunteering',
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
  Volunteering: ['Park Cleanup Crew', 'Garden Care Circle', 'Trail Repair Hour'],
};

const HOSTS = ['Mira Chen', 'Jonah Hale', 'Asha Raman', 'Leo Park', 'Nia Brooks', 'Owen Diaz'];
const ARCHETYPES: Archetype[] = ['Bard', 'Druid', 'Artisan', 'Ranger', 'Explorer'];
const NAMES = [
  'Willow', 'Reed', 'Sable', 'Juniper', 'Cedar', 'Lumen', 'Marlow', 'Pax', 'Ivy', 'Sol',
  'Fern', 'Atlas', 'Nova', 'Briar', 'Kite', 'Harbor',
];

export function seededActivities(parks: Park[] = catalogParks(), now = Date.now()): Activity[] {
  const activities: Activity[] = [];
  for (const park of parks) {
    const count = 3 + (hashString(park.id) % 2);
    for (let i = 0; i < count; i += 1) {
      const category = CATEGORIES[(hashString(`${park.id}:${i}`) + i) % CATEGORIES.length];
      const titles = TITLES[category];
      const title = titles[hashString(`${park.slug}:${i}:t`) % titles.length];
      const start = now - 20 * 60_000 + i * 35 * 60_000;
      const privateEvent = i === count - 1 && hashString(park.id) % 3 === 0;
      activities.push({
        id: `${park.id}-act-${i}`,
        parkId: park.id,
        title,
        category,
        description: `${title} hosted on the ${park.name} lawns. Bring water, a blanket, and a curious spirit.`,
        hostName: HOSTS[hashString(`${park.id}:h:${i}`) % HOSTS.length],
        hostId: `host-${park.id}-${i}`,
        startsAt: start,
        endsAt: start + 75 * 60_000,
        capacity: 12 + (hashString(`${park.id}:c:${i}`) % 20),
        participants: NAMES.slice(0, 2 + (hashString(`${park.id}:p:${i}`) % 5)).map((n, idx) => `${n}-${idx}`),
        visibility: privateEvent ? 'private' : 'public',
        inviteCode: privateEvent ? `PARC-${park.state}-${1000 + (hashString(park.id) % 8000)}` : undefined,
        zkGate: privateEvent,
        x: 220 + (hashString(`${park.id}:x:${i}`) % 1100),
        y: 180 + (hashString(`${park.id}:y:${i}`) % 820),
      });
    }
  }
  return activities;
}

export function seededExplorers(parks: Park[] = catalogParks()): Explorer[] {
  const explorers: Explorer[] = [];
  for (const park of parks) {
    const n = 4 + (hashString(park.id) % 3);
    for (let i = 0; i < n; i += 1) {
      explorers.push({
        id: `npc-${park.id}-${i}`,
        name: `${NAMES[(hashString(park.id) + i) % NAMES.length]} ${ARCHETYPES[i % ARCHETYPES.length]}`,
        archetype: ARCHETYPES[(hashString(park.slug) + i) % ARCHETYPES.length],
        bio: `Wandering ${park.city} with a ${ARCHETYPES[i % ARCHETYPES.length].toLowerCase()} stride.`,
        avatarHue: hashString(`${park.id}:${i}`) % 360,
        xp: 120 + (hashString(`${park.id}:xp:${i}`) % 1800),
        badges: i % 2 === 0 ? ['park-pioneer'] : ['park-pioneer', 'community-bard'],
        parkId: park.id,
        x: 180 + (hashString(`${park.id}:ex:${i}`) % 1200),
        y: 160 + (hashString(`${park.id}:ey:${i}`) % 860),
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
