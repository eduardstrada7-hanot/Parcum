import { latLngToE6, sha256Hex } from './hash.ts';
import type {
  AdmissionProofInput,
  BadgeProofInput,
  PresenceProofInput,
  ZkProofBundle,
} from './types.ts';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function simulatePresenceProof(input: PresenceProofInput): Promise<ZkProofBundle> {
  const { latE6, lngE6 } = latLngToE6(input.lat, input.lng);
  const south = latLngToE6(input.bounds.south, input.bounds.west);
  const north = latLngToE6(input.bounds.north, input.bounds.east);
  const inside =
    input.lat <= input.bounds.north &&
    input.lat >= input.bounds.south &&
    input.lng <= input.bounds.east &&
    input.lng >= input.bounds.west;

  const parkHash = await sha256Hex(`parcum:park:${input.parkId}`);
  const nullifier = await sha256Hex(
    `parcum:presence:nul:v1:${input.deviceSecret}:${parkHash}:${input.epoch}`,
  );

  return {
    id: uid('zkp'),
    circuit: 'provePresence',
    createdAt: Date.now(),
    verified: inside,
    mode: 'simulator',
    fields: [
      { label: 'Private GPS latitude', value: `${input.lat.toFixed(6)} (${latE6} e6)`, visibility: 'private-witness' },
      { label: 'Private GPS longitude', value: `${input.lng.toFixed(6)} (${lngE6} e6)`, visibility: 'private-witness' },
      { label: 'Device secret', value: `${input.deviceSecret.slice(0, 10)}…`, visibility: 'private-witness' },
      { label: 'Park geofence (public)', value: `${south.latE6}–${north.latE6} lat e6`, visibility: 'public-ledger' },
      { label: 'Disclosed park id', value: input.parkId, visibility: 'public-ledger' },
      { label: 'Disclosed nullifier', value: nullifier, visibility: 'public-ledger' },
      { label: 'Epoch', value: String(input.epoch), visibility: 'public-ledger' },
      { label: 'Circuit result', value: inside ? 'inside geofence' : 'outside geofence', visibility: 'proof' },
    ],
    disclosed: {
      parkId: input.parkId,
      nullifier,
      epoch: String(input.epoch),
    },
    notes: [
      'Witness coordinates never enter the public ledger.',
      'The nullifier awards loyalty once per epoch without tracking the path walked.',
      inside ? 'Simulator accepted the geofence asserts.' : 'Simulator rejected: witness is outside the park bounds.',
    ],
  };
}

export async function simulateAdmissionProof(input: AdmissionProofInput): Promise<ZkProofBundle> {
  const commitment = await sha256Hex(`parcum:invite:commit:v1:${input.expectedInviteCode}`);
  const opened = await sha256Hex(`parcum:invite:commit:v1:${input.inviteCode}`);
  const ok = commitment === opened;
  const nullifier = await sha256Hex(`parcum:admit:nul:v1:${input.attendeeSecret}:${input.activityId}`);
  return {
    id: uid('zka'),
    circuit: 'proveAdmission',
    createdAt: Date.now(),
    verified: ok,
    mode: 'simulator',
    fields: [
      { label: 'Invite secret', value: '••••••••', visibility: 'private-witness' },
      { label: 'Attendee secret', value: `${input.attendeeSecret.slice(0, 10)}…`, visibility: 'private-witness' },
      { label: 'Invite commitment', value: commitment, visibility: 'public-ledger' },
      { label: 'Admission nullifier', value: nullifier, visibility: 'public-ledger' },
      { label: 'Activity id', value: input.activityId, visibility: 'public-ledger' },
    ],
    disclosed: {
      activityId: input.activityId,
      nullifier,
    },
    notes: [
      'The invite code and social graph stay off-ledger.',
      ok ? 'Admission proof verified.' : 'Invite commitment did not open.',
    ],
  };
}

export async function simulateBadgeDisclosure(input: BadgeProofInput): Promise<ZkProofBundle> {
  const leaf = await sha256Hex(
    `parcum:badge:commit:v1:${input.explorerSecret}:${input.badgeId}:${input.salt}`,
  );
  const root = await sha256Hex(`parcum:badge:root:v1:${leaf}`);
  return {
    id: uid('zkb'),
    circuit: 'discloseBadge',
    createdAt: Date.now(),
    verified: true,
    mode: 'simulator',
    fields: [
      { label: 'Explorer secret', value: `${input.explorerSecret.slice(0, 10)}…`, visibility: 'private-witness' },
      { label: 'Badge salt', value: `${input.salt.slice(0, 10)}…`, visibility: 'private-witness' },
      { label: 'Committed leaf', value: leaf, visibility: 'private-witness' },
      { label: 'Badge root', value: root, visibility: 'public-ledger' },
      { label: 'Disclosed badge', value: input.badgeId, visibility: 'public-ledger' },
    ],
    disclosed: {
      badgeId: input.badgeId,
      badgeRoot: root,
    },
    notes: [
      'Full check-in history remains on-device.',
      'Only the chosen badge id is selectively disclosed.',
    ],
  };
}
