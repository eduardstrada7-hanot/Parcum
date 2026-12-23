import express from 'express';
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { dedupeDiscoveredParks, parkFromNominatim, nominatimSearchUrl, type NominatimResult } from '../shared/discover';
import { fallbackParkGeometry, geometryFromOverpass, overpassGeometryQuery, type ParkGeometry } from '../shared/geometry';
import { guestNickname } from '../shared/guest';
import { normalizeUsername, usernameCandidates } from '../shared/username';
import { chooseLaunchLocation, formatMiles, isFiniteCoord } from '../shared/location';
import { clampRadius, mergeNearbyParks, overpassNearbyQuery, parkFromOverpass, type OverpassElement } from '../shared/nearby';
import { catalogParks, PARKS, registerPark } from '../shared/parks';
import { US_STATES } from '../shared/states';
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
import { refreshSeededActivityWindows, seedIfEmpty } from './seed';
import { mapsConfig, proxyGoogle3dTiles } from './maps';
import { createParty, inviteToParty, leaveParty, listParties, partyMessages, postPartyMessage, respondToPartyInvite } from './parties';
import { canReceiveChat } from './realtime';
import { evaluateRewards, rewardShowcase } from './rewards';
import { exchangeGoogleCode, googleConfigured, googleSetupMessage, usernameFromGoogle, verifyGoogleIdToken, type GoogleProfile } from './google';
import { fetchOsmMap, geometryFromOsmXml, parksFromOsmXml } from './osm';
import { queryOverpass } from './overpass';
import { sponsorFinalizedTransaction } from './sponsor';
import { actArcadePoker, arcadeStatus, playArcadeRoulette, playArcadeSlots, refillArcade, startArcadePoker } from './arcade';
import {
  chessLeaderboard,
  chessLobby,
  createChessTable,
  getMatch,
  joinChessTable,
  parseChessMove,
  playMatchMove,
  rematch,
  resignMatch,
  setChessBroadcaster,
  startAiMatch,
} from './chess';
import { setChatBroadcaster, volunteerRanksFor, withVolunteerMeta } from './announce';
import { logVolunteerSession, volunteerStats } from './volunteer';
import { volunteerRank } from '../shared/volunteer';
import { listNotifications, markNotificationsRead, notifyMatchingUsers } from './notify';
import { AVATARS, avatarById } from '../shared/avatars';
import { normalizeInterests } from '../shared/interests';
import { canJoinActivity, isActivityLive } from '../shared/schedule';
import { GEOMETRY_VERSION } from '../shared/geometry';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const app = express();
app.set('trust proxy', true);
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

app.get('/api/config/maps', (_req, res) => {
  res.json(mapsConfig());
});

app.get(/^\/api\/maps\/3dtiles\/(.+)$/, async (req, res) => {
  if (!allowBurst(req, 'tiles', 180, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before loading more 3D tiles.' });
    return;
  }
  try {
    (req.params as { path?: string }).path = (req.params as Record<string, string>)[0];
    await proxyGoogle3dTiles(req, res);
  } catch {
    if (!res.headersSent) res.status(502).json({ error: 'Google 3D Tiles is unavailable right now.' });
  }
});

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

app.get('/api/auth/providers', (_req, res) => {
  const google = googleConfigured();
  res.json({
    google,
    googleClientId: google ? process.env.GOOGLE_CLIENT_ID : null,
    message: google ? null : googleSetupMessage(),
  });
});

async function uniqueGoogleUsername(email: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const username = usernameFromGoogle(email, attempt);
    const taken = await query('SELECT id FROM users WHERE username = $1', [username]);
    if (!taken.length) return username;
  }
  return `${usernameFromGoogle(email)}${Date.now().toString().slice(-4)}`;
}

