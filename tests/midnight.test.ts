import { beforeEach, describe, expect, it } from 'vitest';
import { PARKS } from '../shared/parks.ts';
import { verifyFinalizedTransaction } from '../shared/midnightTx.ts';
import { simulateAdmissionProof, simulateBadgeDisclosure, simulatePresenceProof } from '../src/lib/midnight/simulator.ts';
import { ensureDeviceIdentity, resetIdentityMemoryForTests } from '../src/lib/midnight/identity.ts';
import { bindFinalizedTransaction, requestSponsoredFee } from '../src/lib/midnight/transaction.ts';
import { proveParkPresence } from '../src/lib/midnight/adapter.ts';
import { resetSponsorMemoryForTests, sponsorFinalizedTransaction } from '../server/sponsor.ts';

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

describe('wallet-free midnight identity and sponsorship', () => {
  beforeEach(() => {
    resetIdentityMemoryForTests();
    resetSponsorMemoryForTests();
  });

  it('silently provisions a device identity without a wallet', async () => {
    const first = await ensureDeviceIdentity();
    const second = await ensureDeviceIdentity();
    expect(first.id).toBe(second.id);
    expect(first.publicKeyJwk).toContain('P-256');
    expect(first.passkeyId).toBeNull();
  });

  it('binds a local ZK proof into a finalized transaction', async () => {
    const park = PARKS[0];
    const proof = await simulatePresenceProof({
      parkId: park.id,
      lat: park.lat,
      lng: park.lng,
      bounds: park.bounds,
      deviceSecret: 'abc123',
      epoch: 1,
    });
    const tx = await bindFinalizedTransaction(proof);
    expect(tx.userHoldsNight).toBe(0);
    expect(tx.userHoldsDust).toBe(0);
    expect(tx.userTokenKinds).toEqual(['shielded', 'unshielded']);
    const verified = await verifyFinalizedTransaction(tx);
    expect(verified.ok).toBe(true);
  });

  it('sponsors a valid transaction and rejects a tampered payload', async () => {
    const park = PARKS[0];
    const proof = await simulatePresenceProof({
      parkId: park.id,
      lat: park.lat,
      lng: park.lng,
      bounds: park.bounds,
      deviceSecret: 'abc123',
      epoch: 1,
    });
    const tx = await bindFinalizedTransaction(proof);
    const receipt = await sponsorFinalizedTransaction(tx);
    expect(receipt.accepted).toBe(true);
    expect(receipt.userPaid).toBe(0);
    expect(receipt.tokenKindsToBalance).toEqual(['dust']);

    const tampered = { ...tx, disclosed: { ...tx.disclosed, parkId: 'forged-park' } };
    const rejected = await sponsorFinalizedTransaction(tampered);
    expect(rejected.accepted).toBe(false);
    expect(rejected.reason).toMatch(/binding|signature/i);
  });

  it('completes a wallet-free sponsored park check-in offline', async () => {
    const park = PARKS.find((item) => item.slug === 'rittenhouse-square') ?? PARKS[0];
    const sponsored = await proveParkPresence(
      {
        parkId: park.id,
        lat: park.lat,
        lng: park.lng,
        bounds: park.bounds,
        epoch: 1,
      },
      false,
    );
    expect(sponsored.proof.verified).toBe(true);
    expect(sponsored.receipt.accepted).toBe(true);
    expect(sponsored.receipt.userPaid).toBe(0);
    expect(sponsored.receipt.mode).toBe('offline-sponsor');
    const offline = await requestSponsoredFee(sponsored.transaction, false);
    expect(offline.accepted).toBe(true);
  });
});
