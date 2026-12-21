export type MidnightNetworkId = 'undeployed' | 'preview' | 'preprod' | 'mainnet';

export interface MidnightWalletInfo {
  rdns: string;
  name: string;
  apiVersion: string;
}

export interface MidnightConnection {
  mode: 'device' | 'simulator';
  networkId: MidnightNetworkId;
  identityId: string | null;
  passkeyId: string | null;
}

export interface ProofField {
  label: string;
  value: string;
  visibility: 'private-witness' | 'public-ledger' | 'proof';
}

export interface ZkProofBundle {
  id: string;
  circuit: 'provePresence' | 'proveAdmission' | 'discloseBadge';
  createdAt: number;
  verified: boolean;
  mode: 'device' | 'simulator';
  fields: ProofField[];
  disclosed: Record<string, string>;
  notes: string[];
  receipt?: {
    accepted: boolean;
    mode: string;
    userPaid: 0;
    feeOfferId: string;
    binding: string;
  };
}

export interface PresenceProofInput {
  parkId: string;
  lat: number;
  lng: number;
  bounds: { north: number; south: number; east: number; west: number };
  deviceSecret: string;
  epoch: number;
}

export interface AdmissionProofInput {
  activityId: string;
  inviteCode: string;
  expectedInviteCode: string;
  attendeeSecret: string;
}

export interface BadgeProofInput {
  badgeId: string;
  explorerSecret: string;
  salt: string;
}