async function signInWithGoogle(req: express.Request, res: express.Response, profile: GoogleProfile) {
  const existing = await userFromRequest(req);
  const byGoogle = (await query<{ id: string }>('SELECT id FROM users WHERE google_sub = $1', [profile.sub]))[0];
  const byEmail = (await query<{ id: string; google_sub: string | null; password_hash: string | null }>(
    'SELECT id, google_sub, password_hash FROM users WHERE email = $1',
    [profile.email],
  ))[0];
  let userId = byGoogle?.id;
  if (!userId && byEmail) {
    const signedInAsOwner = existing?.id === byEmail.id && !existing.guest;
    if (!signedInAsOwner) {
      throw new Error('That email already has a password account. Sign in with your password first, then connect Google.');
    }
    userId = byEmail.id;
    await query('UPDATE users SET google_sub = $1, avatar_url = COALESCE(avatar_url, $2) WHERE id = $3', [
      profile.sub,
      profile.picture,
      userId,
    ]);
  } else if (!userId && existing?.guest) {
    userId = existing.id;
    await query(
      `UPDATE users SET username = $1, email = $2, display_name = $3, google_sub = $4, avatar_url = $5, is_guest = 0 WHERE id = $6`,
      [await uniqueGoogleUsername(profile.email), profile.email, profile.name, profile.sub, profile.picture, userId],
    );
  } else if (!userId) {
    userId = newId('user');
    await query(
      `INSERT INTO users (id, username, email, display_name, password_hash, password_salt, archetype, bio, avatar_hue, avatar_url, google_sub, xp, is_guest, privacy_shield, created_at)
       VALUES ($1,$2,$3,$4,NULL,NULL,'Explorer','Walking parks with Google.',142,$5,$6,40,0,1,$7)`,
      [userId, await uniqueGoogleUsername(profile.email), profile.email, profile.name, profile.picture, profile.sub, Date.now()],
    );
  }
  const token = await createSession(userId);
  setSessionCookie(res, token);
  return userFromRequest({ headers: { cookie: `parcum_session=${token}` } } as express.Request);
}

function googleRedirectUri(req: express.Request): string {
  if (process.env.GOOGLE_REDIRECT_URI?.trim()) return process.env.GOOGLE_REDIRECT_URI.trim();
  const host = req.get('host') ?? '127.0.0.1:4173';
  const proto = req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${host}/api/auth/google/callback`;
}

app.post('/api/auth/google', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!googleConfigured()) {
    res.status(503).json({ error: googleSetupMessage() });
    return;
  }
  try {
    const profile = await verifyGoogleIdToken(String(req.body?.credential ?? ''));
    const user = await signInWithGoogle(req, res, profile);
    res.json({ user });
  } catch (error) {
    res.status(401).json({ error: error instanceof Error ? error.message : 'Google sign-in failed.' });
  }
});

app.get('/api/auth/google', (req, res) => {
  if (!googleConfigured() || !process.env.GOOGLE_CLIENT_SECRET?.trim()) {
    res.redirect(`/?google=setup`);
    return;
  }
  const state = randomBytes(16).toString('hex');
  res.setHeader('Set-Cookie', `parcum_google_state=${state}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600`);
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: googleRedirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

app.get('/api/auth/google/callback', async (req, res) => {
  if (!googleConfigured()) {
    res.redirect('/?google=setup');
    return;
  }
  const cookie = String(req.headers.cookie ?? '');
  const expected = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('parcum_google_state='))?.slice('parcum_google_state='.length);
  if (!expected || expected !== req.query.state || typeof req.query.code !== 'string') {
    res.redirect('/?google=failed');
    return;
  }
  try {
    const profile = await exchangeGoogleCode(req.query.code, googleRedirectUri(req));
    await signInWithGoogle(req, res, profile);
    res.redirect('/');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google sign-in failed.';
    res.redirect(`/?google=failed&reason=${encodeURIComponent(message)}`);
  }
});

app.get('/api/geo/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!isFiniteCoord(lat, lng)) {
    res.status(400).json({ error: 'Choose a real location.' });
    return;
  }
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'jsonv2',
      zoom: '10',
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ParcumParkDiscovery/1.0 (https://github.com/eduardstrada7-hanot/Parcum)',
      },
      signal: AbortSignal.timeout(8000),
    });
    const payload = (await response.json()) as { address?: { city?: string; town?: string; village?: string; state?: string } };
    const city = payload.address?.city || payload.address?.town || payload.address?.village || 'Nearby';
    const state = payload.address?.state || 'US';
    res.json({ city, state });
  } catch {
    res.json({ city: 'Nearby', state: 'US' });
  }
});

app.get('/api/geo/locate', async (req, res) => {
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',')[0]?.trim();
  const realIp = String(req.headers['x-real-ip'] ?? '').trim();
  const raw = (forwarded || realIp || req.socket.remoteAddress || '').replace('::ffff:', '');
  const local = !raw || raw === '127.0.0.1' || raw === '::1' || raw.startsWith('10.') || raw.startsWith('192.168.') || /^172\.(1[6-9]|2\d|3[0-1])\./.test(raw);
  try {
    const url = local ? 'https://ipwho.is/' : `https://ipwho.is/${encodeURIComponent(raw)}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const payload = (await response.json()) as { success?: boolean; latitude?: number; longitude?: number; city?: string; region_code?: string; region?: string };
    if (payload.success && isFiniteCoord(Number(payload.latitude), Number(payload.longitude))) {
      res.json({
        lat: Number(payload.latitude),
        lng: Number(payload.longitude),
        city: payload.city || 'Your city',
        state: payload.region_code || payload.region || 'US',
        source: 'ip',
      });
      return;
    }
  } catch {
    // fall through
  }
  const fallback = chooseLaunchLocation(null, null);
  res.json({ ...fallback, source: 'fallback' });
});

