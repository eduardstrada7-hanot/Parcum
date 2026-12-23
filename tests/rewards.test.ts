import { describe, expect, it } from 'vitest';
import { BADGES, badgeProgress } from '../shared/badges.ts';

describe('rewards catalog', () => {
  it('includes host and check-in goals with progress', () => {
    expect(BADGES.some((badge) => badge.id === 'first-host')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'park-catalyst')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'community-architect')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'private-circle-host')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'crowd-gatherer')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'first-footsteps')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'park-regular')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'multi-park-nomad')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'social-butterfly')).toBe(true);
    expect(BADGES.some((badge) => badge.id === 'zk-guardian')).toBe(true);
    const regular = BADGES.find((badge) => badge.id === 'park-regular')!;
    expect(badgeProgress(regular, {
      hosted: 0,
      privateHosted: 0,
      hostedCheckins: 0,
      checkins: 1,
      parks: 1,
      socialCheckins: 0,
      zkCheckins: 0,
      kudos: 0,
      volunteerSessions: 0,
      volunteerPoints: 0,
      arcadeWins: 0,
      arcadePlays: 0,
      chessWins: 0,
    })).toEqual({ current: 1, goal: 3 });
  });
});
