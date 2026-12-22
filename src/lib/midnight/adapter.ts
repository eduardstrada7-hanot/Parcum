import { ensureDeviceIdentity, getDeviceSecret, getExplorerSecret } from './identity.ts';
import {
  simulateAdmissionProof,
  simulateBadgeDisclosure,
  simulatePresenceProof,
} from './simulator.ts';
import { bindFinalizedTransaction, requestSponsoredFee } from './transaction.ts';
import type { DustSponsorReceipt, FinalizedTransaction } from '../../../shared/midnightTx.ts';
import type { AdmissionProofInput, PresenceProofInput, ZkProofBundle } from './types.ts';

export interface SponsoredProof {
  proof: ZkProofBundle;
  transaction: FinalizedTransaction;
  receipt: DustSponsorReceipt;
}

export async function provisionMidnightIdentity() {
  return ensureDeviceIdentity();
}

async function sponsorProof(proof: ZkProofBundle, backendLive: boolean): Promise<SponsoredProof> {
  const transaction = await bindFinalizedTransaction(proof);
  const receipt = await requestSponsoredFee(transaction, backendLive);
  return {
    proof: {
      ...proof,
      mode: 'device',
      receipt,
      notes: [
        ...proof.notes.filter((note) => !note.toLowerCase().includes('lace')),
        receipt.accepted
          ? 'Protected and free. Parcum sponsored the network fee.'
          : `Sponsorship declined: ${receipt.reason ?? 'unknown'}`,
      ],
    },
    transaction,
    receipt,
  };
}

export async function proveParkPresence(
  input: Omit<PresenceProofInput, 'deviceSecret'>,
  backendLive: boolean,
): Promise<SponsoredProof> {
  const proof = await simulatePresenceProof({
    ...input,
    deviceSecret: await getDeviceSecret(),
  });
  return sponsorProof(proof, backendLive);
}

export async function provePrivateAdmission(
  input: Omit<AdmissionProofInput, 'attendeeSecret'>,
  backendLive = false,
): Promise<SponsoredProof> {
  const proof = await simulateAdmissionProof({
    ...input,
    attendeeSecret: await getExplorerSecret(),
  });
  return sponsorProof(proof, backendLive);
}

export async function discloseBadge(badgeId: string, backendLive = false): Promise<SponsoredProof> {
  const proof = await simulateBadgeDisclosure({
    badgeId,
    explorerSecret: await getExplorerSecret(),
    salt: await getDeviceSecret(),
  });
  return sponsorProof(proof, backendLive);
}
