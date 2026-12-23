import { BADGES, badgeProgress, type RewardStats } from '../shared/badges';
import { awardBadge } from './auth';
import { query } from './db';

export async function loadRewardStats(userId: string): Promise<RewardStats> {
  const hosted = await query<{ count: number }>('SELECT COUNT(*) as count FROM activities WHERE host_id = $1 AND cancelled = 0', [userId]);
  const privateHosted = await query<{ count: number }>(
    "SELECT COUNT(*) as count FROM activities WHERE host_id = $1 AND visibility = 'private' AND cancelled = 0",
    [userId],
  );
  const hostedCheckins = await query<{ count: number }>(
    `SELECT COUNT(*) as count FROM checkins c JOIN activities a ON a.id = c.activity_id WHERE a.host_id = $1 AND c.user_id <> $1`,
    [userId],
  );
  const checkins = await query<{ count: number }>('SELECT COUNT(*) as count FROM checkins WHERE user_id = $1', [userId]);
  const parks = await query<{ count: number }>('SELECT COUNT(DISTINCT park_id) as count FROM checkins WHERE user_id = $1', [userId]);
  const social = await query<{ count: number }>(
    `SELECT COUNT(*) as count FROM checkins c JOIN activities a ON a.id = c.activity_id WHERE c.user_id = $1 AND a.category = 'Social'`,
    [userId],
  );
  const zk = await query<{ count: number }>('SELECT COUNT(*) as count FROM checkins WHERE user_id = $1 AND nullifier IS NOT NULL', [userId]);
  const kudos = await query<{ count: number }>('SELECT COUNT(*) as count FROM kudos WHERE from_user_id = $1', [userId]);
  const volunteerSessions = await query<{ count: number }>('SELECT COUNT(*) as count FROM volunteer_logs WHERE user_id = $1', [userId]);
  const volunteer = await query<{ volunteer_points: number; arcade_wins: number; arcade_plays: number }>(
    'SELECT volunteer_points, arcade_wins, arcade_plays FROM users WHERE id = $1',
    [userId],
  );
  const chess = await query<{ wins: number }>('SELECT wins FROM chess_ratings WHERE user_id = $1', [userId]);
  return {
    hosted: Number(hosted[0]?.count ?? 0),
    privateHosted: Number(privateHosted[0]?.count ?? 0),
    hostedCheckins: Number(hostedCheckins[0]?.count ?? 0),
    checkins: Number(checkins[0]?.count ?? 0),
    parks: Number(parks[0]?.count ?? 0),
    socialCheckins: Number(social[0]?.count ?? 0),
    zkCheckins: Number(zk[0]?.count ?? 0),
    kudos: Number(kudos[0]?.count ?? 0),
    volunteerSessions: Number(volunteerSessions[0]?.count ?? 0),
    volunteerPoints: Number(volunteer[0]?.volunteer_points ?? 0),
    arcadeWins: Number(volunteer[0]?.arcade_wins ?? 0),
    arcadePlays: Number(volunteer[0]?.arcade_plays ?? 0),
    chessWins: Number(chess[0]?.wins ?? 0),
  };
}

export async function evaluateRewards(userId: string): Promise<{ unlocked: string[]; stats: RewardStats }> {
  const stats = await loadRewardStats(userId);
  const owned = new Set((await query<{ badge_id: string }>('SELECT badge_id FROM badges WHERE user_id = $1', [userId])).map((row) => row.badge_id));
  const unlocked: string[] = [];
  for (const badge of BADGES) {
    const progress = badgeProgress(badge, stats);
    if (progress.current >= progress.goal && !owned.has(badge.id)) {
      await awardBadge(userId, badge.id, 25);
      unlocked.push(badge.id);
    }
  }
  return { unlocked, stats };
}

export async function rewardShowcase(userId: string) {
  const stats = await loadRewardStats(userId);
  const earned = await query<{ badge_id: string; earned_at: number }>('SELECT badge_id, earned_at FROM badges WHERE user_id = $1', [userId]);
  const earnedMap = new Map(earned.map((row) => [row.badge_id, Number(row.earned_at)]));
  return {
    stats,
    badges: BADGES.map((badge) => ({
      ...badge,
      unlocked: earnedMap.has(badge.id),
      earnedAt: earnedMap.get(badge.id) ?? null,
      progress: badgeProgress(badge, stats),
    })),
  };
}
