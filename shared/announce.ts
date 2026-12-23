export function badgeAnnouncementText(username: string, badgeName: string, xp: number): string {
  return `🏆 @${username} unlocked the ${badgeName} badge (+${xp} XP)!`;
}

export function volunteerAnnouncementText(username: string, taskType: string, parkName: string, points: number): string {
  return `🌱 @${username} volunteered for ${taskType} at ${parkName} (+${points} Volunteer Pts)!`;
}

export function announcementHandle(username: string | null | undefined, displayName: string): string {
  const handle = (username ?? displayName).replace(/^@/, '').trim();
  return handle || 'explorer';
}
