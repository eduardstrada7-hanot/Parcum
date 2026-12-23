import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { parseJsonList } from '../shared/interests';
import { query } from './db';

export interface SessionUser {
  id: string;
  username: string | null;
  email: string | null;
  displayName: string;
  archetype: string;
  bio: string;
  avatarHue: number;
  avatarId: string;
  xp: number;
  chips: number;
  interests: string[];
  favoriteParks: string[];
  notifyInterests: boolean;
  notifyFavorites: boolean;
  notifyInterestScope: 'all' | 'selected';
  arcadeWins: number;
  arcadePlays: number;
  volunteerPoints: number;
  volunteerHours: number;
  guest: boolean;
  privacyShield: boolean;
  badges: string[];
}

const COOKIE = 'parcum_session';
const WEEK = 1000 * 60 * 60 * 24 * 14;

export function hashPassword(password: string, salt = randomBytes(16).toString('hex')): { hash: string; salt: string } {
  const hash = scryptSync(password, salt, 32).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, salt: string, hash: string): boolean {
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, 'hex');
  return prev.length === next.length && timingSafeEqual(prev, next);
}

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

export function readCookie(req: Request): string | null {
  const header = req.headers.cookie ?? '';
  const match = header.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  return match ? decodeURIComponent(match.slice(COOKIE.length + 1)) : null;
}

export function setSessionCookie(res: Response, token: string): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${WEEK / 1000}${secure}`);
}

export function clearSessionCookie(res: Response): void {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

export function assertSameOrigin(req: Request): boolean {
  const site = req.headers['sec-fetch-site'];
  if (site === 'same-origin' || site === 'none') return true;
  if (typeof site === 'string') return false;
  const origin = req.headers.origin;
  return typeof origin === 'string' && origin !== 'null' && origin.length > 0;
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(24).toString('hex');
  const now = Date.now();
  await query('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ($1, $2, $3, $4)', [
    token,
    userId,
    now,
    now + WEEK,
  ]);
  return token;
}

export async function userFromRequest(req: Request): Promise<SessionUser | null> {
  const token = readCookie(req);
  if (!token) return null;
  const rows = await query<{
    id: string;
    username: string | null;
    email: string | null;
    display_name: string;
    archetype: string;
    bio: string;
    avatar_hue: number;
    avatar_id: string | null;
    xp: number;
    chips: number | null;
    interests: string | null;
    favorite_parks: string | null;
    notify_interests: number | null;
    notify_favorites: number | null;
    notify_interest_scope: string | null;
    arcade_wins: number | null;
    arcade_plays: number | null;
    volunteer_points: number | null;
    volunteer_hours: number | null;
    is_guest: number;
    privacy_shield: number;
  }>(
    `SELECT u.id, u.username, u.email, u.display_name, u.archetype, u.bio, u.avatar_hue, u.avatar_id, u.xp, u.chips,
            u.interests, u.favorite_parks, u.notify_interests, u.notify_favorites, u.notify_interest_scope,
            u.arcade_wins, u.arcade_plays, u.volunteer_points, u.volunteer_hours, u.is_guest, u.privacy_shield
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > $2`,
    [token, Date.now()],
  );
  const row = rows[0];
  if (!row) return null;
  const badges = await query<{ badge_id: string }>('SELECT badge_id FROM badges WHERE user_id = $1', [row.id]);
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    archetype: row.archetype,
    bio: row.bio,
    avatarHue: Number(row.avatar_hue),
    avatarId: row.avatar_id || 'human-trail',
    xp: Number(row.xp),
    chips: Number(row.chips ?? 500),
    interests: parseJsonList(row.interests),
    favoriteParks: parseJsonList(row.favorite_parks),
    notifyInterests: Number(row.notify_interests ?? 1) === 1,
    notifyFavorites: Number(row.notify_favorites ?? 1) === 1,
    notifyInterestScope: row.notify_interest_scope === 'all' ? 'all' : 'selected',
    arcadeWins: Number(row.arcade_wins ?? 0),
    arcadePlays: Number(row.arcade_plays ?? 0),
    volunteerPoints: Number(row.volunteer_points ?? 0),
    volunteerHours: Number(row.volunteer_hours ?? 0),
    guest: Number(row.is_guest) === 1,
    privacyShield: Number(row.privacy_shield) === 1,
    badges: badges.map((badge) => badge.badge_id),
  };
}

export async function awardBadge(userId: string, badgeId: string, xp: number): Promise<boolean> {
  const owned = await query<{ badge_id: string }>('SELECT badge_id FROM badges WHERE user_id = $1 AND badge_id = $2', [userId, badgeId]);
  if (owned.length) return false;
  await query(
    'INSERT INTO badges (user_id, badge_id, earned_at) VALUES ($1, $2, $3) ON CONFLICT (user_id, badge_id) DO NOTHING',
    [userId, badgeId, Date.now()],
  );
  await query('UPDATE users SET xp = xp + $1 WHERE id = $2', [xp, userId]);
  const people = await query<{ username: string | null; display_name: string }>(
    'SELECT username, display_name FROM users WHERE id = $1',
    [userId],
  );
  const person = people[0];
  if (person) {
    const { badgeById } = await import('../shared/badges');
    const { announcementHandle, badgeAnnouncementText } = await import('../shared/announce');
    const { announceGlobal } = await import('./announce');
    const badge = badgeById(badgeId);
    const handle = announcementHandle(person.username, person.display_name);
    await announceGlobal(badgeAnnouncementText(handle, badge?.name ?? badgeId, xp), {
      celebrateUserId: userId,
      celebrateName: person.display_name,
      badgeId,
      badgeName: badge?.name ?? badgeId,
      xp: String(xp),
    });
  }
  return true;
}
