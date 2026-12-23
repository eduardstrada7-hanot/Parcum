import { arcadeXp } from './settle.ts';

export const ROULETTE_WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];

export const ROULETTE_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export type RouletteBetKind = 'straight' | 'red' | 'black' | 'even' | 'odd' | 'low' | 'high' | 'dozen1' | 'dozen2' | 'dozen3';

export interface RouletteBet {
  kind: RouletteBetKind;
  value?: number;
  amount: number;
}

export function roulettePocketAngle(index: number): number {
  return ((index + 0.5) / ROULETTE_WHEEL.length) * Math.PI * 2;
}

export function rouletteColor(n: number): 'green' | 'red' | 'black' {
  if (n === 0) return 'green';
  return ROULETTE_RED.has(n) ? 'red' : 'black';
}

export function rouletteBetWins(bet: RouletteBet, result: number): boolean {
  if (bet.kind === 'straight') return bet.value === result;
  if (result === 0) return false;
  if (bet.kind === 'red') return rouletteColor(result) === 'red';
  if (bet.kind === 'black') return rouletteColor(result) === 'black';
  if (bet.kind === 'even') return result % 2 === 0;
  if (bet.kind === 'odd') return result % 2 === 1;
  if (bet.kind === 'low') return result >= 1 && result <= 18;
  if (bet.kind === 'high') return result >= 19 && result <= 36;
  if (bet.kind === 'dozen1') return result >= 1 && result <= 12;
  if (bet.kind === 'dozen2') return result >= 13 && result <= 24;
  if (bet.kind === 'dozen3') return result >= 25 && result <= 36;
  return false;
}

export function rouletteOdds(kind: RouletteBetKind): number {
  if (kind === 'straight') return 35;
  if (kind === 'dozen1' || kind === 'dozen2' || kind === 'dozen3') return 2;
  return 1;
}

export function settleRoulette(result: number, bets: RouletteBet[]): { payout: number; xp: number; wins: RouletteBet[] } {
  let payout = 0;
  const wins: RouletteBet[] = [];
  for (const bet of bets) {
    if (!rouletteBetWins(bet, result)) continue;
    wins.push(bet);
    payout += bet.amount + bet.amount * rouletteOdds(bet.kind);
  }
  return { payout, xp: arcadeXp(payout > 0, payout), wins };
}

export function spinRoulette(rng: () => number = Math.random): number {
  return Math.floor(rng() * 37);
}

export function totalRouletteBet(bets: RouletteBet[]): number {
  return bets.reduce((sum, bet) => sum + Math.max(0, Math.floor(bet.amount)), 0);
}
