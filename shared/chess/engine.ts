export type ChessColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ChessMode = 'power' | 'classic';

export interface ChessPiece {
  type: PieceType;
  color: ChessColor;
}

export interface ChessMove {
  from: number;
  to: number;
  promotion?: PieceType;
}

export interface ChessState {
  board: Array<ChessPiece | null>;
  turn: ChessColor;
  castling: { wk: boolean; wq: boolean; bk: boolean; bq: boolean };
  ep: number | null;
  halfmove: number;
  fullmove: number;
  whiteShield: boolean;
  blackShield: boolean;
  mode: ChessMode;
}

export interface MoveResult {
  state: ChessState;
  captured: ChessPiece | null;
  shielded: boolean;
  check: boolean;
  promoted: boolean;
  from: number;
  to: number;
  piece: ChessPiece;
}

export const PIECE_POWERS: Record<PieceType, { name: string; detail: string }> = {
  p: { name: 'Vanguard Surge', detail: 'A fiery spark dash on capture, and a golden ascension beam when promoting.' },
  n: { name: 'Phantom Leap', detail: 'Arcs through the air with a cyan lightning trail and an electric burst on capture.' },
  b: { name: 'Prism Beam', detail: 'Fires a diagonal crystalline beam and prism shatter on capture.' },
  r: { name: 'Fortress Charge', detail: 'Seismic slam on capture. Once per match, Iron Shield deflects one non-King capture.' },
  q: { name: 'Supernova Strike', detail: 'Radiant cosmic burst and a golden ring on capture or check.' },
  k: { name: 'Royal Aura', detail: 'Golden crown pulse when escaping check or capturing.' },
};

const KNIGHT = [[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]];
const KING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function fileOf(square: number): number {
  return square % 8;
}

export function rankOf(square: number): number {
  return Math.floor(square / 8);
}

export function squareName(square: number): string {
  return `${'abcdefgh'[fileOf(square)]}${rankOf(square) + 1}`;
}

export function parseSquare(name: string): number {
  const file = 'abcdefgh'.indexOf(name[0] ?? '');
  const rank = Number(name[1]) - 1;
  return rank * 8 + file;
}

function onBoard(file: number, rank: number): boolean {
  return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

function opponent(color: ChessColor): ChessColor {
  return color === 'w' ? 'b' : 'w';
}

export function cloneState(state: ChessState): ChessState {
  return {
    board: state.board.map((piece) => (piece ? { ...piece } : null)),
    turn: state.turn,
    castling: { ...state.castling },
    ep: state.ep,
    halfmove: state.halfmove,
    fullmove: state.fullmove,
    whiteShield: state.whiteShield,
    blackShield: state.blackShield,
    mode: state.mode,
  };
}

export function startingState(mode: ChessMode = 'power'): ChessState {
  const board: Array<ChessPiece | null> = Array.from({ length: 64 }, () => null);
  const back: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let file = 0; file < 8; file += 1) {
    board[file] = { type: back[file], color: 'w' };
    board[8 + file] = { type: 'p', color: 'w' };
    board[48 + file] = { type: 'p', color: 'b' };
    board[56 + file] = { type: back[file], color: 'b' };
  }
  return {
    board,
    turn: 'w',
    castling: { wk: true, wq: true, bk: true, bq: true },
    ep: null,
    halfmove: 0,
    fullmove: 1,
    whiteShield: mode === 'power',
    blackShield: mode === 'power',
    mode,
  };
}

function kingSquare(state: ChessState, color: ChessColor): number {
  return state.board.findIndex((piece) => piece?.type === 'k' && piece.color === color);
}

export function isSquareAttacked(state: ChessState, square: number, by: ChessColor): boolean {
  const file = fileOf(square);
  const rank = rankOf(square);
  const pawnDir = by === 'w' ? 1 : -1;
  for (const df of [-1, 1]) {
    const f = file + df;
    const r = rank - pawnDir;
    if (onBoard(f, r)) {
      const piece = state.board[r * 8 + f];
      if (piece?.color === by && piece.type === 'p') return true;
    }
  }
  for (const [df, dr] of KNIGHT) {
    const f = file + df;
    const r = rank + dr;
    if (!onBoard(f, r)) continue;
    const piece = state.board[r * 8 + f];
    if (piece?.color === by && piece.type === 'n') return true;
  }
  for (const [df, dr] of KING) {
    const f = file + df;
    const r = rank + dr;
    if (!onBoard(f, r)) continue;
    const piece = state.board[r * 8 + f];
    if (piece?.color === by && piece.type === 'k') return true;
  }
  const slide = (dirs: number[][], types: PieceType[]) => {
    for (const [df, dr] of dirs) {
      let f = file + df;
      let r = rank + dr;
      while (onBoard(f, r)) {
        const piece = state.board[r * 8 + f];
        if (piece) {
          if (piece.color === by && types.includes(piece.type)) return true;
          break;
        }
        f += df;
        r += dr;
      }
    }
    return false;
  };
  return slide(BISHOP, ['b', 'q']) || slide(ROOK, ['r', 'q']);
}

