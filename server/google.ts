export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  picture: string | null;
}

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim());
}

export function googleSetupMessage(): string {
  return 'Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the app secrets, then set the authorized redirect URI to /api/auth/google/callback.';
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) throw new Error(googleSetupMessage());
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Google could not verify that sign-in.');
  const payload = (await response.json()) as {
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: string | boolean;
    name?: string;
    picture?: string;
    exp?: string;
  };
  const issuerOk = payload.iss === 'accounts.google.com' || payload.iss === 'https://accounts.google.com';
  const verified = payload.email_verified === true || payload.email_verified === 'true';
  if (!issuerOk || payload.aud !== clientId || !payload.sub || !payload.email || !verified) {
    throw new Error('Google sign-in could not be verified.');
  }
  if (payload.exp && Number(payload.exp) * 1000 < Date.now()) {
    throw new Error('That Google sign-in expired. Try again.');
  }
  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name?.trim() || payload.email.split('@')[0],
    picture: payload.picture ?? null,
  };
}

export async function exchangeGoogleCode(code: string, redirectUri: string): Promise<GoogleProfile> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new Error(googleSetupMessage());
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(8000),
  });
  const payload = (await response.json()) as { id_token?: string; error?: string };
  if (!response.ok || !payload.id_token) throw new Error('Google sign-in did not finish. Try again.');
  return verifyGoogleIdToken(payload.id_token);
}

export { usernameFromGoogle } from '../shared/guest';