app.get('/api/parks', (_req, res) => {
  res.json(catalogParks());
});

const nearbyCache = new Map<string, { at: number; parks: unknown[] }>();

app.get('/api/parks/nearby', async (req, res) => {
  if (!allowBurst(req, 'nearby', 20, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before searching nearby parks again.' });
    return;
  }
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusMeters = clampRadius(Number(req.query.radiusMeters ?? 8000));
  if (!isFiniteCoord(lat, lng)) {
    res.status(400).json({ error: 'Choose a real location.' });
    return;
  }
  const key = `${lat.toFixed(3)}:${lng.toFixed(3)}:${radiusMeters}`;
  const cached = nearbyCache.get(key);
  if (cached && Date.now() - cached.at < 1000 * 60 * 30) {
    res.json(cached.parks);
    return;
  }
  let discovered: Park[] = [];
  try {
    const payload = await queryOverpass<{ elements?: OverpassElement[] }>(overpassNearbyQuery(lat, lng, radiusMeters));
    discovered = (payload.elements ?? [])
      .map((element) => parkFromOverpass(element, 'Local', 'US'))
      .filter((park): park is NonNullable<typeof park> => Boolean(park));
    for (const park of discovered) registerPark(park);
  } catch {
    discovered = [];
  }
  if (discovered.length === 0) {
    try {
      const delta = Math.min(0.08, radiusMeters / 111_000);
      const params = new URLSearchParams({
        q: 'park',
        format: 'jsonv2',
        addressdetails: '1',
        limit: '30',
        countrycodes: 'us',
        bounded: '1',
        viewbox: `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`,
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'ParcumParkDiscovery/1.0 (https://github.com/eduardstrada7-hanot/Parcum)',
        },
        signal: AbortSignal.timeout(12000),
      });
      if (response.ok) {
        const results = (await response.json()) as NominatimResult[];
        discovered = results.map(parkFromNominatim).filter((park): park is Park => Boolean(park));
      }
    } catch {
      discovered = [];
    }
  }
  if (discovered.length === 0) {
    try {
      const delta = 0.02;
      const xml = await fetchOsmMap({ south: lat - delta, west: lng - delta, north: lat + delta, east: lng + delta });
      discovered = parksFromOsmXml(xml, 'Local', 'US');
    } catch {
      discovered = [];
    }
  }
  for (const park of discovered) registerPark(park);
  const parks = mergeNearbyParks(PARKS, discovered, { lat, lng }, radiusMeters, formatMiles);
  nearbyCache.set(key, { at: Date.now(), parks });
  res.json(parks);
});

