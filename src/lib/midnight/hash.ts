const encoder = new TextEncoder();

export async function sha256Bytes(input: string | Uint8Array): Promise<Uint8Array> {
  const data = typeof input === 'string' ? encoder.encode(input) : input;
  const digest = await crypto.subtle.digest('SHA-256', data as BufferSource);
  return new Uint8Array(digest);
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = await sha256Bytes(input);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomSecretHex(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export function latLngToE6(lat: number, lng: number): { latE6: number; lngE6: number } {
  return {
    latE6: Math.round((lat + 90) * 1_000_000),
    lngE6: Math.round((lng + 180) * 1_000_000),
  };
}
