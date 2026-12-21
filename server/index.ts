import express from 'express';
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { dedupeDiscoveredParks, parkFromNominatim, nominatimSearchUrl, type NominatimResult } from '../shared/discover';
import { catalogParks, PARKS, registerPark } from '../shared/parks';
import type { FinalizedTransaction } from '../shared/midnightTx';
import type { ChatMessage, Explorer, Park } from '../shared/types';
import {
  assertSameOrigin,
  awardBadge,
  clearSessionCookie,
  createSession,
  hashPassword,
  newId,
  readCookie,
  setSessionCookie,
  userFromRequest,
  verifyPassword,
  type SessionUser,
} from './auth';
import { databaseKind, query, startDatabase } from './db';
import { seedIfEmpty } from './seed';
import { canReceiveChat } from './realtime';
import { evaluateRewards, rewardShowcase } from './rewards';
import { sponsorFinalizedTransaction } from './sponsor';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const app = express();
app.use(express.json({ limit: '200kb' }));

const writeBuckets = new Map<string, { count: number; resetAt: number }>();

function clientKey(req: express.Request): string {
  return String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'local').split(',')[0].trim();
}

function allowBurst(req: express.Request, bucket: string, limit: number, windowMs: number): boolean {
  const key = `${bucket}:${clientKey(req)}`;
  const now = Date.now();
  const current = writeBuckets.get(key);
  if (!current || current.resetAt <= now) {
    writeBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

const explorers: Explorer[] = PARKS.flatMap((park, parkIndex) =>
  Array.from({ length: 3 }, (_, i) => ({
    id: `live-${park.id}-${i}`,
    name: `${['Willow', 'Reed', 'Sable'][i]} ${park.city}`,
    archetype: (['Bard', 'Druid', 'Ranger'] as const)[i],
    bio: `Live park-goer in ${park.name}`,
    avatarHue: (parkIndex * 40 + i * 30) % 360,
    xp: 200 + i * 80,
    badges: ['park-pioneer'],
    parkId: park.id,
    x: 240 + i * 180,
    y: 260 + i * 90,
    privacyShield: i === 0,
    guest: false,
  })),
);

function publicUser(user: SessionUser) {
  return user;
}

function requireWrite(req: express.Request, res: express.Response): boolean {
  if (!assertSameOrigin(req)) {
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return false;
  }
  return true;
}

async function requireUser(req: express.Request, res: express.Response): Promise<SessionUser | null> {
  const user = await userFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Sign in to continue.' });
    return null;
  }
  return user;
}

app.get('/api/health', async (_req, res) => {
  const users = await query<{ count: number }>('SELECT COUNT(*) as count FROM users');
  res.json({ ok: true, parks: catalogParks().length, users: Number(users[0]?.count ?? 0), database: databaseKind() });
});

app.post('/api/midnight/sponsor', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!allowBurst(req, 'sponsor', 30, 60_000)) {
    res.status(429).json({ accepted: false, reason: 'Please wait a moment and try again.' });
    return;
  }
  const user = await userFromRequest(req);
  if (!user) {
    res.status(401).json({ accepted: false, reason: 'Sign in to confirm a park visit.' });
    return;
  }
  const tx = req.body as FinalizedTransaction;
  if (!tx?.binding || !tx.signature || !tx.disclosed) {
    res.status(400).json({ accepted: false, reason: 'invalid transaction' });
    return;
  }
  const receipt = await sponsorFinalizedTransaction(tx);
  res.status(receipt.accepted ? 200 : 400).json(receipt);
});

app.get('/api/parks', (_req, res) => {
  res.json(catalogParks());
});

const searchCache = new Map<string, { at: number; parks: Park[] }>();
let lastNominatimAt = 0;