app.get('/api/parks/state', async (req, res) => {
  if (!allowBurst(req, 'state', 12, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before loading another state.' });
    return;
  }
  const code = String(req.query.state ?? '').trim().toUpperCase();
  const state = US_STATES.find((item) => item.code === code);
  if (!state) {
    res.status(400).json({ error: 'Choose a US state.' });
    return;
  }
  const curated = PARKS.filter((park) => park.state === state.code);
  let local: Park[] = [];
  try {
    const params = new URLSearchParams({
      q: `park, ${state.name}`,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '30',
      countrycodes: 'us',
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ParcumParkDiscovery/1.0 (https://github.com/eduardstrada7-hanot/Parcum)',
      },
      signal: AbortSignal.timeout(12000),
    });
    if (response.ok) {
      const results = (await response.json()) as NominatimResult[];
      local = results
        .map(parkFromNominatim)
        .filter((park): park is Park => Boolean(park))
        .filter((park) => park.state === state.code || park.state === 'US')
        .filter((park) => !/^park$/i.test(park.name.trim()))
        .filter((park) => /(park|garden|square|green|commons|plaza|preserve|playground|trail)/i.test(park.name))
        .filter((park) => !/(department|university|college|commission|authority|school|zoo)/i.test(park.name));
      for (const park of local) registerPark(park);
    }
  } catch {
    local = [];
  }
  const merged = mergeNearbyParks(curated, local, { lat: state.lat, lng: state.lng }, 2_000_000, formatMiles);
  res.json(merged);
});

app.get('/api/parks/:slug/geometry', async (req, res) => {
  if (!allowBurst(req, 'geometry', 24, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before loading another park map.' });
    return;
  }
  const park = catalogParks().find((item) => item.slug === req.params.slug);
  const bounds = park?.bounds ?? {
    south: Number(req.query.south),
    west: Number(req.query.west),
    north: Number(req.query.north),
    east: Number(req.query.east),
  };
  const area = (bounds.north - bounds.south) * (bounds.east - bounds.west);
  if (![bounds.south, bounds.west, bounds.north, bounds.east].every(Number.isFinite) || bounds.north <= bounds.south || bounds.east <= bounds.west || area > 0.01) {
    res.status(404).json({ error: 'That park is not on the map yet.' });
    return;
  }
  const cached = (await query<{ payload: string; fetched_at: number }>('SELECT payload, fetched_at FROM park_geometry WHERE slug = $1', [req.params.slug]))[0];
  if (cached && Date.now() - Number(cached.fetched_at) < 1000 * 60 * 60 * 24 * 14) {
    const geometry = JSON.parse(cached.payload) as ParkGeometry;
    if (geometry.version === GEOMETRY_VERSION) {
      res.json({ ...geometry, source: 'cache' });
      return;
    }
  }
  try {
    let geometry: ParkGeometry | null = null;
    try {
      const payload = await queryOverpass<{ elements?: Array<Record<string, unknown>> }>(overpassGeometryQuery(bounds));
      geometry = geometryFromOverpass(req.params.slug, (payload.elements ?? []) as never);
    } catch {
      geometry = null;
    }
    if (!geometry || geometry.features.length === 0) {
      const xml = await fetchOsmMap(bounds);
      geometry = geometryFromOsmXml(req.params.slug, xml);
    }
    if (geometry.features.length === 0) throw new Error('empty geometry');
    await query(
      `INSERT INTO park_geometry (slug, payload, fetched_at) VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO UPDATE SET payload = $2, fetched_at = $3`,
      [req.params.slug, JSON.stringify(geometry), Date.now()],
    );
    res.json(geometry);
  } catch {
    if (cached) {
      res.json({ ...(JSON.parse(cached.payload) as ParkGeometry), source: 'cache' });
      return;
    }
    if (!park) {
      res.status(502).json({ error: 'Park geometry is temporarily unavailable.' });
      return;
    }
    res.json(fallbackParkGeometry(park));
  }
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

async function usernameTaken(username: string): Promise<boolean> {
  const rows = await query('SELECT id FROM users WHERE username = $1', [username]);
  return rows.length > 0;
}

async function suggestUsernames(username: string): Promise<string[]> {
  const suggestions: string[] = [];
  for (const candidate of usernameCandidates(username)) {
    if (candidate.length < 3 || candidate === username) continue;
    if (!(await usernameTaken(candidate))) suggestions.push(candidate);
    if (suggestions.length === 4) break;
  }
  return suggestions;
}

app.get('/api/auth/check-username', async (req, res) => {
  const username = normalizeUsername(String(req.query.username ?? ''));
  if (username.length < 3) {
    res.json({ available: false, suggestions: [] });
    return;
  }
  const taken = await usernameTaken(username);
  res.json({ available: !taken, suggestions: taken ? await suggestUsernames(username) : [] });
});

app.post('/api/auth/signup', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!allowBurst(req, 'signup', 8, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before creating another account.' });
    return;
  }
  const username = normalizeUsername(String(req.body?.username ?? ''));
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const displayName = String(req.body?.displayName ?? '').trim() || username;
  const archetype = String(req.body?.archetype ?? 'Explorer');
  if (username.length < 3 || password.length < 8 || !email.includes('@')) {
    res.status(400).json({ error: 'Use a username, email, and a password of at least 8 characters.' });
    return;
  }
  if (await usernameTaken(username)) {
    res.status(409).json({ error: 'That username is already taken.', suggestions: await suggestUsernames(username) });
    return;
  }
  const emailTaken = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (emailTaken.length) {
    res.status(409).json({ error: 'That email is already registered. Sign in with your email or username.' });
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
  const displayName = guestNickname(req.body?.displayName);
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
  const avatarId = avatarById(String(req.body?.avatarId ?? user.avatarId)).id;
  const privacyShield = req.body?.privacyShield === undefined ? user.privacyShield : Boolean(req.body.privacyShield);
  const interests = req.body?.interests === undefined ? user.interests : normalizeInterests(req.body.interests);
  const favoriteParks = req.body?.favoriteParks === undefined ? user.favoriteParks : (Array.isArray(req.body.favoriteParks) ? req.body.favoriteParks.map((item: unknown) => String(item)).slice(0, 40) : user.favoriteParks);
  const notifyInterests = req.body?.notifyInterests === undefined ? user.notifyInterests : Boolean(req.body.notifyInterests);
  const notifyFavorites = req.body?.notifyFavorites === undefined ? user.notifyFavorites : Boolean(req.body.notifyFavorites);
  const notifyInterestScope = req.body?.notifyInterestScope === 'all' ? 'all' : req.body?.notifyInterestScope === 'selected' ? 'selected' : user.notifyInterestScope;
  let username = user.username;
  if (!user.guest && typeof req.body?.username === 'string') {
    const next = normalizeUsername(req.body.username);
    if (next.length >= 3 && next !== user.username) {
      const taken = await query('SELECT id FROM users WHERE username = $1 AND id <> $2', [next, user.id]);
      if (taken.length) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      username = next;
    }
  }
  await query(
    `UPDATE users SET display_name = $1, bio = $2, archetype = $3, avatar_hue = $4, privacy_shield = $5, avatar_id = $6,
     interests = $7, favorite_parks = $8, notify_interests = $9, notify_favorites = $10, notify_interest_scope = $11, username = $12
     WHERE id = $13`,
    [
      displayName,
      bio,
      archetype,
      avatarHue,
      privacyShield ? 1 : 0,
      avatarId,
      JSON.stringify(interests),
      JSON.stringify(favoriteParks),
      notifyInterests ? 1 : 0,
      notifyFavorites ? 1 : 0,
      notifyInterestScope,
      username,
      user.id,
    ],
  );
  res.json({ user: await userFromRequest(req) });
});

app.post('/api/parks/favorite', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const parkId = String(req.body?.parkId ?? '');
  if (!parkId) {
    res.status(400).json({ error: 'Choose a park to favorite.' });
    return;
  }
  const favorite = req.body?.favorite !== false;
  const next = favorite ? Array.from(new Set([...user.favoriteParks, parkId])) : user.favoriteParks.filter((id) => id !== parkId);
  await query('UPDATE users SET favorite_parks = $1 WHERE id = $2', [JSON.stringify(next), user.id]);
  res.json({ user: await userFromRequest(req), favoriteParks: next });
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
    const live = isActivityLive({ startsAt: Number(row.starts_at), endsAt: Number(row.ends_at) });
    if (!live && row.host_id !== user?.id) continue;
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
  const notes = await notifyMatchingUsers(
    { id, parkId: park.id, parkSlug: park.slug, title: String(activity.title), category: String(activity.category), hostId: user.id, visibility },
    park,
  );
  for (const note of notes) {
    for (const client of sockets) {
      if (client.userId === note.userId) send(client.socket, { type: 'notification', notification: note });
    }
  }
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
  const peopleNow = await query<{ user_id: string }>('SELECT user_id FROM checkins WHERE activity_id = $1', [row.id]);
  const participantsNow = peopleNow.map((person) => person.user_id);
  if (!participantsNow.includes(String(row.host_id))) participantsNow.unshift(String(row.host_id));
  const join = canJoinActivity({
    startsAt: Number(row.starts_at),
    endsAt: Number(row.ends_at),
    capacity: Number(row.capacity),
    participants: participantsNow,
  }, user.id);
  if (!join.ok) {
    res.status(409).json({ error: join.reason ?? 'You cannot join this activity.' });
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

app.get('/api/volunteer', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  res.json(await volunteerStats(user.id));
});

app.post('/api/volunteer', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!allowBurst(req, 'volunteer', 8, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before logging another volunteer session.' });
    return;
  }
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const result = await logVolunteerSession(user, {
      parkId: String(req.body?.parkId ?? ''),
      parkName: String(req.body?.parkName ?? ''),
      taskType: String(req.body?.taskType ?? ''),
      hours: Number(req.body?.hours ?? 0),
    });
    res.json({ ...result, user: await userFromRequest(req) });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not log that volunteer session.' });
  }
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
  const messages = rows.reverse().map((row) => ({
    id: String(row.id),
    channel: String(row.channel),
    authorId: String(row.author_id),
    authorName: String(row.author_name),
    text: String(row.text),
    kind: row.kind as ChatMessage['kind'],
    ts: Number(row.created_at),
    meta: row.meta ? (JSON.parse(String(row.meta)) as Record<string, string>) : undefined,
  }));
  const ranks = await volunteerRanksFor(messages.map((message) => message.authorId));
  res.json(messages.map((message) => withVolunteerMeta(message, ranks)));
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
    meta: {
      ...(req.body?.meta && typeof req.body.meta === 'object' ? req.body.meta : {}),
      ...(volunteerRank(user.volunteerPoints) ? { volunteerRank: volunteerRank(user.volunteerPoints)! } : {}),
    },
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

app.get('/api/parties', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  res.json(await listParties(user.id));
});

app.post('/api/parties', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json({ party: await createParty(user, req.body?.name) });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not create the party.' });
  }
});

app.post('/api/parties/:id/invite', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const invite = await inviteToParty(user, String(req.params.id), String(req.body?.username ?? ''));
    const noteId = newId('note');
    await query(
      `INSERT INTO notifications (id, user_id, type, title, body, park_slug, activity_id, read, created_at)
       VALUES ($1,$2,$3,$4,$5,NULL,NULL,0,$6)`,
      [noteId, invite.toUserId, 'party', `Party invite: ${invite.partyName}`, `${user.displayName} invited you to ${invite.partyName}.`, Date.now()],
    );
    for (const client of sockets) {
      if (client.userId === invite.toUserId) {
        send(client.socket, {
          type: 'party-invite',
          invite: { id: invite.inviteId, partyId: req.params.id, partyName: invite.partyName, fromName: user.displayName },
        });
      }
    }
    res.json({ ok: true, inviteId: invite.inviteId });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not invite that explorer.' });
  }
});

