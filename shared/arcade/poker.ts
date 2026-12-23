export type Suit = 's' | 'h' | 'd' | 'c';

export interface Card {
  rank: number;
  suit: Suit;
}

export interface HandScore {
  rank: number;
  name: string;
  kickers: number[];
  cards: Card[];
}

export const HAND_NAMES = [
  'High Card',
  'Pair',
  'Two Pair',
  'Three of a Kind',
  'Straight',
  'Flush',
  'Full House',
  'Four of a Kind',
  'Straight Flush',
  'Royal Flush',
] as const;

const SUITS: Suit[] = ['s', 'h', 'd', 'c'];

export function freshDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank += 1) deck.push({ rank, suit });
  }
  return deck;
}

export function shuffleDeck(deck: Card[], rng: () => number = Math.random): Card[] {
  const next = [...deck];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function cardLabel(card: Card): string {
  const rank = card.rank === 14 ? 'A' : card.rank === 13 ? 'K' : card.rank === 12 ? 'Q' : card.rank === 11 ? 'J' : String(card.rank);
  const suit = card.suit === 's' ? '♠' : card.suit === 'h' ? '♥' : card.suit === 'd' ? '♦' : '♣';
  return `${rank}${suit}`;
}

function straightHigh(ranks: number[]): number | null {
  const unique = [...new Set(ranks)].sort((a, b) => b - a);
  if (unique.includes(14)) unique.push(1);
  for (let i = 0; i <= unique.length - 5; i += 1) {
    if (unique[i] - unique[i + 4] === 4) return unique[i] === 1 ? 5 : unique[i];
  }
  return null;
}

export function evaluateFive(cards: Card[]): HandScore {
  const ranks = cards.map((card) => card.rank).sort((a, b) => b - a);
  const flush = cards.every((card) => card.suit === cards[0].suit);
  const straight = straightHigh(ranks);
  const counts = new Map<number, number>();
  for (const rank of ranks) counts.set(rank, (counts.get(rank) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  if (flush && straight === 14) return { rank: 9, name: HAND_NAMES[9], kickers: [14], cards };
  if (flush && straight) return { rank: 8, name: HAND_NAMES[8], kickers: [straight], cards };
  if (groups[0][1] === 4) return { rank: 7, name: HAND_NAMES[7], kickers: [groups[0][0], groups[1][0]], cards };
  if (groups[0][1] === 3 && groups[1][1] === 2) return { rank: 6, name: HAND_NAMES[6], kickers: [groups[0][0], groups[1][0]], cards };
  if (flush) return { rank: 5, name: HAND_NAMES[5], kickers: ranks, cards };
  if (straight) return { rank: 4, name: HAND_NAMES[4], kickers: [straight], cards };
  if (groups[0][1] === 3) return { rank: 3, name: HAND_NAMES[3], kickers: [groups[0][0], ...groups.slice(1).map((item) => item[0])], cards };
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const pairHigh = Math.max(groups[0][0], groups[1][0]);
    const pairLow = Math.min(groups[0][0], groups[1][0]);
    return { rank: 2, name: HAND_NAMES[2], kickers: [pairHigh, pairLow, groups[2][0]], cards };
  }
  if (groups[0][1] === 2) return { rank: 1, name: HAND_NAMES[1], kickers: [groups[0][0], ...groups.slice(1).map((item) => item[0])], cards };
  return { rank: 0, name: HAND_NAMES[0], kickers: ranks, cards };
}

function combinations(cards: Card[], size: number): Card[][] {
  const out: Card[][] = [];
  const walk = (start: number, picked: Card[]) => {
    if (picked.length === size) {
      out.push([...picked]);
      return;
    }
    for (let i = start; i < cards.length; i += 1) {
      picked.push(cards[i]);
      walk(i + 1, picked);
      picked.pop();
    }
  };
  walk(0, []);
  return out;
}

export function compareHands(a: HandScore, b: HandScore): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  const len = Math.max(a.kickers.length, b.kickers.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (a.kickers[i] ?? 0) - (b.kickers[i] ?? 0);
    if (diff) return diff;
  }
  return 0;
}

export function evaluateBest(cards: Card[]): HandScore {
  if (cards.length < 5) throw new Error('Need at least five cards.');
  let best = evaluateFive(cards.slice(0, 5));
  for (const combo of combinations(cards, 5)) {
    const score = evaluateFive(combo);
    if (compareHands(score, best) > 0) best = score;
  }
  return best;
}

export type PokerStreet = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
export type PokerAction = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin';

export interface PokerPlayer {
  id: string;
  name: string;
  npc: boolean;
  stack: number;
  hole: Card[];
  folded: boolean;
  bet: number;
  acted: boolean;
}

export interface PokerHand {
  id: string;
  seats: number;
  deck: Card[];
  community: Card[];
  pot: number;
  street: PokerStreet;
  players: PokerPlayer[];
  toAct: number;
  dealer: number;
  currentBet: number;
  minRaise: number;
  buyIn: number;
  log: string[];
  result: string | null;
}

const NPC_NAMES = ['Ranger Oak', 'Lantern Fox', 'Fountain Owl'];

function livePlayers(hand: PokerHand): PokerPlayer[] {
  return hand.players.filter((player) => !player.folded && player.stack + player.bet > 0);
}

function nextIndex(hand: PokerHand, from: number): number {
  for (let step = 1; step <= hand.players.length; step += 1) {
    const index = (from + step) % hand.players.length;
    const player = hand.players[index];
    if (!player.folded && player.stack > 0) return index;
  }
  return from;
}

function bettingDone(hand: PokerHand): boolean {
  const active = hand.players.filter((player) => !player.folded && player.stack > 0);
  if (active.length <= 1) return true;
  return active.every((player) => player.acted && player.bet === hand.currentBet);
}

function collectBets(hand: PokerHand) {
  for (const player of hand.players) {
    hand.pot += player.bet;
    player.bet = 0;
    player.acted = false;
  }
  hand.currentBet = 0;
}

function dealStreet(hand: PokerHand) {
  if (hand.street === 'preflop') {
    hand.community.push(hand.deck.pop()!, hand.deck.pop()!, hand.deck.pop()!);
    hand.street = 'flop';
  } else if (hand.street === 'flop') {
    hand.community.push(hand.deck.pop()!);
    hand.street = 'turn';
  } else if (hand.street === 'turn') {
    hand.community.push(hand.deck.pop()!);
    hand.street = 'river';
  } else {
    hand.street = 'showdown';
  }
}

function showdown(hand: PokerHand) {
  const contenders = hand.players.filter((player) => !player.folded);
  if (contenders.length === 1) {
    contenders[0].stack += hand.pot;
    hand.result = `${contenders[0].name} wins the pot.`;
    hand.pot = 0;
    hand.street = 'showdown';
    return;
  }
  const scored = contenders.map((player) => ({ player, score: evaluateBest([...player.hole, ...hand.community]) }));
  scored.sort((a, b) => compareHands(b.score, a.score));
  const winners = scored.filter((item) => compareHands(item.score, scored[0].score) === 0);
  const share = Math.floor(hand.pot / winners.length);
  for (const winner of winners) winner.player.stack += share;
  hand.result = `${winners.map((item) => item.player.name).join(' and ')} ${winners.length === 1 ? 'wins' : 'win'} with ${scored[0].score.name}.`;
  hand.pot = 0;
  hand.street = 'showdown';
}

function advance(hand: PokerHand) {
  while (hand.street !== 'showdown') {
    if (livePlayers(hand).length <= 1) {
      collectBets(hand);
      showdown(hand);
      return;
    }
    if (!bettingDone(hand)) {
      hand.toAct = nextIndex(hand, hand.toAct);
      return;
    }
    collectBets(hand);
    if (hand.street === 'river') {
      showdown(hand);
      return;
    }
    dealStreet(hand);
    hand.toAct = nextIndex(hand, hand.dealer);
    hand.log.push(hand.street === 'flop' ? 'Flop dealt.' : hand.street === 'turn' ? 'Turn dealt.' : 'River dealt.');
    if (hand.players.every((player) => player.folded || player.stack === 0)) {
      showdown(hand);
      return;
    }
  }
}

export function startPokerHand(input: { id: string; seats: number; buyIn: number; playerName: string; rng?: () => number }): PokerHand {
  const seats = input.seats === 3 ? 3 : 2;
  const deck = shuffleDeck(freshDeck(), input.rng);
  const players: PokerPlayer[] = [
    { id: 'you', name: input.playerName, npc: false, stack: input.buyIn, hole: [], folded: false, bet: 0, acted: false },
  ];
  for (let i = 1; i < seats; i += 1) {
    players.push({ id: `npc-${i}`, name: NPC_NAMES[i - 1], npc: true, stack: input.buyIn, hole: [], folded: false, bet: 0, acted: false });
  }
  for (const player of players) {
    player.hole = [deck.pop()!, deck.pop()!];
  }
  const hand: PokerHand = {
    id: input.id,
    seats,
    deck,
    community: [],
    pot: 0,
    street: 'preflop',
    players,
    toAct: 0,
    dealer: 0,
    currentBet: 0,
    minRaise: 10,
    buyIn: input.buyIn,
    log: ['Blinds posted. Your move.'],
    result: null,
  };
  const small = 5;
  const big = 10;
  const sb = players[0];
  const bb = players[1];
  sb.stack -= small;
  sb.bet = small;
  bb.stack -= big;
  bb.bet = big;
  hand.currentBet = big;
  hand.toAct = seats === 2 ? 0 : 2;
  return hand;
}

function pay(player: PokerPlayer, amount: number) {
  const paid = Math.min(player.stack, amount);
  player.stack -= paid;
  player.bet += paid;
  return paid;
}

export function applyPokerAction(hand: PokerHand, action: PokerAction, amount = 0): PokerHand {
  if (hand.street === 'showdown') return hand;
  const player = hand.players[hand.toAct];
  if (!player || player.folded) {
    advance(hand);
    return hand;
  }
  const toCall = Math.max(0, hand.currentBet - player.bet);
  if (action === 'fold') {
    player.folded = true;
    player.acted = true;
    hand.log.push(`${player.name} folds.`);
  } else if (action === 'check') {
    if (toCall > 0) throw new Error('You need to call or fold.');
    player.acted = true;
    hand.log.push(`${player.name} checks.`);
  } else if (action === 'call') {
    pay(player, toCall);
    player.acted = true;
    hand.log.push(`${player.name} calls.`);
  } else if (action === 'allin') {
    pay(player, player.stack);
    if (player.bet > hand.currentBet) {
      hand.minRaise = Math.max(hand.minRaise, player.bet - hand.currentBet);
      hand.currentBet = player.bet;
      for (const other of hand.players) {
        if (other !== player && !other.folded) other.acted = false;
      }
    }
    player.acted = true;
    hand.log.push(`${player.name} goes all-in for ${player.bet}.`);
  } else {
    const raiseTo = Math.max(hand.currentBet + hand.minRaise, Math.floor(amount) || hand.currentBet + hand.minRaise);
    const need = raiseTo - player.bet;
    pay(player, need);
    hand.currentBet = Math.max(hand.currentBet, player.bet);
    hand.minRaise = Math.max(hand.minRaise, player.bet - (hand.currentBet - need + player.bet - player.bet));
    player.acted = true;
    for (const other of hand.players) {
      if (other !== player && !other.folded) other.acted = false;
    }
    hand.log.push(`${player.name} ${action === 'bet' ? 'bets' : 'raises'} to ${player.bet}.`);
  }
  advance(hand);
  return hand;
}

export function npcDecide(hand: PokerHand): { action: PokerAction; amount: number } {
  const player = hand.players[hand.toAct];
  const toCall = Math.max(0, hand.currentBet - player.bet);
  const strength =
    hand.community.length >= 3
      ? evaluateBest([...player.hole, ...hand.community]).rank
      : player.hole[0].rank === player.hole[1].rank
        ? 2
        : Math.max(player.hole[0].rank, player.hole[1].rank) >= 12
          ? 1
          : 0;
  if (toCall === 0) {
    if (strength >= 2) return { action: 'bet', amount: hand.currentBet + 10 };
    return { action: 'check', amount: 0 };
  }
  if (strength === 0 && toCall >= 20) return { action: 'fold', amount: 0 };
  if (strength >= 3 && player.stack > toCall + 10) return { action: 'raise', amount: hand.currentBet + 15 };
  return { action: 'call', amount: 0 };
}

export function playNpcTurns(hand: PokerHand): PokerHand {
  let guard = 0;
  while (hand.street !== 'showdown' && hand.players[hand.toAct]?.npc && guard < 24) {
    const decision = npcDecide(hand);
    applyPokerAction(hand, decision.action, decision.amount);
    guard += 1;
  }
  return hand;
}

export function handStrengthLabel(hole: Card[], community: Card[]): string {
  if (hole.length < 2) return 'Waiting for cards';
  if (community.length < 3) {
    if (hole[0].rank === hole[1].rank) return 'Pocket pair';
    if (hole[0].suit === hole[1].suit) return 'Suited cards';
    if (Math.abs(hole[0].rank - hole[1].rank) === 1) return 'Connected cards';
    return Math.max(hole[0].rank, hole[1].rank) >= 12 ? 'High cards' : 'Unpaired cards';
  }
  const cards = [...hole, ...community];
  if (cards.length >= 5) {
    const made = evaluateBest(cards).name;
    const suits = new Map<string, number>();
    for (const card of cards) suits.set(card.suit, (suits.get(card.suit) ?? 0) + 1);
    const flushDraw = [...suits.values()].some((count) => count === 4) && made !== 'Flush' && made !== 'Straight Flush' && made !== 'Royal Flush';
    if (flushDraw && made !== 'Full House' && made !== 'Four of a Kind') return `${made} · Flush Draw`;
    return made;
  }
  return 'Building a hand';
}

export function publicPokerHand(hand: PokerHand) {
  return {
    id: hand.id,
    seats: hand.seats,
    community: hand.community,
    pot: hand.pot + hand.players.reduce((sum, player) => sum + player.bet, 0),
    street: hand.street,
    toAct: hand.toAct,
    currentBet: hand.currentBet,
    minRaise: hand.minRaise,
    buyIn: hand.buyIn,
    log: hand.log.slice(-8),
    result: hand.result,
    players: hand.players.map((player) => ({
      id: player.id,
      name: player.name,
      npc: player.npc,
      stack: player.stack,
      folded: player.folded,
      bet: player.bet,
      hole: player.npc && hand.street !== 'showdown' ? [] : player.hole,
      handName: hand.street === 'showdown' && !player.folded ? evaluateBest([...player.hole, ...hand.community]).name : null,
    })),
  };
}