export function inCheck(state: ChessState, color: ChessColor = state.turn): boolean {
  const king = kingSquare(state, color);
  return king >= 0 && isSquareAttacked(state, king, opponent(color));
}

function pushMove(moves: ChessMove[], from: number, to: number, promotion = false) {
  if (promotion) {
    for (const piece of ['q', 'r', 'b', 'n'] as PieceType[]) moves.push({ from, to, promotion: piece });
  } else {
    moves.push({ from, to });
  }
}

function pseudoMoves(state: ChessState): ChessMove[] {
  const moves: ChessMove[] = [];
  const color = state.turn;
  for (let from = 0; from < 64; from += 1) {
    const piece = state.board[from];
    if (!piece || piece.color !== color) continue;
    const file = fileOf(from);
    const rank = rankOf(from);
    if (piece.type === 'p') {
      const dir = color === 'w' ? 1 : -1;
      const start = color === 'w' ? 1 : 6;
      const promoRank = color === 'w' ? 7 : 0;
      const one = rank + dir;
      if (onBoard(file, one) && !state.board[one * 8 + file]) {
        pushMove(moves, from, one * 8 + file, one === promoRank);
        const two = rank + dir * 2;
        if (rank === start && !state.board[two * 8 + file]) pushMove(moves, from, two * 8 + file);
      }
      for (const df of [-1, 1]) {
        const f = file + df;
        const r = rank + dir;
        if (!onBoard(f, r)) continue;
        const to = r * 8 + f;
        const target = state.board[to];
        if (target && target.color !== color) pushMove(moves, from, to, r === promoRank);
        if (state.ep === to) pushMove(moves, from, to);
      }
    } else if (piece.type === 'n' || piece.type === 'k') {
      for (const [df, dr] of piece.type === 'n' ? KNIGHT : KING) {
        const f = file + df;
        const r = rank + dr;
        if (!onBoard(f, r)) continue;
        const target = state.board[r * 8 + f];
        if (!target || target.color !== color) pushMove(moves, from, r * 8 + f);
      }
    } else {
      const dirs = piece.type === 'b' ? BISHOP : piece.type === 'r' ? ROOK : [...BISHOP, ...ROOK];
      for (const [df, dr] of dirs) {
        let f = file + df;
        let r = rank + dr;
        while (onBoard(f, r)) {
          const to = r * 8 + f;
          const target = state.board[to];
          if (!target) pushMove(moves, from, to);
          else {
            if (target.color !== color) pushMove(moves, from, to);
            break;
          }
          f += df;
          r += dr;
        }
      }
    }
  }
  if (color === 'w' && !inCheck(state, 'w')) {
    if (state.castling.wk && !state.board[5] && !state.board[6] && !isSquareAttacked(state, 5, 'b') && !isSquareAttacked(state, 6, 'b')) {
      moves.push({ from: 4, to: 6 });
    }
    if (state.castling.wq && !state.board[1] && !state.board[2] && !state.board[3] && !isSquareAttacked(state, 3, 'b') && !isSquareAttacked(state, 2, 'b')) {
      moves.push({ from: 4, to: 2 });
    }
  }
  if (color === 'b' && !inCheck(state, 'b')) {
    if (state.castling.bk && !state.board[61] && !state.board[62] && !isSquareAttacked(state, 61, 'w') && !isSquareAttacked(state, 62, 'w')) {
      moves.push({ from: 60, to: 62 });
    }
    if (state.castling.bq && !state.board[57] && !state.board[58] && !state.board[59] && !isSquareAttacked(state, 59, 'w') && !isSquareAttacked(state, 58, 'w')) {
      moves.push({ from: 60, to: 58 });
    }
  }
  return moves;
}