app.post('/api/parties/:id/respond', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    await respondToPartyInvite(user, String(req.params.id), String(req.body?.inviteId ?? ''), req.body?.accept !== false);
    res.json(await listParties(user.id));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not answer that invite.' });
  }
});

app.get('/api/parties/:id/messages', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const messages = await partyMessages(user.id, String(req.params.id));
    const ranks = await volunteerRanksFor(messages.map((message) => message.authorId));
    res.json({ messages: messages.map((message) => withVolunteerMeta(message, ranks)) });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : 'Join the party to read this chat.' });
  }
});

app.post('/api/parties/:id/messages', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const kind = req.body?.kind === 'invite' || req.body?.kind === 'kudos' ? req.body.kind : 'text';
    const rank = volunteerRank(user.volunteerPoints);
    const meta = {
      ...(req.body?.meta && typeof req.body.meta === 'object' ? req.body.meta : {}),
      ...(rank ? { volunteerRank: rank } : {}),
    };
    const result = await postPartyMessage(user, String(req.params.id), String(req.body?.text ?? ''), kind, meta);
    for (const client of sockets) {
      if (client.userId && result.members.includes(client.userId)) {
        send(client.socket, { type: 'party-message', message: result.message });
      }
    }
    res.json({ message: result.message });
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : 'Could not send that party message.' });
  }
});

