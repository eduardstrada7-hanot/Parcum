import { arcadeXp } from './settle.ts';

export const SLOT_SYMBOLS = [
  { id: 'oak', name: 'Gold Bars', glyph: 'bars', weight: 18 },
  { id: 'lantern', name: 'Golden Bell', glyph: 'bell', weight: 16 },
  { id: 'fountain', name: 'Cherries', glyph: 'cherries', weight: 14 },
  { id: 'clover', name: 'Lucky Clover', glyph: 'clover', weight: 12 },
  { id: 'crown', name: 'Royal Crown', glyph: 'crown', weight: 8 },
  { id: 'diamond', name: 'Diamond', glyph: 'diamond', weight: 6 },
  { id: 'seven', name: 'Lucky 7', glyph: 'seven', weight: 4 },
] as const;

export type SlotSymbolId = (typeof SLOT_SYMBOLS)[number]['id'];

export const SLOT_PAYTABLE: Record<SlotSymbolId, number> = {
  oak: 4,
  lantern: 5,
  fountain: 6,
  clover: 8,
  crown: 12,
  diamond: 18,
  seven: 30,
};

export const SLOT_LINES: Array<Array<[number, number]>> = [
  [[0, 0], [0, 1], [0, 2]],
  [[1, 0], [1, 1], [1, 2]],
  [[2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[2, 0], [1, 1], [0, 2]],
];

export type SlotGrid = SlotSymbolId[][];

function pickSymbol(rng: () => number): SlotSymbolId {
  const total = SLOT_SYMBOLS.reduce((sum, symbol) => sum + symbol.weight, 0);
  let roll = rng() * total;
  for (const symbol of SLOT_SYMBOLS) {
    roll -= symbol.weight;
    if (roll <= 0) return symbol.id;
  }
  return SLOT_SYMBOLS[0].id;
}

export function spinSlotGrid(rng: () => number = Math.random): SlotGrid {
  return [0, 1, 2].map(() => [pickSymbol(rng), pickSymbol(rng), pickSymbol(rng)]);
}

export function scoreSlots(grid: SlotGrid, bet: number): {
  payout: number;
  xp: number;
  wins: Array<{ line: number; symbol: SlotSymbolId; multiplier: number }>;
} {
  const lineBet = Math.max(1, Math.floor(bet / 5));
  const wins: Array<{ line: number; symbol: SlotSymbolId; multiplier: number }> = [];
  SLOT_LINES.forEach((line, index) => {
    const [a, b, c] = line.map(([row, col]) => grid[row][col]);
    if (a === b && b === c) {
      wins.push({ line: index, symbol: a, multiplier: SLOT_PAYTABLE[a] });
    }
  });
  const payout = wins.reduce((sum, win) => sum + win.multiplier * lineBet, 0);
  return { payout, xp: arcadeXp(payout > 0, payout), wins };
}

export function playSlots(bet: number, rng: () => number = Math.random) {
  const grid = spinSlotGrid(rng);
  return { grid, ...scoreSlots(grid, bet) };
}