app.get('/api/parks/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 3) {
    res.json([]);
    return;
  }
  const key = q.toLowerCase();
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.at < 1000 * 60 * 60 * 12) {
    res.json(cached.parks);
    return;
  }
  try {
    const wait = 1100 - (Date.now() - lastNominatimAt);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastNominatimAt = Date.now();
    const response = await fetch(nominatimSearchUrl(q), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ParcumParkDiscovery/1.0 (https://github.com/eduardstrada7-hanot/Parcum)',
      },
    });
    if (!response.ok) {
      res.status(502).json({ error: 'nominatim unavailable' });
      return;
    }
    const results = (await response.json()) as NominatimResult[];
    const parks = dedupeDiscoveredParks(
      results.map(parkFromNominatim).filter((park): park is Park => Boolean(park)),
      PARKS,
    );
    for (const park of parks) registerPark(park);
    searchCache.set(key, { at: Date.now(), parks });
    res.json(parks);
  } catch {
    res.status(502).json({ error: 'search failed' });
  }
});

app.get('/api/auth/me', async (req, res) => {
  const user = await userFromRequest(req);
  res.json({ user: user ? publicUser(user) : null });
});

app.post('/api/auth/signup', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!allowBurst(req, 'signup', 8, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before creating another account.' });
    return;
  }
  const displayName = String(req.body?.displayName ?? '').trim();
  const username = String(req.body?.username ?? '').trim().toLowerCase();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const archetype = String(req.body?.archetype ?? 'Explorer');
  if (displayName.length < 2 || username.length < 3 || password.length < 8 || !email.includes('@')) {
    res.status(400).json({ error: 'Use a display name, username, email, and a password of at least 8 characters.' });
    return;
  }
  const taken = await query('SELECT id FROM users WHERE username = $1 OR email = $2', [username, email]);
  if (taken.length) {
    res.status(409).json({ error: 'That username or email is already taken.' });
    return;
  }
  const { hash, salt } = hashPassword(password);
  const id = newId('user');
  await query(
    `INSERT INTO users (id, username, email, display_name, password_hash, password_salt, archetype, bio, avatar_hue, xp, is_guest, privacy_shield, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,40,0,1,$10)`,
    [id, username, email, displayName, hash, salt, archetype, 'Walking parks, collecting dawn light.', 142, Date.now()],
  );
  const token = await createSession(id);
  setSessionCookie(res, token);
  const user = await userFromRequest({ headers: { cookie: `parcum_session=${token}` } } as express.Request);
  res.json({ user });
});

app.post('/api/auth/signin', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const login = String(req.body?.login ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const rows = await query<{ id: string; password_hash: string; password_salt: string }>(
    'SELECT id, password_hash, password_salt FROM users WHERE username = $1 OR email = $1',
    [login],
  );
  const row = rows[0];
  if (!row?.password_hash || !verifyPassword(password, row.password_salt, row.password_hash)) {
    res.status(401).json({ error: 'Username or password is incorrect.' });
    return;
  }
  const token = await createSession(row.id);
  setSessionCookie(res, token);
  const user = await userFromRequest({ headers: { cookie: `parcum_session=${token}` } } as express.Request);
  res.json({ user });
});

app.post('/api/auth/guest', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!allowBurst(req, 'guest', 12, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before starting another guest visit.' });
    return;
  }
  const displayName = String(req.body?.displayName ?? 'Guest Explorer').trim() || 'Guest Explorer';
  const existing = await userFromRequest(req);
  if (existing) {
    res.json({ user: existing });
    return;
  }
  const id = newId('guest');
  await query(
    `INSERT INTO users (id, username, email, display_name, password_hash, password_salt, archetype, bio, avatar_hue, xp, is_guest, privacy_shield, created_at)
     VALUES ($1,NULL,NULL,$2,NULL,NULL,'Explorer','Guest explorer.',142,0,1,1,$3)`,
    [id, displayName, Date.now()],
  );
  const token = await createSession(id);
  setSessionCookie(res, token);
  const user = await userFromRequest({ headers: { cookie: `parcum_session=${token}` } } as express.Request);
  res.json({ user });
});

