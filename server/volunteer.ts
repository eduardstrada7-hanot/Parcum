import { announcementHandle, volunteerAnnouncementText } from '../shared/announce';
import { badgeById } from '../shared/badges';
import { catalogParks, parkById, parkBySlug } from '../shared/parks';
import {
  VOLUNTEER_DAILY_HOUR_CAP,
  VOLUNTEER_MAX_HOURS,
  VOLUNTEER_MIN_HOURS,
  isVolunteerTask,
  volunteerBadgeForPoints,
  volunteerPointsForHours,
  volunteerRank,
} from '../shared/volunteer';
import { announceGlobal } from './announce';
import { awardBadge, newId, type SessionUser } from './auth';
import { query } from './db';

export interface VolunteerLog {
  id: string;
  parkId: string;
  parkName: string;
  taskType: string;
  hours: number;
  points: number;
  createdAt: number;
}

export async function volunteerStats(userId: string) {
  const user = await query<{ volunteer_points: number; volunteer_hours: number }>(
    'SELECT volunteer_points, volunteer_hours FROM users WHERE id = $1',
    [userId],
  );
  const logs = await query<{
    id: string;
    park_id: string;
    park_name: string;
    task_type: string;
    hours: number;
    points: number;
    created_at: number;
  }>('SELECT id, park_id, park_name, task_type, hours, points, created_at FROM volunteer_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 12', [userId]);
  const points = Number(user[0]?.volunteer_points ?? 0);
  const hours = Number(user[0]?.volunteer_hours ?? 0);
  return {
    points,
    hours,
    rank: volunteerRank(points),
    logs: logs.map((row) => ({
      id: row.id,
      parkId: row.park_id,
      parkName: row.park_name,
      taskType: row.task_type,
      hours: Number(row.hours),
      points: Number(row.points),
      createdAt: Number(row.created_at),
    })),
  };
}

export async function logVolunteerSession(
  user: SessionUser,
  input: { parkId?: string; parkName?: string; taskType?: string; hours?: number },
) {
  const parkId = String(input.parkId ?? '').trim().slice(0, 80);
  const listed = parkById(parkId) ?? parkBySlug(parkId) ?? catalogParks().find((item) => item.id === parkId || item.slug === parkId);
  const fallbackName = String(input.parkName ?? '').trim().slice(0, 80);
  const park = listed ?? (parkId && fallbackName ? { id: parkId, name: fallbackName } : null);
  if (!park) throw new Error('Choose a park for this volunteer session.');
  if (!isVolunteerTask(input.taskType)) throw new Error('Choose a volunteer task.');
  const hours = Number(input.hours);
  if (!Number.isFinite(hours) || hours < VOLUNTEER_MIN_HOURS || hours > VOLUNTEER_MAX_HOURS) {
    throw new Error('Log between 0.5 and 8 volunteer hours.');
  }
  const dayStart = Date.now() - 24 * 60 * 60 * 1000;
  const recent = await query<{ hours: number }>(
    'SELECT hours FROM volunteer_logs WHERE user_id = $1 AND created_at >= $2',
    [user.id, dayStart],
  );
  const used = recent.reduce((sum, row) => sum + Number(row.hours), 0);
  if (used + hours > VOLUNTEER_DAILY_HOUR_CAP) {
    throw new Error('You can log up to 8 volunteer hours in a day.');
  }
  const points = volunteerPointsForHours(hours);
  const id = newId('vol');
  await query(
    'INSERT INTO volunteer_logs (id, user_id, park_id, park_name, task_type, hours, points, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    [id, user.id, park.id, park.name, input.taskType, hours, points, Date.now()],
  );
  await query(
    'UPDATE users SET volunteer_points = volunteer_points + $1, volunteer_hours = volunteer_hours + $2, xp = xp + $3 WHERE id = $4',
    [points, hours, Math.round(points / 2), user.id],
  );
  const stats = await volunteerStats(user.id);
  const sessions = await query<{ count: number }>('SELECT COUNT(*) as count FROM volunteer_logs WHERE user_id = $1', [user.id]);
  const unlocked = volunteerBadgeForPoints(stats.points, Number(sessions[0]?.count ?? 0));
  const newlyUnlocked: string[] = [];
  for (const badgeId of unlocked) {
    const badge = badgeById(badgeId);
    const awarded = await awardBadge(user.id, badgeId, badge?.xp ?? 40);
    if (awarded) newlyUnlocked.push(badgeId);
  }
  const handle = announcementHandle(user.username, user.displayName);
  const announcement = await announceGlobal(volunteerAnnouncementText(handle, input.taskType, park.name, points), {
    celebrateUserId: user.id,
    celebrateName: user.displayName,
    taskType: input.taskType,
    parkName: park.name,
    volunteerPoints: String(points),
  });
  return { stats, points, hours, newlyUnlocked, announcement, userXpGain: Math.round(points / 2) };
}
