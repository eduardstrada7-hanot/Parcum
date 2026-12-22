import { describe, expect, it } from 'vitest';
import { AVATARS, avatarsIn, avatarSvg } from '../shared/avatars.ts';
import { citiesForParks, parksInCity } from '../shared/cities.ts';
import { activityMatchesPrefs } from '../shared/notify.ts';
import { evaluateBest, freshDeck } from '../shared/arcade/poker.ts';
import { rouletteOdds, settleRoulette } from '../shared/arcade/roulette.ts';
import { playSlots, scoreSlots } from '../shared/arcade/slots.ts';
import { refillChips, settleArcade } from '../shared/arcade/settle.ts';
import { canJoinActivity, isActivityLive, remainingSlots } from '../shared/schedule.ts';
import { normalizeGuestMemory } from '../shared/guestMemory.ts';
import { seededActivities } from '../src/data/seed.ts';
import { PARKS } from '../shared/parks.ts';

const parks = [
  { city: 'Philadelphia', state: 'PA', lat: 39.94, lng: -75.17 },
  { city: 'Philadelphia', state: 'PA', lat: 39.97, lng: -75.19 },
  { city: 'Pittsburgh', state: 'PA', lat: 40.44, lng: -79.99 },
  { city: 'Austin', state: 'TX', lat: 30.27, lng: -97.77 },
];

describe('city filtering', () => {
  it('lists cities with parks in a state and filters to one city', () => {
    const cities = citiesForParks(parks, 'PA');
    expect(cities.map((city) => city.city)).toEqual(['Philadelphia', 'Pittsburgh']);
    expect(cities[0].count).toBe(2);
    expect(parksInCity(parks, 'Philadelphia', 'PA')).toHaveLength(2);
  });
});

describe('avatar catalog', () => {
  it('includes 35 illustrated characters across four tabs', () => {
    expect(AVATARS).toHaveLength(35);
    expect(avatarsIn('human')).toHaveLength(7);
    expect(avatarsIn('alien')).toHaveLength(7);
    expect(avatarsIn('robot')).toHaveLength(1);
    expect(avatarsIn('animal')).toHaveLength(20);
    expect(avatarSvg('animal-fox')).toContain('<svg');
    expect(new Set(AVATARS.map((avatar) => avatar.id)).size).toBe(35);
  });
});

describe('notification matching', () => {
  const activity = {
    id: 'act-1',
    parkId: 'rittenhouse-square',
    parkSlug: 'rittenhouse-square',
    title: 'Sunrise yoga',
    category: 'Yoga',
    hostId: 'host',
    visibility: 'public',
  };

  it('matches favorite parks and selected interests', () => {
    expect(activityMatchesPrefs({
      interests: ['Yoga'],
      favoriteParks: [],
      notifyInterests: true,
      notifyFavorites: true,
      interestScope: 'selected',
    }, activity)).toEqual({ match: true, reason: 'interest' });

    expect(activityMatchesPrefs({
      interests: [],
      favoriteParks: ['rittenhouse-square'],
      notifyInterests: false,
      notifyFavorites: true,
      interestScope: 'selected',
    }, activity)).toEqual({ match: true, reason: 'favorite' });

    expect(activityMatchesPrefs({
      interests: ['Art'],
      favoriteParks: [],
      notifyInterests: true,
      notifyFavorites: true,
      interestScope: 'selected',
    }, activity).match).toBe(false);
  });
});

describe('poker evaluator', () => {
  it('ranks a royal flush above a pair', () => {
    const royal = evaluateBest([
      { rank: 14, suit: 's' },
      { rank: 13, suit: 's' },
      { rank: 12, suit: 's' },
      { rank: 11, suit: 's' },
      { rank: 10, suit: 's' },
      { rank: 2, suit: 'h' },
      { rank: 3, suit: 'd' },
    ]);
    const pair = evaluateBest([
      { rank: 9, suit: 's' },
      { rank: 9, suit: 'h' },
      { rank: 4, suit: 'd' },
      { rank: 7, suit: 'c' },
      { rank: 2, suit: 's' },
      { rank: 3, suit: 'h' },
      { rank: 8, suit: 'd' },
    ]);
    expect(royal.name).toBe('Royal Flush');
    expect(pair.name).toBe('Pair');
    expect(royal.rank).toBeGreaterThan(pair.rank);
    expect(freshDeck()).toHaveLength(52);
  });
});

describe('roulette payouts', () => {
  it('pays straight, color, and dozen odds', () => {
    expect(rouletteOdds('straight')).toBe(35);
    expect(rouletteOdds('dozen1')).toBe(2);
    const straight = settleRoulette(17, [{ kind: 'straight', value: 17, amount: 10 }]);
    expect(straight.payout).toBe(360);
    const red = settleRoulette(1, [{ kind: 'red', amount: 10 }]);
    expect(red.payout).toBe(20);
    const miss = settleRoulette(0, [{ kind: 'red', amount: 10 }]);
    expect(miss.payout).toBe(0);
  });
});

describe('arcade persistence math', () => {
  it('settles chips and XP and refills an empty wallet', () => {
    const settled = settleArcade({ chips: 500, xp: 40, bet: 10, payout: 40, xpGain: 22 });
    expect(settled.chips).toBe(530);
    expect(settled.xp).toBe(62);
    const slots = playSlots(10, () => 0);
    expect(slots.grid).toHaveLength(3);
    expect(scoreSlots([['seven', 'seven', 'seven'], ['oak', 'oak', 'oak'], ['lantern', 'clover', 'crown']], 10).payout).toBeGreaterThan(0);
    expect(refillChips(0, 0, 10).chips).toBe(250);
  });
});

describe('activity live window and slots', () => {
  const start = 1_700_000_000_000;
  const activity = { startsAt: start, endsAt: start + 60 * 60_000, capacity: 10, participants: ['a', 'b', 'c'] };

  it('is live from 10 minutes before start until 5 minutes after end', () => {
    expect(isActivityLive(activity, start - 10 * 60_000)).toBe(true);
    expect(isActivityLive(activity, start - 10 * 60_000 - 1)).toBe(false);
    expect(isActivityLive(activity, start + 65 * 60_000)).toBe(true);
    expect(isActivityLive(activity, start + 65 * 60_000 + 1)).toBe(false);
  });

  it('blocks joins when no slots remain', () => {
    expect(remainingSlots(activity)).toBe(7);
    const full = { ...activity, participants: Array.from({ length: 10 }, (_, i) => `p${i}`) };
    expect(canJoinActivity(full, 'new', start).ok).toBe(false);
    expect(canJoinActivity(full, 'p1', start).ok).toBe(true);
  });

  it('seeds activities inside the live window around now', () => {
    const now = Date.now();
    const seeded = seededActivities(PARKS.slice(0, 2), now);
    expect(seeded.some((item) => isActivityLive(item, now))).toBe(true);
  });
});

describe('guest character persistence', () => {
  it('restores a saved guest name and character id', () => {
    expect(normalizeGuestMemory({ name: 'Maple Fox', avatarId: 'animal-fox' })).toEqual({
      name: 'Maple Fox',
      avatarId: 'animal-fox',
    });
    expect(normalizeGuestMemory({ name: '  ', avatarId: 'animal-fox' })).toBeNull();
  });
});