app.post('/api/auth/upgrade', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const guest = await requireUser(req, res);
  if (!guest) return;
  if (!guest.guest) {
    res.json({ user: guest });
    return;
  }
  const displayName = String(req.body?.displayName ?? guest.displayName).trim();
  const username = String(req.body?.username ?? '').trim().toLowerCase();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const archetype = String(req.body?.archetype ?? guest.archetype);
  if (username.length < 3 || password.length < 8 || !email.includes('@')) {
    res.status(400).json({ error: 'Use a username, email, and a password of at least 8 characters.' });
    return;
  }
  const taken = await query('SELECT id FROM users WHERE (username = $1 OR email = $2) AND id <> $3', [username, email, guest.id]);
  if (taken.length) {
    res.status(409).json({ error: 'That username or email is already taken.' });
    return;
  }
  const { hash, salt } = hashPassword(password);
  await query(
    `UPDATE users SET username = $1, email = $2, display_name = $3, password_hash = $4, password_salt = $5, archetype = $6, is_guest = 0 WHERE id = $7`,
    [username, email, displayName, hash, salt, archetype, guest.id],
  );
  const user = await userFromRequest(req);
  res.json({ user });
});

app.post('/api/auth/signout', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const token = readCookie(req);
  if (token) await query('DELETE FROM sessions WHERE token = $1', [token]);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.patch('/api/profile', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const displayName = String(req.body?.displayName ?? user.displayName).trim() || user.displayName;
  const bio = String(req.body?.bio ?? user.bio);
  const archetype = String(req.body?.archetype ?? user.archetype);
  const avatarHue = Number(req.body?.avatarHue ?? user.avatarHue);
  const privacyShield = req.body?.privacyShield === undefined ? user.privacyShield : Boolean(req.body.privacyShield);
  await query('UPDATE users SET display_name = $1, bio = $2, archetype = $3, avatar_hue = $4, privacy_shield = $5 WHERE id = $6', [
    displayName,
    bio,
    archetype,
    avatarHue,
    privacyShield ? 1 : 0,
    user.id,
  ]);
  res.json({ user: await userFromRequest(req) });
});

app.get('/api/profile/history', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const checkins = await query(
    `SELECT c.activity_id, c.park_id, c.created_at, c.proof_receipt, a.title
     FROM checkins c JOIN activities a ON a.id = c.activity_id
     WHERE c.user_id = $1 ORDER BY c.created_at DESC LIMIT 40`,
    [user.id],
  );
  const hosted = await query('SELECT * FROM activities WHERE host_id = $1 AND cancelled = 0 ORDER BY created_at DESC', [user.id]);
  res.json({ checkins, hosted });
});

function mapActivity(row: Record<string, unknown>, participants: string[]) {
  return {
    id: row.id,
    parkId: row.park_id,
    title: row.title,
    category: row.category,
    description: row.description,
    hostName: row.host_name,
    hostId: row.host_id,
    startsAt: Number(row.starts_at),
    endsAt: Number(row.ends_at),
    capacity: Number(row.capacity),
    participants,
    visibility: row.visibility,
    inviteCode: row.visibility === 'private' ? row.invite_code : undefined,
    zkGate: Number(row.zk_gate) === 1,
    x: Number(row.x),
    y: Number(row.y),
  };
}

app.get('/api/activities', async (req, res) => {
  const parkId = typeof req.query.parkId === 'string' ? req.query.parkId : null;
  const invite = typeof req.query.invite === 'string' ? req.query.invite : '';
  const user = await userFromRequest(req);
  const rows = parkId
    ? await query<Record<string, unknown>>('SELECT * FROM activities WHERE park_id = $1 AND cancelled = 0', [parkId])
    : await query<Record<string, unknown>>('SELECT * FROM activities WHERE cancelled = 0');
  const visible = [];
  for (const row of rows) {
    const allowed =
      row.visibility === 'public' ||
      row.host_id === user?.id ||
      (invite && invite === row.invite_code);
    if (!allowed) continue;
    const people = await query<{ user_id: string }>('SELECT user_id FROM checkins WHERE activity_id = $1', [row.id]);
    const participants = people.map((person) => person.user_id);
    if (!participants.includes(String(row.host_id))) participants.unshift(String(row.host_id));
    const mapped = mapActivity(row, participants);
    if (row.visibility === 'private' && row.host_id !== user?.id) mapped.inviteCode = undefined;
    visible.push(mapped);
  }
  res.json(visible);
});