function applyUnchecked(state: ChessState, move: ChessMove): MoveResult {
  const next = cloneState(state);
  const piece = next.board[move.from];
  if (!piece) throw new Error('No piece on that square.');
  const capturedSquare = piece.type === 'p' && state.ep === move.to && !state.board[move.to]
    ? move.to + (piece.color === 'w' ? -8 : 8)
    : move.to;
  const captured = next.board[capturedSquare];
  const shieldReady = next.mode === 'power' && captured?.type === 'r' && piece.type !== 'k'
    && ((captured.color === 'w' && next.whiteShield) || (captured.color === 'b' && next.blackShield));
  if (shieldReady && captured) {
    if (captured.color === 'w') next.whiteShield = false;
    else next.blackShield = false;
    next.turn = opponent(state.turn);
    if (state.turn === 'b') next.fullmove += 1;
    return {
      state: next,
      captured: null,
      shielded: true,
      check: inCheck(next, next.turn),
      promoted: false,
      from: move.from,
      to: move.to,
      piece,
    };
  }
  next.board[move.from] = null;
  if (capturedSquare !== move.to) next.board[capturedSquare] = null;
  const promoted = piece.type === 'p' && (rankOf(move.to) === 0 || rankOf(move.to) === 7);
  next.board[move.to] = { type: promoted ? (move.promotion ?? 'q') : piece.type, color: piece.color };
  if (piece.type === 'k' && Math.abs(move.to - move.from) === 2) {
    if (move.to === 6) {
      next.board[5] = next.board[7];
      next.board[7] = null;
    } else if (move.to === 2) {
      next.board[3] = next.board[0];
      next.board[0] = null;
    } else if (move.to === 62) {
      next.board[61] = next.board[63];
      next.board[63] = null;
    } else if (move.to === 58) {
      next.board[59] = next.board[56];
      next.board[56] = null;
    }
  }
  if (piece.type === 'k') {
    if (piece.color === 'w') {
      next.castling.wk = false;
      next.castling.wq = false;
    } else {
      next.castling.bk = false;
      next.castling.bq = false;
    }
  }
  if (move.from === 0 || move.to === 0) next.castling.wq = false;
  if (move.from === 7 || move.to === 7) next.castling.wk = false;
  if (move.from === 56 || move.to === 56) next.castling.bq = false;
  if (move.from === 63 || move.to === 63) next.castling.bk = false;
  next.ep = piece.type === 'p' && Math.abs(move.to - move.from) === 16 ? (move.from + move.to) / 2 : null;
  next.halfmove = piece.type === 'p' || captured ? 0 : next.halfmove + 1;
  next.turn = opponent(state.turn);
  if (state.turn === 'b') next.fullmove += 1;
  return {
    state: next,
    captured: captured ?? null,
    shielded: false,
    check: inCheck(next, next.turn),
    promoted,
    from: move.from,
    to: move.to,
    piece,
  };
}

export function legalMoves(state: ChessState): ChessMove[] {
  return pseudoMoves(state).filter((move) => {
    const result = applyUnchecked(state, move);
    return !inCheck(result.state, state.turn);
  });
}

export function findLegalMove(state: ChessState, from: number, to: number, promotion?: PieceType): ChessMove | null {
  const matches = legalMoves(state).filter((move) => move.from === from && move.to === to);
  if (!matches.length) return null;
  if (matches.some((move) => move.promotion)) {
    return matches.find((move) => move.promotion === (promotion ?? 'q')) ?? null;
  }
  return matches[0];
}

export function applyMove(state: ChessState, move: ChessMove): MoveResult {
  const legal = findLegalMove(state, move.from, move.to, move.promotion);
  if (!legal) throw new Error('That chess move is not legal.');
  return applyUnchecked(state, legal);
}

export type GameStatus = 'playing' | 'check' | 'checkmate' | 'stalemate';

export function gameStatus(state: ChessState): GameStatus {
  const moves = legalMoves(state);
  const checked = inCheck(state);
  if (!moves.length) return checked ? 'checkmate' : 'stalemate';
  return checked ? 'check' : 'playing';
}

export function moveLabel(move: ChessMove, result?: MoveResult): string {
  const capture = result?.captured || result?.shielded ? 'x' : '-';
  const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
  const shield = result?.shielded ? ' Iron Shield' : '';
  return `${squareName(move.from)}${capture}${squareName(move.to)}${promo}${shield}`;
}
