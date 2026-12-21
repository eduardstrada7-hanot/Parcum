import type { BadgeDef } from './types.ts';

export const BADGES: BadgeDef[] = [
  { id: 'first-host', name: 'First Host', description: 'Host your first park activity.', goal: 1, track: 'hosted' },
  { id: 'park-catalyst', name: 'Park Catalyst', description: 'Host 3 activities.', goal: 3, track: 'hosted' },
  { id: 'community-architect', name: 'Community Architect', description: 'Host 10 activities.', goal: 10, track: 'hosted' },
  { id: 'private-circle-host', name: 'Private Circle Host', description: 'Host a private invite-only activity.', goal: 1, track: 'privateHosted' },
  { id: 'crowd-gatherer', name: 'Crowd Gatherer', description: 'Have 8 people check in across activities you hosted.', goal: 8, track: 'hostedCheckins' },
  { id: 'first-footsteps', name: 'First Footsteps', description: 'Check in to your first activity.', goal: 1, track: 'checkins' },
  { id: 'park-regular', name: 'Park Regular', description: 'Check in to 3 activities.', goal: 3, track: 'checkins' },
  { id: 'multi-park-nomad', name: 'Multi-Park Nomad', description: 'Check in across 3 different parks.', goal: 3, track: 'parks' },
  { id: 'social-butterfly', name: 'Social Butterfly', description: 'Check in to 3 Social activities.', goal: 3, track: 'socialCheckins' },
  { id: 'zk-guardian', name: 'Zero-Knowledge Guardian', description: 'Complete a privacy-shield park check-in.', goal: 1, track: 'zkCheckins' },
  { id: 'park-pioneer', name: 'Park Pioneer', description: 'Checked in to your first live park activity.', goal: 1, track: 'checkins' },
  { id: 'community-bard', name: 'Community Bard', description: 'Sent recognitions and kept a park chat singing.', goal: 1, track: 'kudos' },
  { id: 'verified-host', name: 'Verified Host', description: 'Hosted an activity that others can join.', goal: 1, track: 'hosted' },
  { id: 'arcade-first-spin', name: 'Arcade First Spin', description: 'Played a virtual Park Arcade game.', goal: 1 },
  { id: 'arcade-high-roller', name: 'Arcade High Roller', description: 'Won 5 Park Arcade rounds.', goal: 5 },
  { id: 'arcade-poker-ace', name: 'Park Poker Ace', description: 'Won a Texas Hold\'em hand in the Park Arcade.', goal: 1 },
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
}

export function badgeProgress(badge: BadgeDef, stats: RewardStats): { current: number; goal: number } {
  const goal = badge.goal ?? 1;
  const current = badge.track ? stats[badge.track] : 0;
  return { current: Math.min(current, goal), goal };
}