app.post('/api/activities', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user || user.guest) {
    if (user?.guest) res.status(403).json({ error: 'Create an account to host an activity.' });
    return;
  }
  const park = catalogParks().find((item) => item.id === req.body?.parkId);
  if (!park) {
    res.status(400).json({ error: 'Choose a park first.' });
    return;
  }
  const id = newId('act');
  const visibility = req.body?.visibility === 'private' ? 'private' : 'public';
  const invite = visibility === 'private' ? `PARC-${randomBytes(5).toString('hex').toUpperCase()}` : null;
  await query(
    `INSERT INTO activities (
      id, park_id, park_slug, host_id, host_name, title, category, description,
      starts_at, ends_at, capacity, visibility, invite_code, zk_gate, x, y, cancelled, created_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,0,$17)`,
    [
      id,
      park.id,
      park.slug,
      user.id,
      user.displayName,
      String(req.body?.title ?? 'Park gathering').slice(0, 80),
      String(req.body?.category ?? 'Social'),
      String(req.body?.description ?? '').slice(0, 500),
      Number(req.body?.startsAt ?? Date.now()),
      Number(req.body?.endsAt ?? Date.now() + 90 * 60_000),
      Math.max(2, Number(req.body?.capacity ?? 16)),
      visibility,
      invite,
      visibility === 'private' ? 1 : 0,
      Number(req.body?.x ?? 800),
      Number(req.body?.y ?? 600),
      Date.now(),
    ],
  );
  await awardBadge(user.id, 'verified-host', 80);
  const rewards = await evaluateRewards(user.id);
  const row = (await query<Record<string, unknown>>('SELECT * FROM activities WHERE id = $1', [id]))[0];
  const activity = mapActivity(row, [user.id]);
  broadcastActivity(activity);
  res.json({ activity, unlocked: rewards.unlocked, user: await userFromRequest(req) });
});

app.patch('/api/activities/:id', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const row = (await query<Record<string, unknown>>('SELECT * FROM activities WHERE id = $1', [req.params.id]))[0];
  if (!row || row.host_id !== user.id) {
    res.status(403).json({ error: 'Only the host can edit this activity.' });
    return;
  }
  await query('UPDATE activities SET title = $1, description = $2, capacity = $3 WHERE id = $4', [
    String(req.body?.title ?? row.title),
    String(req.body?.description ?? row.description),
    Number(req.body?.capacity ?? row.capacity),
    req.params.id,
  ]);
  res.json({ ok: true });
});

app.post('/api/activities/:id/cancel', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const row = (await query<Record<string, unknown>>('SELECT * FROM activities WHERE id = $1', [req.params.id]))[0];
  if (!row || row.host_id !== user.id) {
    res.status(403).json({ error: 'Only the host can cancel this activity.' });
    return;
  }
  await query('UPDATE activities SET cancelled = 1 WHERE id = $1', [req.params.id]);
  broadcast({ type: 'activity-cancelled', id: req.params.id });
  res.json({ ok: true });
});

app.post('/api/activities/:id/checkin', async (req, res) => {
  if (!requireWrite(req, res)) return;
  let user = await userFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Start as a guest or sign in to check in.' });
    return;
  }
  const row = (await query<Record<string, unknown>>('SELECT * FROM activities WHERE id = $1 AND cancelled = 0', [req.params.id]))[0];
  if (!row) {
    res.status(404).json({ error: 'Activity not found.' });
    return;
  }
  if (row.visibility === 'private' && row.host_id !== user.id && req.body?.inviteCode !== row.invite_code) {
    res.status(403).json({ error: 'This activity is private. Enter the invite code.' });
    return;
  }
  const nullifier = typeof req.body?.nullifier === 'string' ? req.body.nullifier : null;
  if (nullifier) {
    const used = await query('SELECT nullifier FROM used_nullifiers WHERE nullifier = $1', [nullifier]);
    if (used.length) {
      res.status(409).json({ error: 'This park visit was already claimed.' });
      return;
    }
    await query('INSERT INTO used_nullifiers (nullifier, user_id, created_at) VALUES ($1,$2,$3)', [nullifier, user.id, Date.now()]);
  }
  await query(
    `INSERT INTO checkins (id, activity_id, user_id, park_id, guest, proof_receipt, nullifier, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (activity_id, user_id) DO NOTHING`,
    [
      newId('chk'),
      row.id,
      user.id,
      row.park_id,
      user.guest ? 1 : 0,
      req.body?.receipt ? JSON.stringify(req.body.receipt) : null,
      nullifier,
      Date.now(),
    ],
  );
  await awardBadge(user.id, 'park-pioneer', 55);
  const receipt = req.body?.receipt as { accepted?: boolean; binding?: string } | undefined;
  if (nullifier && receipt?.accepted === true && typeof receipt.binding === 'string' && receipt.binding.length > 8) {
    await awardBadge(user.id, 'zk-guardian', 70);
  }
  await query('UPDATE users SET current_park_id = $1 WHERE id = $2', [row.park_id, user.id]);
  const rewards = await evaluateRewards(user.id);
  if (row.host_id && row.host_id !== user.id) await evaluateRewards(String(row.host_id));
  user = (await userFromRequest(req))!;
  const people = await query<{ user_id: string }>('SELECT user_id FROM checkins WHERE activity_id = $1', [row.id]);
  const participants = people.map((person) => person.user_id);
  if (!participants.includes(String(row.host_id))) participants.unshift(String(row.host_id));
  const activity = mapActivity(row, participants);
  broadcastActivity(activity);
  res.json({ user, activity, unlocked: rewards.unlocked });
});

