import { describe, expect, it } from 'vitest';
import { PARKS } from '../shared/parks.ts';
import { simulateAdmissionProof, simulateBadgeDisclosure, simulatePresenceProof } from '../src/lib/midnight/simulator.ts';

describe('midnight simulator', () => {
  it('accepts a witness inside the park geofence and hides coordinates from disclosed state', async () => {
    const park = PARKS[0];
    const proof = await simulatePresenceProof({
      parkId: park.id,
      lat: park.lat,
      lng: park.lng,
      bounds: park.bounds,
      deviceSecret: 'abc123',
      epoch: 1,
    });
    expect(proof.verified).toBe(true);
    expect(proof.disclosed.parkId).toBe(park.id);
    expect(proof.disclosed.nullifier).toHaveLength(64);
    expect(JSON.stringify(proof.disclosed)).not.toContain(String(park.lat));
  });

  it('rejects a witness outside the geofence', async () => {
    const park = PARKS[0];
    const proof = await simulatePresenceProof({
      parkId: park.id,
      lat: 0,
      lng: 0,
      bounds: park.bounds,
      deviceSecret: 'abc123',
      epoch: 1,
    });
    expect(proof.verified).toBe(false);
  });

  it('opens a matching invite commitment', async () => {
    const proof = await simulateAdmissionProof({
      activityId: 'act-1',
      inviteCode: 'PARC-NY-1234',
      expectedInviteCode: 'PARC-NY-1234',
      attendeeSecret: 'secret',
    });
    expect(proof.verified).toBe(true);
  });

  it('selectively discloses a badge id', async () => {
    const proof = await simulateBadgeDisclosure({
      badgeId: 'zk-guardian',
      explorerSecret: 'explorer',
      salt: 'salt',
    });
    expect(proof.disclosed.badgeId).toBe('zk-guardian');
    expect(proof.verified).toBe(true);
  });
});
