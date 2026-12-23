export const VOLUNTEER_TASKS = [
  'Park Cleanup',
  'Tree & Garden Care',
  'Trail Maintenance',
  'Community Event Helper',
] as const;

export type VolunteerTask = (typeof VOLUNTEER_TASKS)[number];

export const VOLUNTEER_POINTS_PER_HOUR = 40;
export const VOLUNTEER_MIN_HOURS = 0.5;
export const VOLUNTEER_MAX_HOURS = 8;
export const VOLUNTEER_DAILY_HOUR_CAP = 8;

export type VolunteerRank = 'Park Steward' | 'Green Guardian' | 'Earth Champion';

export function isVolunteerTask(value: unknown): value is VolunteerTask {
  return typeof value === 'string' && (VOLUNTEER_TASKS as readonly string[]).includes(value);
}

export function volunteerPointsForHours(hours: number): number {
  const clean = Math.min(VOLUNTEER_MAX_HOURS, Math.max(VOLUNTEER_MIN_HOURS, Number(hours) || 0));
  return Math.round(clean * VOLUNTEER_POINTS_PER_HOUR);
}

export function volunteerRank(points: number): VolunteerRank | null {
  if (points >= 500) return 'Earth Champion';
  if (points >= 200) return 'Green Guardian';
  if (points >= 40) return 'Park Steward';
  return null;
}

export function volunteerBadgeForPoints(points: number, sessions: number): string[] {
  const unlocked: string[] = [];
  if (sessions >= 1) unlocked.push('park-steward');
  if (points >= 200) unlocked.push('green-guardian');
  if (points >= 500) unlocked.push('earth-champion');
  return unlocked;
}