app.post('/api/parties/:id/leave', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  await leaveParty(user.id, String(req.params.id));
  res.json(await listParties(user.id));
});

app.get('/api/avatars', (_req, res) => {
  res.json({ avatars: AVATARS });
});

app.get('/api/notifications', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const notifications = await listNotifications(user.id);
  res.json({ notifications, unread: notifications.filter((note) => !note.read).length });
});

app.post('/api/notifications/read', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  await markNotificationsRead(user.id, typeof req.body?.id === 'string' ? req.body.id : undefined);
  const notifications = await listNotifications(user.id);
  res.json({ notifications, unread: notifications.filter((note) => !note.read).length });
});

app.get('/api/arcade', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  res.json(await arcadeStatus(user));
});

app.post('/api/arcade/refill', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  res.json(await refillArcade(user));
});

app.post('/api/arcade/slots', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!allowBurst(req, 'arcade', 40, 60_000)) {
    res.status(429).json({ error: 'The arcade needs a short pause.' });
    return;
  }
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json(await playArcadeSlots(user, Number(req.body?.bet ?? 10)));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not spin.' });
  }
});

app.post('/api/arcade/roulette', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!allowBurst(req, 'arcade', 40, 60_000)) {
    res.status(429).json({ error: 'The arcade needs a short pause.' });
    return;
  }
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json(await playArcadeRoulette(user, Array.isArray(req.body?.bets) ? req.body.bets : []));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not spin the wheel.' });
  }
});

