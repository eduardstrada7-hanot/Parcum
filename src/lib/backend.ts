export interface AuthUser {
  id: string;
  username: string | null;
  email: string | null;
  displayName: string;
  archetype: string;
  bio: string;
  avatarHue: number;
  avatarUrl?: string | null;
  xp: number;
  guest: boolean;
  privacyShield: boolean;
  badges: string[];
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
  rewards: () => request<{ badges: Array<{ id: string; name: string; description: string; unlocked: boolean; earnedAt: number | null; progress: { current: number; goal: number } }> }>('/api/rewards'),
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
  geometry: (slug: string, bounds?: { south: number; west: number; north: number; east: number }) =>
    request<{ slug: string; source: string; features: unknown[] }>(
      `/api/parks/${encodeURIComponent(slug)}/geometry${bounds ? `?${new URLSearchParams({ south: String(bounds.south), west: String(bounds.west), north: String(bounds.north), east: String(bounds.east) })}` : ''}`,
    ),
};
