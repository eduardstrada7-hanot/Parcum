import { canCreateParty, canInviteToParty, canReadParty, canRespondToInvite, normalizePartyName } from '../shared/party';
import { newId, type SessionUser } from './auth';
import { query } from './db';

export interface PartySummary {
  id: string;
  name: string;
  hostId: string;
  members: Array<{ id: string; username: string | null; displayName: string }>;
}

export interface PartyInvite {
  id: string;
  partyId: string;
  partyName: string;
  fromName: string;
  status: string;
}

async function memberIds(partyId: string): Promise<string[]> {
  const rows = await query<{ user_id: string }>('SELECT user_id FROM party_members WHERE party_id = $1', [partyId]);
  return rows.map((row) => row.user_id);
}

export async function listParties(userId: string): Promise<{ parties: PartySummary[]; invites: PartyInvite[] }> {
  const memberships = await query<{ party_id: string }>('SELECT party_id FROM party_members WHERE user_id = $1', [userId]);
  const parties: PartySummary[] = [];
  for (const membership of memberships) {
    const party = (await query<{ id: string; name: string; host_id: string }>('SELECT id, name, host_id FROM parties WHERE id = $1', [membership.party_id]))[0];
    if (!party) continue;
    const members = await query<{ id: string; username: string | null; display_name: string }>(
      `SELECT u.id, u.username, u.display_name FROM party_members m JOIN users u ON u.id = m.user_id WHERE m.party_id = $1`,
      [party.id],
    );
    parties.push({
      id: party.id,
      name: party.name,
      hostId: party.host_id,
      members: members.map((member) => ({ id: member.id, username: member.username, displayName: member.display_name })),
    });
  }
  const invites = await query<{ id: string; party_id: string; status: string; party_name: string; from_name: string }>(
    `SELECT i.id, i.party_id, i.status, p.name as party_name, u.display_name as from_name
     FROM party_invites i JOIN parties p ON p.id = i.party_id JOIN users u ON u.id = i.from_user_id
     WHERE i.to_user_id = $1 AND i.status = 'pending' ORDER BY i.created_at DESC`,
    [userId],
  );
  return {
    parties,
    invites: invites.map((invite) => ({
      id: invite.id,
      partyId: invite.party_id,
      partyName: invite.party_name,
      fromName: invite.from_name,
      status: invite.status,
    })),
  };
}

export async function createParty(user: SessionUser, rawName: unknown): Promise<PartySummary> {
  const name = normalizePartyName(rawName);
  if (!canCreateParty(name)) throw new Error('Name the party with at least 3 characters.');
  const id = newId('party');
  await query('INSERT INTO parties (id, name, host_id, created_at) VALUES ($1,$2,$3,$4)', [id, name, user.id, Date.now()]);
  await query('INSERT INTO party_members (party_id, user_id, joined_at) VALUES ($1,$2,$3)', [id, user.id, Date.now()]);
  return { id, name, hostId: user.id, members: [{ id: user.id, username: user.username, displayName: user.displayName }] };
}

export async function inviteToParty(user: SessionUser, partyId: string, username: string): Promise<{ inviteId: string; toUserId: string; partyName: string }> {
  const members = await memberIds(partyId);
  const target = (await query<{ id: string }>('SELECT id FROM users WHERE username = $1', [username.replace(/^@/, '').toLowerCase()]))[0];
  const pending = target
    ? (await query('SELECT id FROM party_invites WHERE party_id = $1 AND to_user_id = $2 AND status = $3', [partyId, target.id, 'pending'])).length > 0
    : false;
  const check = canInviteToParty({
    actorIsMember: members.includes(user.id),
    targetUserId: target?.id ?? null,
    targetAlreadyMember: Boolean(target && members.includes(target.id)),
    pendingInvite: pending,
  });
  if (!check.ok || !target) throw new Error(check.reason ?? 'Could not send that invite.');
  const inviteId = newId('pinv');
  await query(
    'INSERT INTO party_invites (id, party_id, from_user_id, to_user_id, status, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
    [inviteId, partyId, user.id, target.id, 'pending', Date.now()],
  );
  const party = (await query<{ name: string }>('SELECT name FROM parties WHERE id = $1', [partyId]))[0];
  return { inviteId, toUserId: target.id, partyName: party?.name ?? 'Party' };
}

export async function respondToPartyInvite(user: SessionUser, partyId: string, inviteId: string, accept: boolean): Promise<void> {
  const invite = (await query<{ id: string; to_user_id: string; status: string; party_id: string }>(
    'SELECT id, to_user_id, status, party_id FROM party_invites WHERE id = $1 AND party_id = $2',
    [inviteId, partyId],
  ))[0];
  if (!invite || !canRespondToInvite({ inviteeId: invite.to_user_id, actorId: user.id, status: invite.status })) {
    throw new Error('That party invite is no longer waiting.');
  }
  await query('UPDATE party_invites SET status = $1 WHERE id = $2', [accept ? 'accepted' : 'declined', invite.id]);
  if (accept) {
    await query('INSERT INTO party_members (party_id, user_id, joined_at) VALUES ($1,$2,$3) ON CONFLICT (party_id, user_id) DO NOTHING', [
      partyId,
      user.id,
      Date.now(),
    ]);
  }
}

export async function partyMessages(userId: string, partyId: string) {
  const members = await memberIds(partyId);
  if (!canReadParty(members, userId)) throw new Error('Join the party to read this chat.');
  const rows = await query<Record<string, unknown>>(
    'SELECT * FROM party_messages WHERE party_id = $1 ORDER BY created_at DESC LIMIT 80',
    [partyId],
  );
  return rows.reverse().map((row) => ({
    id: String(row.id),
    partyId,
    authorId: String(row.author_id),
    authorName: String(row.author_name),
    text: String(row.text),
    kind: String(row.kind),
    ts: Number(row.created_at),
    meta: row.meta ? JSON.parse(String(row.meta)) : undefined,
  }));
}

export async function postPartyMessage(user: SessionUser, partyId: string, text: string, kind = 'text', meta?: Record<string, string>) {
  const members = await memberIds(partyId);
  if (!canReadParty(members, user.id)) throw new Error('Join the party to send a message.');
  const clean = text.trim().slice(0, 500);
  if (!clean) throw new Error('Write a message first.');
  const message = {
    id: newId('pmsg'),
    partyId,
    authorId: user.id,
    authorName: user.displayName,
    text: clean,
    kind,
    ts: Date.now(),
    meta,
  };
  await query(
    'INSERT INTO party_messages (id, party_id, author_id, author_name, text, kind, meta, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    [message.id, partyId, user.id, user.displayName, message.text, kind, meta ? JSON.stringify(meta) : null, message.ts],
  );
  return { message, members };
}

export async function leaveParty(userId: string, partyId: string): Promise<void> {
  await query('DELETE FROM party_members WHERE party_id = $1 AND user_id = $2', [partyId, userId]);
}

export async function partyMemberIds(partyId: string): Promise<string[]> {
  return memberIds(partyId);
}
