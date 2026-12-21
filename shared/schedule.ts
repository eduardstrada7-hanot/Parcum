export const LIVE_BEFORE_MS = 10 * 60_000;
export const LIVE_AFTER_MS = 5 * 60_000;

export interface TimedActivity {
  startsAt: number;
  endsAt: number;
  capacity: number;
  participants: string[];
}

export function isActivityLive(activity: Pick<TimedActivity, 'startsAt' | 'endsAt'>, now = Date.now()): boolean {
  return now >= activity.startsAt - LIVE_BEFORE_MS && now <= activity.endsAt + LIVE_AFTER_MS;
}

export function remainingSlots(activity: Pick<TimedActivity, 'capacity' | 'participants'>): number {
  return Math.max(0, activity.capacity - activity.participants.length);
}

export function canJoinActivity(activity: TimedActivity, userId?: string | null, now = Date.now()): { ok: boolean; reason?: string } {
  if (!isActivityLive(activity, now)) return { ok: false, reason: 'This activity is outside its live park window.' };
  if (userId && activity.participants.includes(userId)) return { ok: true };
  if (remainingSlots(activity) <= 0) return { ok: false, reason: 'This activity is full.' };
  return { ok: true };
}

export function slotsLabel(activity: Pick<TimedActivity, 'capacity' | 'participants'>): string {
  const open = remainingSlots(activity);
  return `${open} of ${activity.capacity} slots open`;
}
