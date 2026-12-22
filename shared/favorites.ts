export interface FavoriteParkRef {
  id: string;
  slug: string;
  name: string;
}

export function primaryFavoritePark<T extends FavoriteParkRef>(favoriteIds: string[], parks: T[]): T | null {
  for (const id of favoriteIds) {
    const park = parks.find((item) => item.id === id || item.slug === id);
    if (park) return park;
  }
  return null;
}

export function welcomeBackMessage(parkName: string): string {
  return `Welcome back — taking you to ${parkName}`;
}
