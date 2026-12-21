import { randomSecretHex, toHex } from './hash.ts';

export interface DeviceIdentity {
  id: string;
  publicKeyJwk: string;
  createdAt: number;
  passkeyId: string | null;
}

interface StoredIdentity extends DeviceIdentity {
  privateKeyJwk: JsonWebKey;
  deviceSecret: string;
  explorerSecret: string;
}

const DB_NAME = 'parcum-midnight';
const STORE = 'identity';
const RECORD_KEY = 'device';

let memoryRecord: StoredIdentity | null = null;
let signingKey: CryptoKey | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readRecord(): Promise<StoredIdentity | null> {
  if (memoryRecord) return memoryRecord;
  if (!hasIndexedDb()) {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('parcum.midnight.identity') : null;
    return raw ? (JSON.parse(raw) as StoredIdentity) : null;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(RECORD_KEY);
    request.onsuccess = () => resolve((request.result as StoredIdentity | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
}

async function writeRecord(record: StoredIdentity): Promise<void> {
  memoryRecord = record;
  if (!hasIndexedDb()) {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('parcum.midnight.identity', JSON.stringify(record));
    }
    return;
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function createRecord(): Promise<StoredIdentity> {
  const keyPair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  const publicBytes = await crypto.subtle.exportKey('raw', keyPair.publicKey);
  return {
    id: `device-${toHex(new Uint8Array(publicBytes)).slice(0, 16)}`,
    publicKeyJwk: JSON.stringify(publicKeyJwk),
    privateKeyJwk,
    deviceSecret: randomSecretHex(),
    explorerSecret: randomSecretHex(),
    createdAt: Date.now(),
    passkeyId: null,
  };
}

export async function ensureDeviceIdentity(): Promise<DeviceIdentity> {
  const existing = await readRecord();
  const record = existing ?? (await createRecord());
  if (!existing) await writeRecord(record);
  memoryRecord = record;
  signingKey = await crypto.subtle.importKey('jwk', record.privateKeyJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
  ]);
  return {
    id: record.id,
    publicKeyJwk: record.publicKeyJwk,
    createdAt: record.createdAt,
    passkeyId: record.passkeyId,
  };
}

export async function getDeviceSecret(): Promise<string> {
  await ensureDeviceIdentity();
  return memoryRecord!.deviceSecret;
}

export async function getExplorerSecret(): Promise<string> {
  await ensureDeviceIdentity();
  return memoryRecord!.explorerSecret;
}

export async function signPayload(payload: string): Promise<string> {
  await ensureDeviceIdentity();
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey!,
    new TextEncoder().encode(payload),
  );
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

export function passkeySupported(): boolean {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined';
}

export async function backupIdentityWithPasskey(): Promise<DeviceIdentity> {
  const identity = await ensureDeviceIdentity();
  if (!passkeySupported()) {
    throw new Error('This device cannot lock a passkey yet.');
  }
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Parcum', id: window.location.hostname },
      user: {
        id: new TextEncoder().encode(identity.id),
        name: 'parcum-explorer',
        displayName: 'Parcum Explorer',
      },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error('Passkey backup was cancelled.');
  const record = (await readRecord())!;
  record.passkeyId = credential.id;
  await writeRecord(record);
  return {
    id: record.id,
    publicKeyJwk: record.publicKeyJwk,
    createdAt: record.createdAt,
    passkeyId: record.passkeyId,
  };
}

export function resetIdentityMemoryForTests(): void {
  memoryRecord = null;
  signingKey = null;
}
