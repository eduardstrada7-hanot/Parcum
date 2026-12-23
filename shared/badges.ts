import type { BadgeDef } from './types.ts';

export const BADGES: BadgeDef[] = [
  { id: 'first-host', name: 'Activity Host', description: 'Host your first park activity.', goal: 1, track: 'hosted', rarity: 'common', xp: 80 },
  { id: 'park-catalyst', name: 'Park Catalyst', description: 'Host 3 activities.', goal: 3, track: 'hosted', rarity: 'rare', xp: 25 },
  { id: 'community-architect', name: 'Community Architect', description: 'Host 10 activities.', goal: 10, track: 'hosted', rarity: 'epic', xp: 25 },
  { id: 'private-circle-host', name: 'Private Circle Host', description: 'Host a private invite-only activity.', goal: 1, track: 'privateHosted', rarity: 'rare', xp: 25 },
  { id: 'crowd-gatherer', name: 'Crowd Gatherer', description: 'Have 8 people check in across activities you hosted.', goal: 8, track: 'hostedCheckins', rarity: 'epic', xp: 25 },
  { id: 'first-park-visit', name: 'First Park Visit', description: 'Check in to your first live park activity.', goal: 1, track: 'checkins', rarity: 'common', xp: 25 },
  { id: 'first-footsteps', name: 'First Footsteps', description: 'Check in to your first activity.', goal: 1, track: 'checkins', rarity: 'common', xp: 25 },
  { id: 'park-regular', name: 'Park Regular', description: 'Check in to 3 activities.', goal: 3, track: 'checkins', rarity: 'rare', xp: 25 },
  { id: 'multi-park-nomad', name: 'Multi-Park Nomad', description: 'Check in across 3 different parks.', goal: 3, track: 'parks', rarity: 'rare', xp: 25 },
  { id: 'social-butterfly', name: 'Social Butterfly', description: 'Check in to 3 Social activities.', goal: 3, track: 'socialCheckins', rarity: 'rare', xp: 25 },
  { id: 'zk-guardian', name: 'Zero-Knowledge Guardian', description: 'Complete a privacy-shield park check-in.', goal: 1, track: 'zkCheckins', rarity: 'epic', xp: 70 },
  { id: 'park-pioneer', name: 'Park Pioneer', description: 'Checked in to your first live park activity.', goal: 1, track: 'checkins', rarity: 'common', xp: 55 },
  { id: 'community-bard', name: 'Community Bard', description: 'Sent recognitions and kept a park chat singing.', goal: 1, track: 'kudos', rarity: 'common', xp: 15 },
  { id: 'verified-host', name: 'Verified Host', description: 'Hosted an activity that others can join.', goal: 1, track: 'hosted', rarity: 'common', xp: 80 },
  { id: 'arcade-first-spin', name: 'Arcade First Spin', description: 'Played a virtual Park Arcade game.', goal: 1, track: 'arcadePlays', rarity: 'common', xp: 10 },
  { id: 'arcade-high-roller', name: 'Arcade High Roller', description: 'Won 5 Park Arcade rounds.', goal: 5, track: 'arcadeWins', rarity: 'epic', xp: 40 },
  { id: 'arcade-poker-ace', name: 'Park Poker Ace', description: 'Won a Texas Hold\'em hand in the Park Arcade.', goal: 1, rarity: 'rare', xp: 35 },
  { id: 'park-steward', name: 'Park Steward', description: 'Log your first park volunteering session.', goal: 1, track: 'volunteerSessions', rarity: 'rare', xp: 150 },
  { id: 'green-guardian', name: 'Green Guardian', description: 'Earn 200 volunteer points in the parks.', goal: 200, track: 'volunteerPoints', rarity: 'epic', xp: 80 },
  { id: 'earth-champion', name: 'Earth Champion', description: 'Earn 500 volunteer points in the parks.', goal: 500, track: 'volunteerPoints', rarity: 'legendary', xp: 120 },
  { id: 'park-tactician', name: 'Park Tactician', description: 'Win a 3D Park Chess match.', goal: 1, track: 'chessWins', rarity: 'rare', xp: 60 },
  { id: 'chess-grandmaster', name: 'Chess Grandmaster', description: 'Win 10 Park Chess matches.', goal: 10, track: 'chessWins', rarity: 'legendary', xp: 140 },
];

export function badgeById(id: string): BadgeDef | undefined {
  return BADGES.find((badge) => badge.id === id);
}

export interface RewardStats {
  hosted: number;
  privateHosted: number;
  hostedCheckins: number;
  checkins: number;
  parks: number;
  socialCheckins: number;
  zkCheckins: number;
  kudos: number;
  volunteerSessions: number;
  volunteerPoints: number;
  arcadeWins: number;
  arcadePlays: number;
  chessWins: number;
}

export function badgeProgress(badge: BadgeDef, stats: RewardStats): { current: number; goal: number } {
  const goal = badge.goal ?? 1;
  const current = badge.track ? stats[badge.track] : 0;
  return { current: Math.min(current, goal), goal };
}