app.post('/api/arcade/poker/start', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json(await startArcadePoker(user, Number(req.body?.seats ?? 2), Number(req.body?.buyIn ?? 80)));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not start the hand.' });
  }
});

app.post('/api/arcade/poker/action', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  const action = String(req.body?.action ?? '');
  if (!['fold', 'check', 'call', 'bet', 'raise', 'allin'].includes(action)) {
    res.status(400).json({ error: 'Choose fold, check, call, bet, raise, or all-in.' });
    return;
  }
  try {
    res.json(await actArcadePoker(user, action as 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin', Number(req.body?.amount ?? 0)));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not play that action.' });
  }
});

app.get('/api/chess/lobby', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  res.json(await chessLobby(user));
});

app.get('/api/chess/leaderboard', async (req, res) => {
  const user = await userFromRequest(req);
  res.json(await chessLeaderboard(user?.id ?? null));
});

app.get('/api/chess/matches/:id', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json({ match: await getMatch(user, String(req.params.id)) });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Match not found.' });
  }
});

app.post('/api/chess/ai/start', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json({ match: await startAiMatch(user, req.body ?? {}) });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not start chess.' });
  }
});

app.post('/api/chess/matches/:id/move', async (req, res) => {
  if (!requireWrite(req, res)) return;
  if (!allowBurst(req, 'chess', 80, 60_000)) {
    res.status(429).json({ error: 'The chess table needs a short pause.' });
    return;
  }
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json(await playMatchMove(user, String(req.params.id), parseChessMove(req.body)));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not play that move.' });
  }
});

