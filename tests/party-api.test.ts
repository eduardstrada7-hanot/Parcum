import { describe, expect, it } from 'vitest';
import { startDatabase, query } from '../server/db.ts';
import { createParty, inviteToParty, listParties, partyMessages, postPartyMessage, respondToPartyInvite } from '../server/parties.ts';
import type { SessionUser } from '../server/auth.ts';

function user(id: string, username: string): SessionUser {
  return {
    id,
    username,
    email: null,
    displayName: username,
    archetype: 'Explorer',
    bio: '',
    avatarHue: 120,
    avatarId: 'human-trail',
    xp: 0,
    chips: 500,
    interests: [],
    favoriteParks: [],
    notifyInterests: true,
    notifyFavorites: true,
    notifyInterestScope: 'selected',
    arcadeWins: 0,
    arcadePlays: 0,
    volunteerPoints: 0,
    volunteerHours: 0,
    guest: false,
    privacyShield: true,
    badges: [],
  };
}

describe('party api persistence', () => {
  it('creates a party, invites a friend, accepts, and stores a party message', async () => {
    await startDatabase();
    const host = user(`host_${Date.now()}`, `host${Date.now()}`);
    const friend = user(`friend_${Date.now()}`, `friend${Date.now()}`);
    for (const person of [host, friend]) {
      await query(
        `INSERT INTO users (id, username, email, display_name, password_hash, password_salt, archetype, bio, avatar_hue, xp, is_guest, privacy_shield, created_at)
         VALUES ($1,$2,NULL,$3,NULL,NULL,'Explorer','',120,0,0,1,$4)`,
        [person.id, person.username, person.displayName, Date.now()],
      );
    }
    const party = await createParty(host, 'Rittenhouse Chess Crew');
    const invite = await inviteToParty(host, party.id, friend.username!);
    const waiting = await listParties(friend.id);
    expect(waiting.invites.some((item) => item.id === invite.inviteId)).toBe(true);
    await respondToPartyInvite(friend, party.id, invite.inviteId, true);
    const joined = await listParties(friend.id);
    expect(joined.parties.some((item) => item.id === party.id)).toBe(true);
    await postPartyMessage(friend, party.id, 'See you by the fountain');
    const messages = await partyMessages(host.id, party.id);
    expect(messages.some((message) => message.text === 'See you by the fountain')).toBe(true);
  });
});
