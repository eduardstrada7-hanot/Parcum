export const ACTIVITY_INTERESTS = [
  'Yoga',
  'Live Music',
  'Art',
  'Fitness',
  'Games',
  'Nature',
  'Social',
  'Wellness',
  'Volunteering',
  'Arcade',
] as const;

export type ActivityInterest = (typeof ACTIVITY_INTERESTS)[number];

export function normalizeInterests(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : [];
  const allowed = new Set<string>(ACTIVITY_INTERESTS);
  return [...new Set(raw.map((item) => String(item)).filter((item) => allowed.has(item)))];
}

export function parseJsonList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item));
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}
