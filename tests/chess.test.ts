import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chooseAiMove } from '../shared/chess/ai.ts';
import { applyMove, findLegalMove, gameStatus, legalMoves, parseSquare, startingState } from '../shared/chess/engine.ts';
import { chessWinAnnouncement, nextElo } from '../shared/chess/elo.ts';
import { query, startDatabase } from '../server/db.ts';
import { playMatchMove, startAiMatch } from '../server/chess.ts';
import type { SessionUser } from '../server/auth.ts';

function user(id: string): SessionUser {
  return {
    id,
    username: 'tactician',
    email: null,
    displayName: 'Park Tactician',
    archetype: 'Explorer',
    bio: '',
    avatarHue: 142,
    avatarId: 'human-trail',
    xp: 0,
    chips: 500,
    interests: [],
    favoriteParks: [],
    notifyInterests: true,
    notifyFavorites: true,
    notifyInterestScope: 'selected',
    arcadeWins: 0,
    arcadePlays: 0,
    volunteerPoints: 0,
    volunteerHours: 0,
    guest: false,
    privacyShield: true,
    badges: [],
  };
}

describe('chess rules', () => {
  it('allows the opening pawn and knight moves and blocks an illegal leap', () => {
    const state = startingState('classic');
    expect(legalMoves(state).length).toBe(20);
    expect(findLegalMove(state, parseSquare('e2'), parseSquare('e4'))).toBeTruthy();
    expect(findLegalMove(state, parseSquare('g1'), parseSquare('f3'))).toBeTruthy();
    expect(findLegalMove(state, parseSquare('e2'), parseSquare('e5'))).toBeNull();
  });

  it('supports castling, en passant, and promotion squares', () => {
    let state = startingState('classic');
    state = applyMove(state, { from: parseSquare('e2'), to: parseSquare('e4') }).state;
    state = applyMove(state, { from: parseSquare('a7'), to: parseSquare('a6') }).state;
    state = applyMove(state, { from: parseSquare('e4'), to: parseSquare('e5') }).state;
    state = applyMove(state, { from: parseSquare('d7'), to: parseSquare('d5') }).state;
    expect(findLegalMove(state, parseSquare('e5'), parseSquare('d6'))).toBeTruthy();
    state = applyMove(state, { from: parseSquare('e5'), to: parseSquare('d6') }).state;
    expect(state.board[parseSquare('d5')]).toBeNull();

    const castle = startingState('classic');
    castle.board[parseSquare('f1')] = null;
    castle.board[parseSquare('g1')] = null;
    expect(findLegalMove(castle, parseSquare('e1'), parseSquare('g1'))).toBeTruthy();
    const promoted = applyMove(
      { ...startingState('classic'), board: startingState('classic').board.map((piece, index) => (index === parseSquare('a7') ? { type: 'p', color: 'w' } : index === parseSquare('a8') || (piece?.type === 'p' && piece.color === 'w') ? null : piece)), turn: 'w' },
      { from: parseSquare('a7'), to: parseSquare('a8'), promotion: 'q' },
    );
    expect(promoted.promoted).toBe(true);
    expect(promoted.state.board[parseSquare('a8')]?.type).toBe('q');
  });

  it('lets Iron Shield deflect one non-king rook capture', () => {
    const state = startingState('power');
    state.board = Array.from({ length: 64 }, () => null);
    state.board[parseSquare('e1')] = { type: 'k', color: 'w' };
    state.board[parseSquare('e8')] = { type: 'k', color: 'b' };
    state.board[parseSquare('a1')] = { type: 'r', color: 'b' };
    state.board[parseSquare('h8')] = { type: 'r', color: 'w' };
    state.board[parseSquare('d1')] = { type: 'q', color: 'w' };
    state.whiteShield = true;
    state.blackShield = true;
    state.turn = 'w';
    state.castling = { wk: false, wq: false, bk: false, bq: false };
    const shielded = applyMove(state, { from: parseSquare('d1'), to: parseSquare('a1') });
    expect(shielded.shielded).toBe(true);
    expect(shielded.state.board[parseSquare('a1')]?.type).toBe('r');
    expect(shielded.state.board[parseSquare('d1')]?.type).toBe('q');
    expect(shielded.state.blackShield).toBe(false);
    const kingTake = startingState('power');
    kingTake.board = Array.from({ length: 64 }, () => null);
    kingTake.board[parseSquare('a2')] = { type: 'k', color: 'w' };
    kingTake.board[parseSquare('h8')] = { type: 'k', color: 'b' };
    kingTake.board[parseSquare('a1')] = { type: 'r', color: 'b' };
    kingTake.turn = 'w';
    kingTake.blackShield = true;
    kingTake.castling = { wk: false, wq: false, bk: false, bq: false };
    const taken = applyMove(kingTake, { from: parseSquare('a2'), to: parseSquare('a1') });
    expect(taken.shielded).toBe(false);
    expect(taken.captured?.type).toBe('r');
  });

  it('detects fools mate and lets the AI pick a legal reply', () => {
    let state = startingState('classic');
    state = applyMove(state, { from: parseSquare('f2'), to: parseSquare('f3') }).state;
    state = applyMove(state, { from: parseSquare('e7'), to: parseSquare('e5') }).state;
    state = applyMove(state, { from: parseSquare('g2'), to: parseSquare('g4') }).state;
    state = applyMove(state, { from: parseSquare('d8'), to: parseSquare('h4') }).state;
    expect(gameStatus(state)).toBe('checkmate');
    const opening = startingState('classic');
    const reply = chooseAiMove(opening, 'casual', () => 0.9);
    expect(findLegalMove(opening, reply.from, reply.to, reply.promotion)).toBeTruthy();
  });
});

