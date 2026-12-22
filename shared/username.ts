export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase().replace(/^@/, '');
}

export function usernameCandidates(username: string): string[] {
  const stem = normalizeUsername(username).replace(/[^a-z0-9_]/g, '').slice(0, 16) || 'explorer';
  return [`${stem}park`, `${stem}walk`, `${stem}2`, `${stem}_dawn`, `${stem}3`, `${stem}trail`];
}
