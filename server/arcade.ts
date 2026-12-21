import { randomInt } from 'node:crypto';
import { playSlots } from '../shared/arcade/slots';
import { settleRoulette, spinRoulette, totalRouletteBet, type RouletteBet } from '../shared/arcade/roulette';
import {
  applyPokerAction,
  playNpcTurns,
  publicPokerHand,
  startPokerHand,
  type PokerAction,
  type PokerHand,
} from '../shared/arcade/poker';
import { arcadeXp, clampBet, refillChips, settleArcade } from '../shared/arcade/settle';
import { awardBadge, newId, type SessionUser } from './auth';
import { query } from './db';

async function awardOnce(userId: string, badgeId: string, xp: number): Promise<number> {
  const owned = await query('SELECT badge_id FROM badges WHERE user_id = $1 AND badge_id = $2', [userId, badgeId]);
  if (owned.length) return 0;
  await awardBadge(userId, badgeId, xp);
  return xp;
}

const hands = new Map<string, PokerHand>();

function rng(): number {
  return randomInt(0, 1_000_000) / 1_000_000;
}

async function loadWallet(userId: string): Promise<{ chips: number; xp: number; refilledAt: number; wins: number; plays: number }> {
  const rows = await query<{ chips: number; xp: number; chips_refilled_at: number; arcade_wins: number; arcade_plays: number }>(
    'SELECT chips, xp, chips_refilled_at, arcade_wins, arcade_plays FROM users WHERE id = $1',
    [userId],
  );
  const row = rows[0];
  const refill = refillChips(Number(row?.chips ?? 0), Number(row?.chips_refilled_at ?? 0));
  if (refill.refilled) {
    await query('UPDATE users SET chips = $1, chips_refilled_at = $2 WHERE id = $3', [refill.chips, refill.refilledAt, userId]);
  }
  return {
    chips: refill.chips,
    xp: Number(row?.xp ?? 0),
    refilledAt: refill.refilledAt,
    wins: Number(row?.arcade_wins ?? 0),
    plays: Number(row?.arcade_plays ?? 0),
  };
}

async function persistRound(user: SessionUser, game: string, bet: number, payout: number, xpGain: number, detail: unknown) {
  const wallet = await loadWallet(user.id);
  const settled = settleArcade({ chips: wallet.chips, xp: wallet.xp, bet, payout, xpGain });
  const won = payout > bet;
  await query('UPDATE users SET chips = $1, xp = $2, arcade_plays = arcade_plays + 1, arcade_wins = arcade_wins + $3 WHERE id = $4', [
    settled.chips,
    settled.xp,
    won ? 1 : 0,
    user.id,
  ]);
  await query(
    'INSERT INTO arcade_rounds (id, user_id, game, bet, payout, xp, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    [newId('arc'), user.id, game, bet, payout, xpGain, JSON.stringify(detail), Date.now()],
  );
  let bonus = await awardOnce(user.id, 'arcade-first-spin', 10);
  const wins = wallet.wins + (won ? 1 : 0);
  if (wins >= 5) bonus += await awardOnce(user.id, 'arcade-high-roller', 40);
  if (game === 'poker' && won) bonus += await awardOnce(user.id, 'arcade-poker-ace', 35);
  const after = refillChips(settled.chips, wallet.refilledAt);
  if (after.refilled) {
    await query('UPDATE users SET chips = $1, chips_refilled_at = $2 WHERE id = $3', [after.chips, after.refilledAt, user.id]);
  }
  return { chips: after.chips, xp: settled.xp + bonus, won, refilled: after.refilled };
}

export async function arcadeStatus(user: SessionUser) {
  const wallet = await loadWallet(user.id);
  return { chips: wallet.chips, xp: wallet.xp, wins: wallet.wins, plays: wallet.plays };
}

export async function playArcadeSlots(user: SessionUser, betRaw: number) {
  const wallet = await loadWallet(user.id);
  const bet = clampBet(betRaw, wallet.chips);
  const result = playSlots(bet, rng);
  const saved = await persistRound(user, 'slots', bet, result.payout, result.xp, result);
  return { ...result, bet, ...saved };
}