describe('chess ratings and announcements', () => {
  it('updates ELO upward after a win', () => {
    expect(nextElo(1200, 1200, 1)).toBe(1216);
    expect(chessWinAnnouncement({
      username: 'mira',
      opponent: 'Square Strategist AI',
      kind: 'ai',
      parkName: 'Rittenhouse Square',
      xp: 120,
      elo: 1224,
    })).toContain('ELO 1224');
  });
});

describe('chess persistence', () => {
  const userId = `chess-${Date.now()}`;

  beforeAll(async () => {
    await startDatabase();
    await query(
      `INSERT INTO users (id, username, email, display_name, archetype, bio, avatar_hue, xp, is_guest, privacy_shield, created_at)
       VALUES ($1, $2, $3, $4, 'Explorer', '', 142, 0, 0, 1, $5)`,
      [userId, `tactician${Date.now()}`, `${userId}@parcum.test`, 'Park Tactician', Date.now()],
    );
  });

  afterAll(async () => {
    await query('DELETE FROM messages WHERE kind = $1 AND meta LIKE $2', ['announcement', `%${userId}%`]);
    await query('DELETE FROM chess_matches WHERE white_id = $1 OR black_id = $1', [userId]);
    await query('DELETE FROM chess_ratings WHERE user_id = $1', [userId]);
    await query('DELETE FROM badges WHERE user_id = $1', [userId]);
    await query('DELETE FROM users WHERE id = $1', [userId]);
  });

  it('records a finished AI win and persists the global announcement', async () => {
    const match = await startAiMatch(user(userId), { parkName: 'Rittenhouse Square', mode: 'classic', difficulty: 'casual', color: 'b' });
    const board = match.state.board;
    board[parseSquare('f2')] = null;
    board[parseSquare('f3')] = { type: 'p', color: 'w' };
    board[parseSquare('g2')] = null;
    board[parseSquare('g4')] = { type: 'p', color: 'w' };
    board[parseSquare('e7')] = null;
    board[parseSquare('e5')] = { type: 'p', color: 'b' };
    board[parseSquare('d8')] = { type: 'q', color: 'b' };
    match.state.turn = 'b';
    match.state.castling = { wk: false, wq: false, bk: false, bq: false };
    await query('UPDATE chess_matches SET state = $1 WHERE id = $2', [JSON.stringify(match.state), match.id]);
    const played = await playMatchMove(user(userId), match.id, { from: parseSquare('d8'), to: parseSquare('h4') });
    expect(played.match.status).toBe('black');
    const rating = await query<{ wins: number; elo: number }>('SELECT wins, elo FROM chess_ratings WHERE user_id = $1', [userId]);
    expect(Number(rating[0]?.wins)).toBe(1);
    expect(Number(rating[0]?.elo)).toBeGreaterThan(1200);
    const announcements = await query<{ text: string }>(
      "SELECT text FROM messages WHERE channel = 'global' AND kind = 'announcement' AND meta LIKE $1",
      [`%${userId}%`],
    );
    expect(announcements.some((row) => row.text.includes('3D Park Chess'))).toBe(true);
  });
});
