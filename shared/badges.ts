import type { BadgeDef } from './types.ts';

export const BADGES: BadgeDef[] = [
  {
    id: 'park-pioneer',
    name: 'Park Pioneer',
    description: 'Checked in to your first live park activity.',
  },
  {
    id: 'community-bard',
    name: 'Community Bard',
    description: 'Sent recognitions and kept a park chat singing.',
  },
  {
    id: 'dawn-mover',
    name: 'Dawn Mover',
    description: 'Joined a morning fitness or wellness circle.',
  },
  {
    id: 'verified-host',
    name: 'Verified Host',
    description: 'Hosted a public activity that others joined.',
  },
  {
    id: 'zk-guardian',
    name: 'ZK Guardian',
    description: 'Completed a Midnight privacy-shield check-in.',
  },
  {
    id: 'trail-cartographer',
    name: 'Trail Cartographer',
    description: 'Walked three different park worlds.',
  },
  {
    id: 'night-lantern',
    name: 'Night Lantern',
    description: 'Joined an evening live-music or art gathering.',
  },
];

export function badgeById(id: string): BadgeDef | undefined {
  return BADGES.find((badge) => badge.id === id);
}