async function areFriends(a: string, b: string): Promise<boolean> {
  const rows = await query('SELECT friend_id FROM friendships WHERE user_id = $1 AND friend_id = $2', [a, b]);
  return rows.length > 0;
}

async function canDirectMessage(userId: string, peerId: string): Promise<boolean> {
  if (await areFriends(userId, peerId)) return true;
  const rows = await query<{ id: string; current_park_id: string | null }>(
    'SELECT id, current_park_id FROM users WHERE id = $1 OR id = $2',
    [userId, peerId],
  );
  const me = rows.find((row) => row.id === userId);
  const peer = rows.find((row) => row.id === peerId);
  return Boolean(me?.current_park_id && peer?.current_park_id && me.current_park_id === peer.current_park_id);
}

function peerFromDm(channel: string, userId: string): string | null {
  const parts = channel.split(':');
  if (parts[0] !== 'dm' || parts.length !== 3) return null;
  if (parts[1] === userId) return parts[2];
  if (parts[2] === userId) return parts[1];
  return null;
}

async function readPrefs(userId: string): Promise<{ muteParkChat: boolean; mutedParks: string[] }> {
  const rows = await query<{ mute_park_chat: number; muted_parks: string }>('SELECT mute_park_chat, muted_parks FROM user_prefs WHERE user_id = $1', [userId]);
  if (!rows[0]) return { muteParkChat: false, mutedParks: [] };
  return { muteParkChat: Number(rows[0].mute_park_chat) === 1, mutedParks: JSON.parse(rows[0].muted_parks || '[]') as string[] };
}

app.get('/api/rewards', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  res.json(await rewardShowcase(user.id));
});

app.get('/api/prefs', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  res.json(await readPrefs(user.id));
});

app.patch('/api/prefs', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const current = await readPrefs(user.id);
  const muteParkChat = req.body?.muteParkChat === undefined ? current.muteParkChat : Boolean(req.body.muteParkChat);
  const mutedParks = Array.isArray(req.body?.mutedParks) ? req.body.mutedParks.map(String) : current.mutedParks;
  await query(
    `INSERT INTO user_prefs (user_id, mute_park_chat, muted_parks) VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE SET mute_park_chat = $2, muted_parks = $3`,
    [user.id, muteParkChat ? 1 : 0, JSON.stringify(mutedParks)],
  );
  res.json(await readPrefs(user.id));
});

app.post('/api/presence', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const parkId = typeof req.body?.parkId === 'string' ? req.body.parkId : null;
  await query('UPDATE users SET current_park_id = $1 WHERE id = $2', [parkId, user.id]);
  res.json({ ok: true, parkId });
});

app.get('/api/friends', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const friends = await query(
    `SELECT u.id, u.username, u.display_name, u.current_park_id
     FROM friendships f JOIN users u ON u.id = f.friend_id
     WHERE f.user_id = $1 ORDER BY u.display_name`,
    [user.id],
  );
  const incoming = await query(
    `SELECT r.id, u.username, u.display_name
     FROM friend_requests r JOIN users u ON u.id = r.from_user_id
     WHERE r.to_user_id = $1 AND r.status = 'pending'`,
    [user.id],
  );
  res.json({ friends, incoming });
});

