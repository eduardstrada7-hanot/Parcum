export function xpForLevel(level: number): number {
  return Math.round(80 * level ** 1.45);
}

export function levelFromXp(xp: number): { level: number; current: number; next: number; progress: number } {
  let level = 1;
  let remaining = Math.max(0, xp);
  while (remaining >= xpForLevel(level) && level < 60) {
    remaining -= xpForLevel(level);
    level += 1;
  }
  const next = xpForLevel(level);
  return {
    level,
    current: remaining,
    next,
    progress: next === 0 ? 1 : remaining / next,
  };
}
