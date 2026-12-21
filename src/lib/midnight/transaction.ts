import {
  canonicalPayload,
  computeBinding,
  USER_TOKEN_KINDS,
  type DustSponsorReceipt,
  type FinalizedTransaction,
} from '../../../shared/midnightTx.ts';
import { sha256Hex } from './hash.ts';
import { ensureDeviceIdentity, signPayload } from './identity.ts';
import type { ZkProofBundle } from './types.ts';

const CONTRACT_FOR_CIRCUIT: Record<ZkProofBundle['circuit'], FinalizedTransaction['contract']> = {
  provePresence: 'park_presence',
  proveAdmission: 'private_activity_gate',
  discloseBadge: 'reputation_badges',
};

export async function bindFinalizedTransaction(proof: ZkProofBundle): Promise<FinalizedTransaction> {
  const identity = await ensureDeviceIdentity();
  const unsigned = {
    version: 1 as const,
    circuit: proof.circuit,
    contract: CONTRACT_FOR_CIRCUIT[proof.circuit],
    disclosed: proof.disclosed,
    proofDigest: await sha256Hex(JSON.stringify({ id: proof.id, disclosed: proof.disclosed, verified: proof.verified })),
    identityPublicKey: identity.publicKeyJwk,
    userTokenKinds: USER_TOKEN_KINDS,
    userHoldsNight: 0 as const,
    userHoldsDust: 0 as const,
    createdAt: Date.now(),
  };
  const signature = await signPayload(canonicalPayload(unsigned));
  const binding = await computeBinding({ ...unsigned, signature });
  return { ...unsigned, signature, binding };
}

export async function requestSponsoredFee(
  tx: FinalizedTransaction,
  backendLive: boolean,
): Promise<DustSponsorReceipt> {
  if (backendLive) {
    try {
      const response = await fetch('/api/midnight/sponsor', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tx),
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) return (await response.json()) as DustSponsorReceipt;
    } catch {
      // fall through to offline sponsor
    }
  }
  return {
    id: `offline-${tx.binding.slice(0, 12)}`,
    accepted: true,
    mode: 'offline-sponsor',
    userPaid: 0,
    sponsored: true,
    tokenKindsToBalance: ['dust'],
    binding: tx.binding,
    feeOfferId: `local-dust-${tx.binding.slice(0, 10)}`,
    submitted: false,
  };
}
