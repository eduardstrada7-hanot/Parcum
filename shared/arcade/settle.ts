export const STARTING_CHIPS = 500;
export const REFILL_CHIPS = 250;
export const MIN_BET = 5;
export const MAX_BET = 200;

export function clampBet(bet: number, chips: number): number {
  const safe = Math.floor(Number(bet) || 0);
  return Math.max(MIN_BET, Math.min(MAX_BET, chips, safe));
}

export function settleArcade(input: { chips: number; xp: number; bet: number; payout: number; xpGain: number }): {
  chips: number;
  xp: number;
  net: number;
} {
  const bet = Math.floor(input.bet);
  const payout = Math.max(0, Math.floor(input.payout));
  if (bet < MIN_BET || bet > input.chips) {
    throw new Error('That bet is not available.');
  }
  const chips = input.chips - bet + payout;
  return { chips, xp: input.xp + Math.max(0, Math.floor(input.xpGain)), net: payout - bet };
}

export function refillChips(chips: number, lastRefillAt: number, now = Date.now()): { chips: number; refilled: boolean; refilledAt: number } {
  const day = 24 * 60 * 60 * 1000;
  if (chips > 0 && now - lastRefillAt < day) return { chips, refilled: false, refilledAt: lastRefillAt };
  if (chips > 0) return { chips, refilled: false, refilledAt: lastRefillAt };
  return { chips: REFILL_CHIPS, refilled: true, refilledAt: now };
}

export function arcadeXp(won: boolean, payout: number): number {
  return won ? 18 + Math.min(40, Math.floor(payout / 10)) : 6;
}
