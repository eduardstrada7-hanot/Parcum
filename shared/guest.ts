export function usernameFromGoogle(email: string, attempt = 0): string {
  const base = email.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16) || 'explorer';
  return attempt === 0 ? base : `${base}${attempt}`;
}

export function guestNickname(input: string | null | undefined): string {
  const trimmed = String(input ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
  return trimmed.length >= 2 ? trimmed : 'Guest Explorer';
}
