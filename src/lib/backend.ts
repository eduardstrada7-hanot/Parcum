export interface AuthUser {
  id: string;
  username: string | null;
  email: string | null;
  displayName: string;
  archetype: string;
  bio: string;
  avatarHue: number;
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
  signup: (body: Record<string, string>) => request<{ user: AuthUser }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(body) }),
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
};
