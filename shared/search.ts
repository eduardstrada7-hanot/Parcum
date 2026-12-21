import type { Activity, ActivityCategory, Park } from './types.ts';

export function parkMatchesQuery(park: Park, query: string, activities: Activity[] = []): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const parkActivities = activities.filter((activity) => activity.parkId === park.id);
  return (
    park.name.toLowerCase().includes(q) ||
    park.city.toLowerCase().includes(q) ||
    park.state.toLowerCase().includes(q) ||
    park.slug.toLowerCase().includes(q) ||
    park.landmarks.some((landmark) => landmark.toLowerCase().includes(q)) ||
    parkActivities.some(
      (activity) =>
        activity.title.toLowerCase().includes(q) || activity.category.toLowerCase().includes(q),
    )
  );
}

export function filterCatalog(
  parks: Park[],
  query: string,
  category: ActivityCategory | 'All',
  liveOnly: boolean,
  activities: Activity[],
  now = Date.now(),
): Park[] {
  return parks.filter((park) => {
    const parkActivities = activities.filter((activity) => activity.parkId === park.id);
    const matchesCategory =
      category === 'All' || parkActivities.some((activity) => activity.category === category);
    const matchesLive =
      !liveOnly || parkActivities.some((activity) => activity.startsAt <= now && activity.endsAt >= now);
    return parkMatchesQuery(park, query, activities) && matchesCategory && matchesLive;
  });
}