app.post('/api/friends/add', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user || user.guest) {
    if (user?.guest) res.status(403).json({ error: 'Create an account to add friends.' });
    return;
  }
  const username = String(req.body?.username ?? '').trim().replace(/^@/, '').toLowerCase();
  const target = (await query<{ id: string; username: string }>('SELECT id, username FROM users WHERE username = $1', [username]))[0];
  if (!target) {
    res.status(404).json({ error: 'No explorer uses that @username.' });
    return;
  }
  if (target.id === user.id) {
    res.status(400).json({ error: 'You cannot add yourself.' });
    return;
  }
  if (await areFriends(user.id, target.id)) {
    res.json({ ok: true, status: 'already-friends' });
    return;
  }
  const reverse = (await query<{ id: string }>(
    "SELECT id FROM friend_requests WHERE from_user_id = $1 AND to_user_id = $2 AND status = 'pending'",
    [target.id, user.id],
  ))[0];
  if (reverse) {
    await query("UPDATE friend_requests SET status = 'accepted' WHERE id = $1", [reverse.id]);
    const now = Date.now();
    await query('INSERT INTO friendships (user_id, friend_id, created_at) VALUES ($1,$2,$3) ON CONFLICT (user_id, friend_id) DO NOTHING', [user.id, target.id, now]);
    await query('INSERT INTO friendships (user_id, friend_id, created_at) VALUES ($1,$2,$3) ON CONFLICT (user_id, friend_id) DO NOTHING', [target.id, user.id, now]);
    res.json({ ok: true, status: 'accepted' });
    return;
  }
  await query(
    `INSERT INTO friend_requests (id, from_user_id, to_user_id, status, created_at) VALUES ($1,$2,$3,'pending',$4)
     ON CONFLICT (from_user_id, to_user_id) DO NOTHING`,
    [newId('freq'), user.id, target.id, Date.now()],
  );
  res.json({ ok: true, status: 'requested' });
});

app.post('/api/friends/:id/accept', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const request = (await query<{ id: string; from_user_id: string }>(
    "SELECT id, from_user_id FROM friend_requests WHERE id = $1 AND to_user_id = $2 AND status = 'pending'",
    [req.params.id, user.id],
  ))[0];
  if (!request) {
    res.status(404).json({ error: 'Friend request not found.' });
    return;
  }
  await query("UPDATE friend_requests SET status = 'accepted' WHERE id = $1", [request.id]);
  const now = Date.now();
  await query('INSERT INTO friendships (user_id, friend_id, created_at) VALUES ($1,$2,$3) ON CONFLICT (user_id, friend_id) DO NOTHING', [user.id, request.from_user_id, now]);
  await query('INSERT INTO friendships (user_id, friend_id, created_at) VALUES ($1,$2,$3) ON CONFLICT (user_id, friend_id) DO NOTHING', [request.from_user_id, user.id, now]);
  res.json({ ok: true });
});

app.delete('/api/friends/:id', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  await query('DELETE FROM friendships WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)', [user.id, req.params.id]);
  res.json({ ok: true });
});

app.get('/api/chat', async (req, res) => {
  const channel = typeof req.query.channel === 'string' ? req.query.channel : 'global';
  const user = await userFromRequest(req);
  if (channel.startsWith('dm:')) {
    if (!user) {
      res.status(401).json({ error: 'Sign in to read direct messages.' });
      return;
    }
    const peer = peerFromDm(channel, user.id);
    if (!peer || !(await canDirectMessage(user.id, peer))) {
      res.status(403).json({ error: 'You can message people in your park, or friends. Add them by @username first.' });
      return;
    }
  }
  if (channel.startsWith('park:') && user) {
    const prefs = await readPrefs(user.id);
    const parkId = channel.slice(5);
    if (prefs.muteParkChat || prefs.mutedParks.includes(parkId)) {
      res.json([]);
      return;
    }
  }
  const rows = await query<Record<string, unknown>>(
    'SELECT * FROM messages WHERE channel = $1 ORDER BY created_at DESC LIMIT 80',
    [channel],
  );
  res.json(
    rows.reverse().map((row) => ({
      id: row.id,
      channel: row.channel,
      authorId: row.author_id,
      authorName: row.author_name,
      text: row.text,
      kind: row.kind,
      ts: Number(row.created_at),
      meta: row.meta ? JSON.parse(String(row.meta)) : undefined,
    })),
  );
});

