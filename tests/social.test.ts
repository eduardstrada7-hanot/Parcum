import { describe, expect, it } from 'vitest';
import { primaryFavoritePark, welcomeBackMessage } from '../shared/favorites.ts';
import { canCreateParty, canInviteToParty, canReadParty, canRespondToInvite, normalizePartyName } from '../shared/party.ts';

describe('favorite park routing', () => {
  const parks = [
    { id: 'rittenhouse-square', slug: 'rittenhouse-square', name: 'Rittenhouse Square' },
    { id: 'central-park', slug: 'central-park', name: 'Central Park' },
  ];

  it('chooses the first saved favorite park for the post-sign-in flight', () => {
    expect(primaryFavoritePark(['rittenhouse-square'], parks)?.name).toBe('Rittenhouse Square');
    expect(primaryFavoritePark([], parks)).toBeNull();
    expect(welcomeBackMessage('Rittenhouse Square')).toBe('Welcome back — taking you to Rittenhouse Square');
  });
});

describe('party rules', () => {
  it('creates a named party and blocks short names', () => {
    expect(canCreateParty('Rittenhouse Chess Crew')).toBe(true);
    expect(canCreateParty('Hi')).toBe(false);
    expect(normalizePartyName('  Sunday   Park Hangout ')).toBe('Sunday Park Hangout');
  });

  it('lets members invite a friend and rejects outsiders', () => {
    expect(canInviteToParty({ actorIsMember: true, targetUserId: 'friend', targetAlreadyMember: false, pendingInvite: false }).ok).toBe(true);
    expect(canInviteToParty({ actorIsMember: false, targetUserId: 'friend', targetAlreadyMember: false, pendingInvite: false }).ok).toBe(false);
    expect(canInviteToParty({ actorIsMember: true, targetUserId: 'friend', targetAlreadyMember: true, pendingInvite: false }).ok).toBe(false);
  });

  it('accepts an invite only for the invited explorer and keeps party chat members-only', () => {
    expect(canRespondToInvite({ inviteeId: 'friend', actorId: 'friend', status: 'pending' })).toBe(true);
    expect(canRespondToInvite({ inviteeId: 'friend', actorId: 'other', status: 'pending' })).toBe(false);
    expect(canReadParty(['host', 'friend'], 'friend')).toBe(true);
    expect(canReadParty(['host', 'friend'], 'stranger')).toBe(false);
  });
});
