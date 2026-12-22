import { avatarById, DEFAULT_AVATAR } from './avatars.ts';

export interface GuestMemory {
  name: string;
  avatarId: string;
}

export function normalizeGuestMemory(value: unknown): GuestMemory | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as { name?: unknown; avatarId?: unknown };
  const name = String(record.name ?? '').trim();
  if (!name) return null;
  return { name: name.slice(0, 40), avatarId: avatarById(String(record.avatarId ?? DEFAULT_AVATAR)).id };
}
