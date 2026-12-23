import { PARKS } from '../shared/parks';
import { query } from './db';

export async function refreshSeededActivityWindows(now = Date.now()): Promise<void> {
  const rows = await query<{ id: string; park_id: string }>('SELECT id, park_id FROM activities WHERE host_id LIKE $1', ['host-%']);
  for (const row of rows) {
    const index = Number(String(row.id).split('-act-')[1] ?? 0);
    const start = now - 20 * 60_000 + index * 35 * 60_000;
    await query('UPDATE activities SET starts_at = $1, ends_at = $2 WHERE id = $3', [start, start + 90 * 60_000, row.id]);
  }
}

const CATEGORIES = ['Yoga', 'Live Music', 'Art', 'Fitness', 'Games', 'Nature', 'Social', 'Wellness', 'Volunteering'] as const;
const TITLES: Record<(typeof CATEGORIES)[number], string[]> = {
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

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function seedIfEmpty(): Promise<void> {
  const existing = await query<{ count: number }>('SELECT COUNT(*) as count FROM activities');
  if (Number(existing[0]?.count ?? 0) > 0) return;
  const now = Date.now();
  for (const park of PARKS) {
    const count = 3 + (hash(park.id) % 2);
    for (let i = 0; i < count; i += 1) {
      const category = CATEGORIES[(hash(`${park.id}:${i}`) + i) % CATEGORIES.length];
      const title = TITLES[category][hash(`${park.slug}:${i}:t`) % TITLES[category].length];
      const start = now - 20 * 60_000 + i * 35 * 60_000;
      const privateEvent = i === count - 1 && hash(park.id) % 3 === 0;
      await query(
        `INSERT INTO activities (
          id, park_id, park_slug, host_id, host_name, title, category, description,
          starts_at, ends_at, capacity, visibility, invite_code, zk_gate, x, y, cancelled, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,0,$17)`,
        [
          `${park.id}-act-${i}`,
          park.id,
          park.slug,
          `host-${park.id}-${i}`,
          HOSTS[hash(`${park.id}:h:${i}`) % HOSTS.length],
          title,
          category,
          `${title} hosted on the ${park.name} lawns. Bring water, a blanket, and a curious spirit.`,
          start,
          start + 75 * 60_000,
          12 + (hash(`${park.id}:c:${i}`) % 20),
          privateEvent ? 'private' : 'public',
          privateEvent ? `PARC-${park.state}-${1000 + (hash(park.id) % 8000)}` : null,
          privateEvent ? 1 : 0,
          220 + (hash(`${park.id}:x:${i}`) % 1100),
          180 + (hash(`${park.id}:y:${i}`) % 820),
          now,
        ],
      );
    }
  }
  await query(
    `INSERT INTO messages (id, channel, author_id, author_name, text, kind, meta, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    ['boot', 'global', 'system', 'Parcum', 'Welcome to the live park commons.', 'system', null, now],
  );
}
