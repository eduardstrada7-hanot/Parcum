export function normalizePartyName(value: unknown): string {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
}

export function canCreateParty(name: string): boolean {
  return normalizePartyName(name).length >= 3;
}

export function canInviteToParty(input: {
  actorIsMember: boolean;
  targetUserId: string | null;
  targetAlreadyMember: boolean;
  pendingInvite: boolean;
}): { ok: boolean; reason?: string } {
  if (!input.actorIsMember) return { ok: false, reason: 'Only party members can invite friends.' };
  if (!input.targetUserId) return { ok: false, reason: 'No explorer matched that username.' };
  if (input.targetAlreadyMember) return { ok: false, reason: 'That explorer is already in the party.' };
  if (input.pendingInvite) return { ok: false, reason: 'That invite is already waiting.' };
  return { ok: true };
}

export function canRespondToInvite(input: { inviteeId: string; actorId: string; status: string }): boolean {
  return input.status === 'pending' && input.inviteeId === input.actorId;
}

export function canReadParty(memberIds: string[], userId: string | null): boolean {
  return Boolean(userId && memberIds.includes(userId));
}