app.post('/api/chess/matches/:id/resign', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json({ match: await resignMatch(user, String(req.params.id)) });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not resign.' });
  }
});

app.post('/api/chess/matches/:id/rematch', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json({ match: await rematch(user, String(req.params.id)) });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not start a rematch.' });
  }
});

app.post('/api/chess/tables', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  res.json(await createChessTable(user, req.body ?? {}));
});

app.post('/api/chess/tables/:id/join', async (req, res) => {
  if (!requireWrite(req, res)) return;
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    res.json({ match: await joinChessTable(user, String(req.params.id)) });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not join that table.' });
  }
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
  person: { id: string; name: string; parkId: string; lat: number; lng: number; hue: number } | null;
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

setChatBroadcaster(broadcastChat);
setChessBroadcaster((userIds, payload) => {
  for (const client of sockets) {
    if (!userIds.length || (client.userId && userIds.includes(client.userId))) send(client.socket, payload);
  }
});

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

function broadcastLive() {
  const people = [...sockets].map((client) => client.person).filter((person) => person != null);
  broadcast({ type: 'live', people });
}

wss.on('connection', (socket, req) => {
  const client: LiveSocket = { socket, userId: null, person: null };
  sockets.add(client);
  void userFromRequest({ headers: { cookie: req.headers.cookie } } as express.Request).then((user) => {
    client.userId = user?.id ?? null;
  });
  send(socket, { type: 'presence', explorers });
  socket.on('message', (raw) => {
    try {
      const data = JSON.parse(String(raw)) as { type?: string; parkId?: string; lat?: number; lng?: number; name?: string; hue?: number };
      if (data.type !== 'here' || !data.parkId || !Number.isFinite(data.lat) || !Number.isFinite(data.lng)) return;
      client.person = {
        id: client.userId ?? `guest-${Date.now()}`,
        name: String(data.name ?? 'Explorer').slice(0, 40),
        parkId: String(data.parkId).slice(0, 80),
        lat: Number(data.lat),
        lng: Number(data.lng),
        hue: Number(data.hue ?? 142),
      };
      broadcastLive();
    } catch {
      // ignore
    }
  });
  socket.on('close', () => {
    sockets.delete(client);
    broadcastLive();
  });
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
await refreshSeededActivityWindows();

server.listen(PORT, HOST, () => {
  console.log(`Parcum full-stack server on http://127.0.0.1:${PORT}`);
});
