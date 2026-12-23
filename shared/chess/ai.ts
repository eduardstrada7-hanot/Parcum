import { applyMove, legalMoves, type ChessMove, type ChessState, type PieceType } from './engine.ts';

export type ChessDifficulty = 'casual' | 'strategist' | 'grandmaster';

export const DIFFICULTY_LABEL: Record<ChessDifficulty, string> = {
  casual: 'Park Casual',
  strategist: 'Square Strategist',
  grandmaster: 'Grandmaster',
};

export const DIFFICULTY_ELO: Record<ChessDifficulty, number> = {
  casual: 1000,
  strategist: 1300,
  grandmaster: 1600,
};

const VALUE: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

function evaluate(state: ChessState): number {
  let score = 0;
  for (let square = 0; square < 64; square += 1) {
    const piece = state.board[square];
    if (!piece) continue;
    const center = 3.5 - Math.abs(3.5 - (square % 8)) + (3.5 - Math.abs(3.5 - Math.floor(square / 8)));
    const value = VALUE[piece.type] + (piece.type === 'p' || piece.type === 'n' ? center * 4 : center);
    score += piece.color === 'w' ? value : -value;
  }
  return state.turn === 'w' ? score : -score;
}

function ordered(state: ChessState): ChessMove[] {
  return legalMoves(state).sort((a, b) => {
    const captureA = state.board[a.to] ? VALUE[state.board[a.to]!.type] : 0;
    const captureB = state.board[b.to] ? VALUE[state.board[b.to]!.type] : 0;
    return captureB - captureA;
  });
}

function search(state: ChessState, depth: number, alpha: number, beta: number): number {
  const moves = ordered(state);
  if (depth === 0 || moves.length === 0) {
    if (!moves.length) return evaluate(state) - 800;
    return evaluate(state);
  }
  let best = -Infinity;
  for (const move of moves) {
    const next = applyMove(state, move).state;
    const score = -search(next, depth - 1, -beta, -alpha);
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseAiMove(state: ChessState, difficulty: ChessDifficulty, rng: () => number = Math.random): ChessMove {
  const moves = ordered(state);
  if (!moves.length) throw new Error('No legal chess moves.');
  if (difficulty === 'casual' && rng() < 0.35) return moves[Math.floor(rng() * moves.length)];
  const depth = difficulty === 'casual' ? 1 : difficulty === 'strategist' ? 2 : 3;
  let best = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    const next = applyMove(state, move).state;
    const score = -search(next, depth - 1, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}