export async function playArcadeRoulette(user: SessionUser, bets: RouletteBet[]) {
  const wallet = await loadWallet(user.id);
  const clean = bets
    .map((bet) => ({ ...bet, amount: Math.floor(Number(bet.amount) || 0) }))
    .filter((bet) => bet.amount > 0);
  const bet = totalRouletteBet(clean);
  if (bet < 5 || bet > wallet.chips) throw new Error('Place a virtual chip bet first.');
  const result = spinRoulette(rng);
  const scored = settleRoulette(result, clean);
  const saved = await persistRound(user, 'roulette', bet, scored.payout, scored.xp, { result, bets: clean, wins: scored.wins });
  return { result, ...scored, bet, ...saved };
}

export async function startArcadePoker(user: SessionUser, seats: number, buyInRaw: number) {
  const existing = hands.get(user.id);
  if (existing && existing.street !== 'showdown') {
    await query('UPDATE users SET chips = chips + $1 WHERE id = $2', [existing.players[0].stack + existing.players[0].bet, user.id]);
    hands.delete(user.id);
  }
  const wallet = await loadWallet(user.id);
  const buyIn = Math.max(40, Math.min(200, wallet.chips, Math.floor(buyInRaw) || 80));
  if (wallet.chips < buyIn) throw new Error('Not enough virtual chips for this table.');
  await query('UPDATE users SET chips = chips - $1 WHERE id = $2', [buyIn, user.id]);
  const hand = startPokerHand({ id: newId('hand'), seats, buyIn, playerName: user.displayName, rng });
  playNpcTurns(hand);
  hands.set(user.id, hand);
  return { hand: publicPokerHand(hand), chips: wallet.chips - buyIn };
}

export async function actArcadePoker(user: SessionUser, action: PokerAction, amount: number) {
  const hand = hands.get(user.id);
  if (!hand) throw new Error('Start a poker hand first.');
  if (hand.players[hand.toAct]?.id !== 'you' && hand.street !== 'showdown') {
    playNpcTurns(hand);
  }
  if (hand.street !== 'showdown') {
    applyPokerAction(hand, action, amount);
    playNpcTurns(hand);
  }
  let chips: number | null = null;
  let xp: number | null = null;
  if (hand.street === 'showdown') {
    const stack = hand.players[0].stack;
    const won = stack > hand.buyIn;
    const xpGain = arcadeXp(won, Math.max(0, stack - hand.buyIn));
    await query('UPDATE users SET chips = chips + $1, xp = xp + $2, arcade_plays = arcade_plays + 1, arcade_wins = arcade_wins + $3 WHERE id = $4', [
      stack,
      xpGain,
      won ? 1 : 0,
      user.id,
    ]);
    await query(
      'INSERT INTO arcade_rounds (id, user_id, game, bet, payout, xp, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [newId('arc'), user.id, 'poker', hand.buyIn, stack, xpGain, JSON.stringify({ result: hand.result }), Date.now()],
    );
    await awardOnce(user.id, 'arcade-first-spin', 10);
    if (won) await awardOnce(user.id, 'arcade-poker-ace', 35);
    const wallet = await loadWallet(user.id);
    chips = wallet.chips;
    xp = wallet.xp;
    hands.delete(user.id);
  }
  return { hand: publicPokerHand(hand), chips, xp };
}

export async function refillArcade(user: SessionUser) {
  const wallet = await loadWallet(user.id);
  if (wallet.chips > 0) {
    const day = 24 * 60 * 60 * 1000;
    if (Date.now() - wallet.refilledAt < day) return { chips: wallet.chips, refilled: false };
    await query('UPDATE users SET chips = chips + $1, chips_refilled_at = $2 WHERE id = $3', [250, Date.now(), user.id]);
    return { chips: wallet.chips + 250, refilled: true };
  }
  return { chips: wallet.chips, refilled: false };
}
