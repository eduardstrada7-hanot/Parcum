export interface AuthUser {
  id: string;
  username: string | null;
  email: string | null;
  displayName: string;
  archetype: string;
  bio: string;
  avatarHue: number;
  avatarId?: string;
  avatarUrl?: string | null;
  xp: number;
  chips?: number;
  interests?: string[];
  favoriteParks?: string[];
  notifyInterests?: boolean;
  notifyFavorites?: boolean;
  notifyInterestScope?: 'all' | 'selected';
  arcadeWins?: number;
  arcadePlays?: number;
  volunteerPoints?: number;
  volunteerHours?: number;
  guest: boolean;
  privacyShield: boolean;
  badges: string[];
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  parkSlug: string | null;
  activityId: string | null;
  read: boolean;
  createdAt: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const backend = {
  me: () => request<{ user: AuthUser | null }>('/api/auth/me'),
  signup: async (body: Record<string, string>) => {
    const response = await fetch('/api/auth/signup', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as { user?: AuthUser; error?: string; suggestions?: string[] };
    if (!response.ok) {
      const error = new Error(data.error || 'Request failed') as Error & { suggestions?: string[] };
      error.suggestions = data.suggestions ?? [];
      throw error;
    }
    return { user: data.user! };
  },
  checkUsername: (username: string) =>
    request<{ available: boolean; suggestions: string[] }>(`/api/auth/check-username?username=${encodeURIComponent(username)}`),
  signin: (body: Record<string, string>) => request<{ user: AuthUser }>('/api/auth/signin', { method: 'POST', body: JSON.stringify(body) }),
  guest: (displayName: string) => request<{ user: AuthUser }>('/api/auth/guest', { method: 'POST', body: JSON.stringify({ displayName }) }),
  upgrade: (body: Record<string, string>) => request<{ user: AuthUser }>('/api/auth/upgrade', { method: 'POST', body: JSON.stringify(body) }),
  signout: () => request<{ ok: boolean }>('/api/auth/signout', { method: 'POST', body: '{}' }),
  updateProfile: (body: Record<string, unknown>) => request<{ user: AuthUser }>('/api/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  history: () => request<{ checkins: { title: string; park_id: string; activity_id: string; created_at: number }[]; hosted: unknown[] }>('/api/profile/history'),
  activities: (parkId?: string, invite?: string) =>
    request<unknown[]>(`/api/activities?${new URLSearchParams({ ...(parkId ? { parkId } : {}), ...(invite ? { invite } : {}) })}`),
  createActivity: (body: Record<string, unknown>) => request<{ activity: unknown; user?: AuthUser; unlocked?: string[] }>('/api/activities', { method: 'POST', body: JSON.stringify(body) }),
  cancelActivity: (id: string) => request<{ ok: boolean }>(`/api/activities/${id}/cancel`, { method: 'POST', body: '{}' }),
  checkin: (id: string, body: Record<string, unknown>) =>
    request<{ user: AuthUser; activity: unknown }>(`/api/activities/${id}/checkin`, { method: 'POST', body: JSON.stringify(body) }),
  chat: (channel: string) => request<unknown[]>(`/api/chat?channel=${encodeURIComponent(channel)}`),
  sendChat: (body: Record<string, unknown>) => request<{ message: unknown }>('/api/chat', { method: 'POST', body: JSON.stringify(body) }),
  rewards: () => request<{ badges: Array<{ id: string; name: string; description: string; unlocked: boolean; earnedAt: number | null; rarity?: string; xp?: number; progress: { current: number; goal: number } }> }>('/api/rewards'),
  prefs: () => request<{ muteParkChat: boolean; mutedParks: string[] }>('/api/prefs'),
  savePrefs: (body: Record<string, unknown>) => request<{ muteParkChat: boolean; mutedParks: string[] }>('/api/prefs', { method: 'PATCH', body: JSON.stringify(body) }),
  presence: (parkId: string | null) => request<{ ok: boolean }>('/api/presence', { method: 'POST', body: JSON.stringify({ parkId }) }),
  friends: () => request<{ friends: Array<{ id: string; username: string; display_name: string; current_park_id: string | null }>; incoming: Array<{ id: string; username: string; display_name: string }> }>('/api/friends'),
  addFriend: (username: string) => request<{ ok: boolean; status: string }>('/api/friends/add', { method: 'POST', body: JSON.stringify({ username }) }),
  acceptFriend: (id: string) => request<{ ok: boolean }>(`/api/friends/${id}/accept`, { method: 'POST', body: '{}' }),
  removeFriend: (id: string) => request<{ ok: boolean }>(`/api/friends/${id}`, { method: 'DELETE' }),
  providers: () => request<{ google: boolean; googleClientId: string | null; message: string | null }>('/api/auth/providers'),
  google: (credential: string) => request<{ user: AuthUser }>('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  locate: () => request<{ lat: number; lng: number; city: string; state: string; source: 'ip' | 'fallback' }>('/api/geo/locate'),
  reverse: (lat: number, lng: number) =>
    request<{ city: string; state: string }>(`/api/geo/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`),
  nearby: (lat: number, lng: number, radiusMeters = 8000) =>
    request<Array<Record<string, unknown>>>(`/api/parks/nearby?${new URLSearchParams({ lat: String(lat), lng: String(lng), radiusMeters: String(radiusMeters) })}`),
  stateParks: (state: string) => request<Array<Record<string, unknown>>>(`/api/parks/state?state=${encodeURIComponent(state)}`),
  favoritePark: (parkId: string, favorite: boolean) =>
    request<{ user: AuthUser; favoriteParks: string[] }>('/api/parks/favorite', { method: 'POST', body: JSON.stringify({ parkId, favorite }) }),
  notifications: () => request<{ notifications: AppNotification[]; unread: number }>('/api/notifications'),
  readNotifications: (id?: string) => request<{ notifications: AppNotification[]; unread: number }>('/api/notifications/read', { method: 'POST', body: JSON.stringify(id ? { id } : {}) }),
  arcade: () => request<{ chips: number; xp: number; wins: number; plays: number }>('/api/arcade'),
  refillArcade: () => request<{ chips: number; refilled: boolean }>('/api/arcade/refill', { method: 'POST', body: '{}' }),
  slots: (bet: number) => request<Record<string, unknown>>('/api/arcade/slots', { method: 'POST', body: JSON.stringify({ bet }) }),
  roulette: (bets: Array<{ kind: string; value?: number; amount: number }>) =>
    request<Record<string, unknown>>('/api/arcade/roulette', { method: 'POST', body: JSON.stringify({ bets }) }),
  pokerStart: (seats: number, buyIn: number) =>
    request<Record<string, unknown>>('/api/arcade/poker/start', { method: 'POST', body: JSON.stringify({ seats, buyIn }) }),
  pokerAction: (action: string, amount = 0) =>
    request<Record<string, unknown>>('/api/arcade/poker/action', { method: 'POST', body: JSON.stringify({ action, amount }) }),
  parties: () => request<{ parties: Array<{ id: string; name: string; hostId: string; members: Array<{ id: string; username: string | null; displayName: string }> }>; invites: Array<{ id: string; partyId: string; partyName: string; fromName: string; status: string }> }>('/api/parties'),
  createParty: (name: string) => request<{ party: { id: string; name: string } }>('/api/parties', { method: 'POST', body: JSON.stringify({ name }) }),
  inviteParty: (partyId: string, username: string) => request<{ ok: boolean }>(`/api/parties/${encodeURIComponent(partyId)}/invite`, { method: 'POST', body: JSON.stringify({ username }) }),
  respondParty: (partyId: string, inviteId: string, accept: boolean) =>
    request<{ parties: unknown[]; invites: unknown[] }>(`/api/parties/${encodeURIComponent(partyId)}/respond`, { method: 'POST', body: JSON.stringify({ inviteId, accept }) }),
  partyMessages: (partyId: string) => request<{ messages: Array<{ id: string; partyId: string; authorId: string; authorName: string; text: string; kind: string; ts: number; meta?: Record<string, string> }> }>(`/api/parties/${encodeURIComponent(partyId)}/messages`),
  sendPartyMessage: (partyId: string, text: string, kind = 'text', meta?: Record<string, string>) =>
    request<{ message: unknown }>(`/api/parties/${encodeURIComponent(partyId)}/messages`, { method: 'POST', body: JSON.stringify({ text, kind, meta }) }),
  leaveParty: (partyId: string) => request<{ parties: unknown[]; invites: unknown[] }>(`/api/parties/${encodeURIComponent(partyId)}/leave`, { method: 'POST', body: '{}' }),
  volunteer: () => request<{ points: number; hours: number; rank: string | null; logs: Array<{ id: string; parkId: string; parkName: string; taskType: string; hours: number; points: number; createdAt: number }> }>('/api/volunteer'),
  logVolunteer: (body: { parkId: string; parkName: string; taskType: string; hours: number }) =>
    request<{ stats: { points: number; hours: number; rank: string | null; logs: Array<{ id: string; parkName: string; taskType: string; hours: number; points: number }> }; points: number; user: AuthUser }>('/api/volunteer', { method: 'POST', body: JSON.stringify(body) }),
  chessLobby: () => request<{ rating: { elo: number; wins: number; losses: number; draws: number; win_streak: number; powers_used: number }; tables: Array<{ id: string; hostId: string; hostName: string; parkName: string | null; mode: string; challengeUsername: string | null }> }>('/api/chess/lobby'),
  chessLeaderboard: () => request<{ leaders: Array<{ rank: number; userId: string; name: string; username: string | null; elo: number; wins: number; losses: number; draws: number; streak: number; you: boolean }>; you: { rank: number; elo: number; wins: number; losses: number; draws: number; streak: number } | null }>('/api/chess/leaderboard'),
  chessAiStart: (body: Record<string, unknown>) => request<{ match: unknown }>('/api/chess/ai/start', { method: 'POST', body: JSON.stringify(body) }),
  chessMove: (id: string, body: Record<string, unknown>) => request<{ match: unknown; last: unknown }>(`/api/chess/matches/${encodeURIComponent(id)}/move`, { method: 'POST', body: JSON.stringify(body) }),
  chessResign: (id: string) => request<{ match: unknown }>(`/api/chess/matches/${encodeURIComponent(id)}/resign`, { method: 'POST', body: '{}' }),
  chessRematch: (id: string) => request<{ match: unknown }>(`/api/chess/matches/${encodeURIComponent(id)}/rematch`, { method: 'POST', body: '{}' }),
  chessCreateTable: (body: Record<string, unknown>) => request<{ id: string }>('/api/chess/tables', { method: 'POST', body: JSON.stringify(body) }),
  chessJoinTable: (id: string) => request<{ match: unknown }>(`/api/chess/tables/${encodeURIComponent(id)}/join`, { method: 'POST', body: '{}' }),
  chessMatch: (id: string) => request<{ match: unknown }>(`/api/chess/matches/${encodeURIComponent(id)}`),
  geometry: (slug: string, bounds?: { south: number; west: number; north: number; east: number }) =>
    request<{ slug: string; source: string; features: unknown[] }>(
      `/api/parks/${encodeURIComponent(slug)}/geometry${bounds ? `?${new URLSearchParams({ south: String(bounds.south), west: String(bounds.west), north: String(bounds.north), east: String(bounds.east) })}` : ''}`,
    ),
};
