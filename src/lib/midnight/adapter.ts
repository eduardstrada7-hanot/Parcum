import { connectLaceWallet, discoverMidnightWallets, findLaceWallet } from './lace.ts';
import { randomSecretHex } from './hash.ts';
import {
  simulateAdmissionProof,
  simulateBadgeDisclosure,
  simulatePresenceProof,
} from './simulator.ts';
import type {
  AdmissionProofInput,
  MidnightConnection,
  PresenceProofInput,
  ZkProofBundle,
} from './types.ts';

const SECRET_KEY = 'parcum.midnight.deviceSecret';
const EXPLORER_KEY = 'parcum.midnight.explorerSecret';

function readOrCreate(key: string): string {
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const next = randomSecretHex();
  localStorage.setItem(key, next);
  return next;
}

export function getDeviceSecret(): string {
  return readOrCreate(SECRET_KEY);
}

export function getExplorerSecret(): string {
  return readOrCreate(EXPLORER_KEY);
}

export function laceAvailable(): boolean {
  return Boolean(findLaceWallet());
}

export function listWallets() {
  return discoverMidnightWallets();
}

export async function connectMidnight(): Promise<MidnightConnection> {
  if (laceAvailable()) {
    const connected = await connectLaceWallet('preprod');
    return {
      mode: 'lace',
      networkId: connected.networkId,
      walletName: connected.walletName,
      unshieldedAddress: connected.unshieldedAddress,
    };
  }
  return {
    mode: 'simulator',
    networkId: 'undeployed',
    walletName: 'Parcum ZK Simulator',
    unshieldedAddress: null,
  };
}

export async function proveParkPresence(
  input: Omit<PresenceProofInput, 'deviceSecret'>,
  connection: MidnightConnection | null,
): Promise<ZkProofBundle> {
  const proof = await simulatePresenceProof({
    ...input,
    deviceSecret: getDeviceSecret(),
  });
  if (connection?.mode === 'lace') {
    return {
      ...proof,
      mode: 'lace',
      notes: [
        ...proof.notes,
        'Lace is connected. This build still verifies the Compact circuit locally, then can hand proving to the wallet when a compiled contract is deployed.',
      ],
    };
  }
  return proof;
}

export async function provePrivateAdmission(
  input: Omit<AdmissionProofInput, 'attendeeSecret'>,
): Promise<ZkProofBundle> {
  return simulateAdmissionProof({
    ...input,
    attendeeSecret: getExplorerSecret(),
  });
}

export async function discloseBadge(badgeId: string): Promise<ZkProofBundle> {
  return simulateBadgeDisclosure({
    badgeId,
    explorerSecret: getExplorerSecret(),
    salt: getDeviceSecret(),
  });
}