app.post('/api/chat', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const text = String(req.body?.text ?? '').trim();
  const channel = String(req.body?.channel ?? 'global');
  if (!text) {
    res.status(400).json({ error: 'Write a message first.' });
    return;
  }
  if (channel.startsWith('dm:')) {
    const peer = peerFromDm(channel, user.id);
    if (!peer || !(await canDirectMessage(user.id, peer))) {
      res.status(403).json({ error: 'You can message people in your park, or friends. Add them by @username first.' });
      return;
    }
  }
  const message: ChatMessage = {
    id: newId('msg'),
    channel,
    authorId: user.id,
    authorName: user.displayName,
    text: text.slice(0, 500),
    kind: req.body?.kind === 'kudos' || req.body?.kind === 'invite' || req.body?.kind === 'badge' ? req.body.kind : 'text',
    ts: Date.now(),
    meta: req.body?.meta,
  };
  await query(
    'INSERT INTO messages (id, channel, author_id, author_name, text, kind, meta, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    [message.id, message.channel, message.authorId, message.authorName, message.text, message.kind, message.meta ? JSON.stringify(message.meta) : null, message.ts],
  );
  if (message.kind === 'kudos') {
    await query('INSERT INTO kudos (id, from_user_id, to_name, created_at) VALUES ($1,$2,$3,$4)', [
      newId('kudo'),
      user.id,
      String(req.body?.meta?.toName ?? 'a neighbor'),
      Date.now(),
    ]);
    await awardBadge(user.id, 'community-bard', 15);
  }
  broadcastChat(message);
  res.json({ message });
});

app.get('/api/explorers', (req, res) => {
  const parkId = typeof req.query.parkId === 'string' ? req.query.parkId : null;
  res.json(parkId ? explorers.filter((item) => item.parkId === parkId) : explorers);
});

if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api\/|\/ws).*/, (_req, res) => {
    const file = path.join(dist, 'index.html');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    createReadStream(file).pipe(res);
  });
}

const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface LiveSocket {
  socket: WebSocket;
  userId: string | null;
}

const sockets = new Set<LiveSocket>();

function send(socket: WebSocket, payload: unknown) {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(payload));
}

function broadcast(payload: unknown) {
  for (const client of sockets) send(client.socket, payload);
}

function broadcastChat(message: ChatMessage) {
  const payload = { type: 'chat', chat: message };
  for (const client of sockets) {
    if (canReceiveChat(message.channel, client.userId)) send(client.socket, payload);
  }
}

function broadcastActivity(activity: ReturnType<typeof mapActivity>) {
  const safe = { ...activity, inviteCode: undefined };
  if (activity.visibility !== 'private') {
    broadcast({ type: 'activity', activity: safe });
    return;
  }
  const audience = new Set([activity.hostId, ...activity.participants]);
  for (const client of sockets) {
    if (client.userId && audience.has(client.userId)) send(client.socket, { type: 'activity', activity: safe });
  }
}

wss.on('connection', (socket, req) => {
  const client: LiveSocket = { socket, userId: null };
  sockets.add(client);
  void userFromRequest({ headers: { cookie: req.headers.cookie } } as express.Request).then((user) => {
    client.userId = user?.id ?? null;
  });
  send(socket, { type: 'presence', explorers });
  socket.on('close', () => sockets.delete(client));
});

setInterval(() => {
  for (const explorer of explorers) {
    explorer.x = Math.min(1560, Math.max(40, explorer.x + (Math.random() - 0.5) * 24));
    explorer.y = Math.min(1160, Math.max(40, explorer.y + (Math.random() - 0.5) * 24));
  }
  broadcast({ type: 'presence', explorers });
}, 1800);

await startDatabase();
await seedIfEmpty();

server.listen(PORT, HOST, () => {
  console.log(`Parcum full-stack server on http://127.0.0.1:${PORT}`);
});
