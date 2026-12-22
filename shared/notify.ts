export interface NotifyPrefs {
  interests: string[];
  favoriteParks: string[];
  notifyInterests: boolean;
  notifyFavorites: boolean;
  interestScope: 'all' | 'selected';
}

export interface NotifyActivity {
  id: string;
  parkId: string;
  parkSlug?: string;
  title: string;
  category: string;
  hostId: string;
  visibility?: string;
}

export function activityMatchesPrefs(prefs: NotifyPrefs, activity: NotifyActivity): { match: boolean; reason: 'favorite' | 'interest' | null } {
  if (activity.visibility === 'private') return { match: false, reason: null };
  const parkKeys = [activity.parkId, activity.parkSlug].filter(Boolean) as string[];
  const favorite = prefs.notifyFavorites && parkKeys.some((key) => prefs.favoriteParks.includes(key));
  if (favorite) return { match: true, reason: 'favorite' };
  if (!prefs.notifyInterests) return { match: false, reason: null };
  if (prefs.interestScope === 'all') return { match: true, reason: 'interest' };
  if (prefs.interests.includes(activity.category)) return { match: true, reason: 'interest' };
  return { match: false, reason: null };
}
