import { activityMatchesPrefs, type NotifyActivity } from '../shared/notify';
import { parseJsonList } from '../shared/interests';
import { newId } from './auth';
import { query } from './db';

export interface StoredNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  parkSlug: string | null;
  activityId: string | null;
  read: boolean;
  createdAt: number;
}

function mapNotification(row: Record<string, unknown>): StoredNotification {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    type: String(row.type),
    title: String(row.title),
    body: String(row.body),
    parkSlug: row.park_slug ? String(row.park_slug) : null,
    activityId: row.activity_id ? String(row.activity_id) : null,
    read: Number(row.read) === 1,
    createdAt: Number(row.created_at),
  };
}

export async function listNotifications(userId: string): Promise<StoredNotification[]> {
  const rows = await query<Record<string, unknown>>(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40',
    [userId],
  );
  return rows.map(mapNotification);
}

export async function markNotificationsRead(userId: string, id?: string): Promise<void> {
  if (id) {
    await query('UPDATE notifications SET read = 1 WHERE user_id = $1 AND id = $2', [userId, id]);
    return;
  }
  await query('UPDATE notifications SET read = 1 WHERE user_id = $1', [userId]);
}

export async function notifyMatchingUsers(
  activity: NotifyActivity,
  park: { id: string; slug: string; name: string; city: string; state: string },
): Promise<StoredNotification[]> {
  if (activity.visibility === 'private') return [];
  const users = await query<{
    id: string;
    interests: string;
    favorite_parks: string;
    notify_interests: number;
    notify_favorites: number;
    notify_interest_scope: string;
  }>('SELECT id, interests, favorite_parks, notify_interests, notify_favorites, notify_interest_scope FROM users WHERE id <> $1', [
    activity.hostId,
  ]);
  const created: StoredNotification[] = [];
  for (const user of users) {
    const match = activityMatchesPrefs(
      {
        interests: parseJsonList(user.interests),
        favoriteParks: parseJsonList(user.favorite_parks),
        notifyInterests: Number(user.notify_interests) === 1,
        notifyFavorites: Number(user.notify_favorites) === 1,
        interestScope: user.notify_interest_scope === 'all' ? 'all' : 'selected',
      },
      { ...activity, parkSlug: park.slug },
    );
    if (!match.match) continue;
    const note: StoredNotification = {
      id: newId('note'),
      userId: user.id,
      type: match.reason ?? 'activity',
      title: match.reason === 'favorite' ? `New activity in ${park.name}` : `${activity.category} nearby`,
      body: `${activity.title} · ${park.name}, ${park.city}`,
      parkSlug: park.slug,
      activityId: activity.id,
      read: false,
      createdAt: Date.now(),
    };
    await query(
      `INSERT INTO notifications (id, user_id, type, title, body, park_slug, activity_id, read, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,0,$8)`,
      [note.id, note.userId, note.type, note.title, note.body, note.parkSlug, note.activityId, note.createdAt],
    );
    created.push(note);
  }
  return created;
}
