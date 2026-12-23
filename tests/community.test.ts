import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { badgeAnnouncementText, volunteerAnnouncementText } from '../shared/announce.ts';
import { applyPokerAction, handStrengthLabel, startPokerHand } from '../shared/arcade/poker.ts';
import { ROULETTE_WHEEL, roulettePocketAngle, settleRoulette, spinRoulette } from '../shared/arcade/roulette.ts';
import { playSlots, scoreSlots } from '../shared/arcade/slots.ts';
import { volunteerBadgeForPoints, volunteerPointsForHours, volunteerRank } from '../shared/volunteer.ts';
import { awardBadge } from '../server/auth.ts';
import { query, startDatabase } from '../server/db.ts';
import { logVolunteerSession, volunteerStats } from '../server/volunteer.ts';
import { PARKS } from '../shared/parks.ts';

describe('volunteering points and ranks', () => {
  it('awards 40 points per hour and unlocks steward ranks', () => {
    expect(volunteerPointsForHours(1)).toBe(40);
    expect(volunteerPointsForHours(3)).toBe(120);
    expect(volunteerRank(0)).toBeNull();
    expect(volunteerRank(40)).toBe('Park Steward');
    expect(volunteerRank(200)).toBe('Green Guardian');
    expect(volunteerRank(500)).toBe('Earth Champion');
    expect(volunteerBadgeForPoints(40, 1)).toEqual(['park-steward']);
    expect(volunteerBadgeForPoints(200, 2)).toEqual(['park-steward', 'green-guardian']);
  });
});

describe('arcade rules', () => {
  it('keeps a 37-pocket European wheel and pays roulette bets', () => {
    expect(ROULETTE_WHEEL).toHaveLength(37);
    expect(roulettePocketAngle(0)).toBeCloseTo(Math.PI / 37);
    expect(new Set(ROULETTE_WHEEL).size).toBe(37);
    expect(spinRoulette(() => 0)).toBe(0);
    expect(settleRoulette(17, [{ kind: 'straight', value: 17, amount: 10 }]).payout).toBe(360);
  });

  it('scores slots and describes poker strength', () => {
    expect(playSlots(10, () => 0).grid).toHaveLength(3);
    expect(scoreSlots([['seven', 'seven', 'seven'], ['oak', 'lantern', 'crown'], ['clover', 'fountain', 'diamond']], 10).payout).toBeGreaterThan(0);
    expect(handStrengthLabel([{ rank: 14, suit: 's' }, { rank: 14, suit: 'h' }], [])).toBe('Pocket pair');
    const hand = startPokerHand({ id: 'hand-test', seats: 2, buyIn: 80, playerName: 'You', rng: () => 0.2 });
    applyPokerAction(hand, 'allin');
    expect(hand.log.some((line) => line.includes('all-in'))).toBe(true);
  });
});

describe('global chat announcements', () => {
  const userId = `test-vol-${Date.now()}`;

  beforeAll(async () => {
    await startDatabase();
    await query(
      `INSERT INTO users (id, username, email, display_name, archetype, bio, avatar_hue, xp, is_guest, privacy_shield, created_at)
       VALUES ($1, $2, $3, $4, 'Explorer', '', 142, 0, 0, 1, $5)`,
      [userId, `steward${Date.now()}`, `${userId}@parcum.test`, 'Park Tester', Date.now()],
    );
  });

  afterAll(async () => {
    await query('DELETE FROM messages WHERE author_id = $1 OR meta LIKE $2', ['system', `%${userId}%`]);
    await query('DELETE FROM volunteer_logs WHERE user_id = $1', [userId]);
    await query('DELETE FROM badges WHERE user_id = $1', [userId]);
    await query('DELETE FROM users WHERE id = $1', [userId]);
  });

  it('persists badge and volunteer announcements in global chat', async () => {
    expect(badgeAnnouncementText('mira', 'Park Steward', 150)).toContain('Park Steward');
    expect(volunteerAnnouncementText('mira', 'Park Cleanup', 'Rittenhouse Square', 120)).toContain('Volunteer Pts');
    const awarded = await awardBadge(userId, 'social-butterfly', 25);
    expect(awarded).toBe(true);
    const again = await awardBadge(userId, 'social-butterfly', 25);
    expect(again).toBe(false);
    const park = PARKS[0];
    const result = await logVolunteerSession(
      {
        id: userId,
        username: 'steward',
        email: null,
        displayName: 'Park Tester',
        archetype: 'Explorer',
        bio: '',
        avatarHue: 142,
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
      },
      { parkId: park.id, parkName: park.name, taskType: 'Park Cleanup', hours: 1 },
    );
    expect(result.points).toBe(40);
    expect(result.newlyUnlocked).toContain('park-steward');
    const stats = await volunteerStats(userId);
    expect(stats.points).toBe(40);
    expect(stats.rank).toBe('Park Steward');
    const announcements = await query<{ kind: string; text: string; channel: string }>(
      "SELECT kind, text, channel FROM messages WHERE channel = 'global' AND kind = 'announcement' AND meta LIKE $1",
      [`%${userId}%`],
    );
    expect(announcements.length).toBeGreaterThanOrEqual(2);
    expect(announcements.some((row) => row.text.includes('Social Butterfly'))).toBe(true);
    expect(announcements.some((row) => row.text.includes('Park Cleanup'))).toBe(true);
  });
});
