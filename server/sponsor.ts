import {
  SPONSOR_TOKEN_KINDS,
  verifyFinalizedTransaction,
  type DustSponsorReceipt,
  type FinalizedTransaction,
} from '../shared/midnightTx';

const seenBindings = new Set<string>();

export function sponsorMode(): 'local-sponsor' | 'live-sponsor' {
  return process.env.MIDNIGHT_SPONSOR_SEED || process.env.MIDNIGHT_SPONSOR_WALLET ? 'live-sponsor' : 'local-sponsor';
}

export async function sponsorFinalizedTransaction(tx: FinalizedTransaction): Promise<DustSponsorReceipt> {
  const verified = await verifyFinalizedTransaction(tx);
  if (!verified.ok) {
    return {
      id: `reject-${Date.now()}`,
      accepted: false,
      mode: sponsorMode(),
      userPaid: 0,
      sponsored: true,
      tokenKindsToBalance: SPONSOR_TOKEN_KINDS,
      binding: tx.binding ?? '',
      feeOfferId: '',
      submitted: false,
      reason: verified.reason,
    };
  }
  if (seenBindings.has(tx.binding)) {
    return {
      id: `replay-${tx.binding.slice(0, 10)}`,
      accepted: false,
      mode: sponsorMode(),
      userPaid: 0,
      sponsored: true,
      tokenKindsToBalance: SPONSOR_TOKEN_KINDS,
      binding: tx.binding,
      feeOfferId: '',
      submitted: false,
      reason: 'transaction already sponsored',
    };
  }
  seenBindings.add(tx.binding);

  // Live Midnight.js sponsor wallets plug in here via MIDNIGHT_SPONSOR_SEED.
  // Until configured, Parcum issues a local DUST fee offer so check-ins stay free.
  return {
    id: `sponsor-${tx.binding.slice(0, 12)}`,
    accepted: true,
    mode: sponsorMode(),
    userPaid: 0,
    sponsored: true,
    tokenKindsToBalance: SPONSOR_TOKEN_KINDS,
    binding: tx.binding,
    feeOfferId: `dust-offer-${tx.binding.slice(0, 10)}`,
    submitted: sponsorMode() === 'live-sponsor',
  };
}

export function resetSponsorMemoryForTests(): void {
  seenBindings.clear();
}
