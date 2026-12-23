import { randomBytes } from 'node:crypto';
import type { ChatMessage } from '../shared/types';
import { query } from './db';

type ChatBroadcaster = (message: ChatMessage) => void;

let broadcastChat: ChatBroadcaster | null = null;

export function setChatBroadcaster(fn: ChatBroadcaster): void {
  broadcastChat = fn;
}

export async function announceGlobal(text: string, meta: Record<string, string>): Promise<ChatMessage> {
  const message: ChatMessage = {
    id: `ann-${Date.now()}-${randomBytes(3).toString('hex')}`,
    channel: 'global',
    authorId: 'system',
    authorName: 'Parcum',
    text: text.slice(0, 500),
    kind: 'announcement',
    ts: Date.now(),
    meta,
  };
  await query(
    'INSERT INTO messages (id, channel, author_id, author_name, text, kind, meta, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    [message.id, message.channel, message.authorId, message.authorName, message.text, message.kind, JSON.stringify(meta), message.ts],
  );
  broadcastChat?.(message);
  return message;
}

export async function volunteerRanksFor(userIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(userIds.filter((id) => id && id !== 'system'))];
  const ranks = new Map<string, string>();
  if (!unique.length) return ranks;
  const placeholders = unique.map((_, index) => `$${index + 1}`).join(', ');
  const rows = await query<{ id: string; volunteer_points: number }>(
    `SELECT id, volunteer_points FROM users WHERE id IN (${placeholders})`,
    unique,
  );
  const { volunteerRank } = await import('../shared/volunteer');
  for (const row of rows) {
    const rank = volunteerRank(Number(row.volunteer_points ?? 0));
    if (rank) ranks.set(row.id, rank);
  }
  return ranks;
}

export function withVolunteerMeta<T extends { authorId: string; meta?: Record<string, string> }>(
  message: T,
  ranks: Map<string, string>,
): T {
  const rank = ranks.get(message.authorId);
  if (!rank) return message;
  return { ...message, meta: { ...(message.meta ?? {}), volunteerRank: rank } };
}
