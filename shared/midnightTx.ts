export type TokenKind = 'shielded' | 'unshielded' | 'dust';

interface JsonWebKeyLike {
  kty?: string;
  crv?: string;
  x?: string;
  y?: string;
  [key: string]: unknown;
}

export const USER_TOKEN_KINDS: TokenKind[] = ['shielded', 'unshielded'];
export const SPONSOR_TOKEN_KINDS: TokenKind[] = ['dust'];

export interface FinalizedTransaction {
  version: 1;
  circuit: 'provePresence' | 'proveAdmission' | 'discloseBadge';
  contract: 'park_presence' | 'private_activity_gate' | 'reputation_badges';
  disclosed: Record<string, string>;
  proofDigest: string;
  identityPublicKey: string;
  userTokenKinds: TokenKind[];
  userHoldsNight: 0;
  userHoldsDust: 0;
  createdAt: number;
  signature: string;
  binding: string;
}

export interface DustSponsorReceipt {
  id: string;
  accepted: boolean;
  mode: 'local-sponsor' | 'live-sponsor' | 'offline-sponsor';
  userPaid: 0;
  sponsored: true;
  tokenKindsToBalance: TokenKind[];
  binding: string;
  feeOfferId: string;
  submitted: boolean;
  reason?: string;
}

const PRIVATE_KEYS = ['lat', 'lng', 'latitude', 'longitude', 'invite', 'secret', 'history', 'gps'];

export function canonicalPayload(tx: Omit<FinalizedTransaction, 'signature' | 'binding'>): string {
  return JSON.stringify({
    version: tx.version,
    circuit: tx.circuit,
    contract: tx.contract,
    disclosed: tx.disclosed,
    proofDigest: tx.proofDigest,
    identityPublicKey: tx.identityPublicKey,
    userTokenKinds: tx.userTokenKinds,
    userHoldsNight: tx.userHoldsNight,
    userHoldsDust: tx.userHoldsDust,
    createdAt: tx.createdAt,
  });
}

export function containsPrivateWitness(disclosed: Record<string, string>): boolean {
  return Object.keys(disclosed).some((key) => PRIVATE_KEYS.some((needle) => key.toLowerCase().includes(needle)));
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function computeBinding(tx: Omit<FinalizedTransaction, 'binding'>): Promise<string> {
  return sha256Hex(`${canonicalPayload(tx)}.${tx.signature}`);
}

export async function importVerifyKey(jwkJson: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', JSON.parse(jwkJson) as JsonWebKeyLike, { name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'verify',
  ]);
}

export async function verifyFinalizedTransaction(tx: FinalizedTransaction): Promise<{ ok: boolean; reason?: string }> {
  if (tx.version !== 1) return { ok: false, reason: 'unsupported transaction version' };
  if (tx.userHoldsNight !== 0 || tx.userHoldsDust !== 0) {
    return { ok: false, reason: 'user transaction must hold zero NIGHT and zero DUST' };
  }
  if (tx.userTokenKinds.join(',') !== USER_TOKEN_KINDS.join(',')) {
    return { ok: false, reason: 'user must balance only shielded and unshielded value' };
  }
  if (containsPrivateWitness(tx.disclosed)) {
    return { ok: false, reason: 'private witness leaked into disclosed state' };
  }
  const expectedBinding = await computeBinding(tx);
  if (expectedBinding !== tx.binding) return { ok: false, reason: 'transaction binding mismatch' };
  try {
    const key = await importVerifyKey(tx.identityPublicKey);
    const signature = Uint8Array.from(atob(tx.signature), (char) => char.charCodeAt(0));
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      signature,
      new TextEncoder().encode(canonicalPayload(tx)),
    );
    if (!valid) return { ok: false, reason: 'identity signature rejected' };
  } catch {
    return { ok: false, reason: 'identity signature rejected' };
  }
  return { ok: true };
}
