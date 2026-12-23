import { announcementHandle } from '../shared/announce';
import { chooseAiMove, DIFFICULTY_ELO, DIFFICULTY_LABEL, type ChessDifficulty } from '../shared/chess/ai';
import {
  applyMove,
  gameStatus,
  moveLabel,
  startingState,
  type ChessMode,
  type ChessMove,
  type ChessState,
  type PieceType,
} from '../shared/chess/engine';
import { CHESS_DRAW_XP, CHESS_LOSS_XP, CHESS_WIN_XP, chessWinAnnouncement, nextElo, STARTING_ELO } from '../shared/chess/elo';
import { announceGlobal } from './announce';
import { awardBadge, newId, type SessionUser } from './auth';
import { query } from './db';

export interface ChessMatchView {
  id: string;
  parkId: string | null;
  parkName: string | null;
  mode: ChessMode;
  kind: 'ai' | 'multi';
  difficulty: ChessDifficulty | null;
  whiteId: string | null;
  blackId: string | null;
  whiteName: string;
  blackName: string;
  state: ChessState;
  status: string;
  winnerId: string | null;
  history: string[];
  yourColor: 'w' | 'b' | null;
}

type Broadcaster = (userIds: string[], payload: unknown) => void;
let broadcastChess: Broadcaster | null = null;

export function setChessBroadcaster(fn: Broadcaster): void {
  broadcastChess = fn;
}

function parseState(raw: string): ChessState {
  return JSON.parse(raw) as ChessState;
}

async function ensureRating(userId: string) {
  await query(
    'INSERT INTO chess_ratings (user_id, elo, wins, losses, draws, win_streak, best_streak, powers_used) VALUES ($1,$2,0,0,0,0,0,0) ON CONFLICT (user_id) DO NOTHING',
    [userId, STARTING_ELO],
  );
  const rows = await query<{ elo: number; wins: number; losses: number; draws: number; win_streak: number; best_streak: number; powers_used: number }>(
    'SELECT elo, wins, losses, draws, win_streak, best_streak, powers_used FROM chess_ratings WHERE user_id = $1',
    [userId],
  );
  return rows[0];
}

function viewMatch(row: Record<string, unknown>, userId: string | null): ChessMatchView {
  const whiteId = row.white_id ? String(row.white_id) : null;
  const blackId = row.black_id ? String(row.black_id) : null;
  return {
    id: String(row.id),
    parkId: row.park_id ? String(row.park_id) : null,
    parkName: row.park_name ? String(row.park_name) : null,
    mode: row.mode === 'classic' ? 'classic' : 'power',
    kind: row.kind === 'multi' ? 'multi' : 'ai',
    difficulty: row.difficulty === 'casual' || row.difficulty === 'strategist' || row.difficulty === 'grandmaster' ? row.difficulty : null,
    whiteId,
    blackId,
    whiteName: String(row.white_name),
    blackName: String(row.black_name),
    state: parseState(String(row.state)),
    status: String(row.status),
    winnerId: row.winner_id ? String(row.winner_id) : null,
    history: JSON.parse(String(row.history ?? '[]')) as string[],
    yourColor: userId && userId === whiteId ? 'w' : userId && userId === blackId ? 'b' : null,
  };
}

async function loadMatch(id: string): Promise<Record<string, unknown>> {
  const rows = await query<Record<string, unknown>>('SELECT * FROM chess_matches WHERE id = $1', [id]);
  if (!rows[0]) throw new Error('That chess match was not found.');
  return rows[0];
}

async function saveMatch(id: string, state: ChessState, status: string, history: string[], winnerId: string | null) {
  await query(
    'UPDATE chess_matches SET state = $1, status = $2, history = $3, winner_id = $4, updated_at = $5 WHERE id = $6',
    [JSON.stringify(state), status, JSON.stringify(history), winnerId, Date.now(), id],
  );
}

async function settlePlayer(userId: string, opponentElo: number, score: 0 | 0.5 | 1, powers: number) {
  const rating = await ensureRating(userId);
  const elo = nextElo(Number(rating.elo), opponentElo, score);
  const wins = Number(rating.wins) + (score === 1 ? 1 : 0);
  const losses = Number(rating.losses) + (score === 0 ? 1 : 0);
  const draws = Number(rating.draws) + (score === 0.5 ? 1 : 0);
  const streak = score === 1 ? Number(rating.win_streak) + 1 : 0;
  const best = Math.max(Number(rating.best_streak), streak);
  await query(
    'UPDATE chess_ratings SET elo = $1, wins = $2, losses = $3, draws = $4, win_streak = $5, best_streak = $6, powers_used = powers_used + $7 WHERE user_id = $8',
    [elo, wins, losses, draws, streak, best, powers, userId],
  );
  const xp = score === 1 ? CHESS_WIN_XP : score === 0.5 ? CHESS_DRAW_XP : CHESS_LOSS_XP;
  await query('UPDATE users SET xp = xp + $1 WHERE id = $2', [xp, userId]);
  if (score === 1) {
    await awardBadge(userId, 'park-tactician', 60);
    if (wins >= 10) await awardBadge(userId, 'chess-grandmaster', 140);
  }
  return { elo, xp, wins };
}

async function finishIfNeeded(row: Record<string, unknown>, state: ChessState, history: string[], powers: number) {
  const status = gameStatus(state);
  if (status !== 'checkmate' && status !== 'stalemate') {
    await saveMatch(String(row.id), state, 'active', history, null);
    return { status: 'active' as const, state };
  }
  const winnerColor = status === 'checkmate' ? (state.turn === 'w' ? 'b' : 'w') : null;
  const winnerId = winnerColor === 'w' ? (row.white_id ? String(row.white_id) : null) : winnerColor === 'b' ? (row.black_id ? String(row.black_id) : null) : null;
  const resultStatus = status === 'stalemate' ? 'draw' : winnerColor === 'w' ? 'white' : 'black';
  await saveMatch(String(row.id), state, resultStatus, history, winnerId);
  const whiteId = row.white_id ? String(row.white_id) : null;
  const blackId = row.black_id ? String(row.black_id) : null;
  if (row.kind === 'ai') {
    const humanId = whiteId ?? blackId;
    if (humanId) {
      const difficulty = (row.difficulty as ChessDifficulty) || 'strategist';
      const humanIsWhite = Boolean(whiteId);
      const score: 0 | 0.5 | 1 = status === 'stalemate' ? 0.5 : (winnerColor === 'w') === humanIsWhite ? 1 : 0;
      const settled = await settlePlayer(humanId, DIFFICULTY_ELO[difficulty], score, powers);
      if (score === 1) {
        const people = await query<{ username: string | null; display_name: string }>('SELECT username, display_name FROM users WHERE id = $1', [humanId]);
        const person = people[0];
        if (person) {
          await announceGlobal(
            chessWinAnnouncement({
              username: announcementHandle(person.username, person.display_name),
              opponent: `${DIFFICULTY_LABEL[difficulty]} AI`,
              kind: 'ai',
              parkName: String(row.park_name ?? 'the park'),
              xp: settled.xp,
              elo: settled.elo,
            }),
            {
              celebrateUserId: humanId,
              celebrateName: person.display_name,
              chess: 'ai',
              elo: String(settled.elo),
            },
          );
        }
      }
    }
  } else if (whiteId && blackId) {
    const white = await ensureRating(whiteId);
    const black = await ensureRating(blackId);
    const whiteScore: 0 | 0.5 | 1 = status === 'stalemate' ? 0.5 : winnerColor === 'w' ? 1 : 0;
    const blackScore: 0 | 0.5 | 1 = status === 'stalemate' ? 0.5 : winnerColor === 'b' ? 1 : 0;
    const whiteSettled = await settlePlayer(whiteId, Number(black.elo), whiteScore, powers);
    await settlePlayer(blackId, Number(white.elo), blackScore, powers);
    if (winnerId) {
      const winner = await query<{ username: string | null; display_name: string }>('SELECT username, display_name FROM users WHERE id = $1', [winnerId]);
      const loserId = winnerId === whiteId ? blackId : whiteId;
      const loser = await query<{ username: string | null; display_name: string }>('SELECT username, display_name FROM users WHERE id = $1', [loserId]);
      if (winner[0] && loser[0]) {
        await announceGlobal(
          chessWinAnnouncement({
            username: announcementHandle(winner[0].username, winner[0].display_name),
            opponent: announcementHandle(loser[0].username, loser[0].display_name),
            kind: 'multi',
            parkName: String(row.park_name ?? 'the park'),
            xp: whiteSettled.xp,
            elo: winnerId === whiteId ? whiteSettled.elo : (await ensureRating(winnerId)).elo,
          }),
          {
            celebrateUserId: winnerId,
            celebrateName: winner[0].display_name,
            chess: 'multi',
          },
        );
      }
    }
  }
  return { status: resultStatus, state };
}

function notify(match: ChessMatchView) {
  const ids = [match.whiteId, match.blackId].filter((id): id is string => Boolean(id));
  broadcastChess?.(ids, { type: 'chess', match });
}

export async function startAiMatch(user: SessionUser, input: { parkId?: string; parkName?: string; mode?: string; difficulty?: string; color?: string }) {
  const mode: ChessMode = input.mode === 'classic' ? 'classic' : 'power';
  const difficulty: ChessDifficulty = input.difficulty === 'casual' || input.difficulty === 'grandmaster' ? input.difficulty : 'strategist';
  const humanWhite = input.color !== 'b';
  let state = startingState(mode);
  const history: string[] = [];
  if (!humanWhite) {
    const aiMove = chooseAiMove(state, difficulty);
    const played = applyMove(state, aiMove);
    state = played.state;
    history.push(moveLabel(aiMove, played));
  }
  const id = newId('chess');
  await query(
    `INSERT INTO chess_matches (id, park_id, park_name, mode, kind, difficulty, white_id, black_id, white_name, black_name, state, status, winner_id, history, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'ai',$5,$6,$7,$8,$9,$10,'active',NULL,$11,$12,$12)`,
    [
      id,
      input.parkId ?? null,
      input.parkName ?? null,
      mode,
      difficulty,
      humanWhite ? user.id : null,
      humanWhite ? null : user.id,
      humanWhite ? user.displayName : `${DIFFICULTY_LABEL[difficulty]} AI`,
      humanWhite ? `${DIFFICULTY_LABEL[difficulty]} AI` : user.displayName,
      JSON.stringify(state),
      JSON.stringify(history),
      Date.now(),
    ],
  );
  await ensureRating(user.id);
  return viewMatch(await loadMatch(id), user.id);
}

export async function playMatchMove(user: SessionUser, matchId: string, move: ChessMove) {
  const row = await loadMatch(matchId);
  if (String(row.status) !== 'active') throw new Error('That chess match is already finished.');
  const state = parseState(String(row.state));
  const yourColor = row.white_id === user.id ? 'w' : row.black_id === user.id ? 'b' : null;
  if (!yourColor || state.turn !== yourColor) throw new Error('It is not your turn.');
  const played = applyMove(state, move);
  const history = [...(JSON.parse(String(row.history ?? '[]')) as string[]), moveLabel(move, played)];
  let next = played.state;
  let powers = played.shielded || played.captured ? 1 : 0;
  if (row.kind === 'ai' && gameStatus(next) !== 'checkmate' && gameStatus(next) !== 'stalemate') {
    const difficulty = (row.difficulty as ChessDifficulty) || 'strategist';
    const aiMove = chooseAiMove(next, difficulty);
    const aiPlayed = applyMove(next, aiMove);
    next = aiPlayed.state;
    history.push(moveLabel(aiMove, aiPlayed));
    if (aiPlayed.shielded || aiPlayed.captured) powers += 1;
  }
  await finishIfNeeded(row, next, history, powers);
  const match = viewMatch(await loadMatch(matchId), user.id);
  notify(match);
  return { match, last: played };
}

export async function resignMatch(user: SessionUser, matchId: string) {
  const row = await loadMatch(matchId);
  if (String(row.status) !== 'active') throw new Error('That chess match is already finished.');
  const yourColor = row.white_id === user.id ? 'w' : row.black_id === user.id ? 'b' : null;
  if (!yourColor) throw new Error('You are not seated at this chess table.');
  const winnerId = yourColor === 'w' ? (row.black_id ? String(row.black_id) : null) : (row.white_id ? String(row.white_id) : null);
  await saveMatch(matchId, parseState(String(row.state)), 'resign', JSON.parse(String(row.history ?? '[]')) as string[], winnerId);
  if (row.kind === 'ai') {
    const difficulty = (row.difficulty as ChessDifficulty) || 'strategist';
    await settlePlayer(user.id, DIFFICULTY_ELO[difficulty], 0, 0);
  } else if (row.white_id && row.black_id && winnerId) {
    const white = await ensureRating(String(row.white_id));
    const black = await ensureRating(String(row.black_id));
    const winnerIsWhite = winnerId === String(row.white_id);
    await settlePlayer(String(row.white_id), Number(black.elo), winnerIsWhite ? 1 : 0, 0);
    await settlePlayer(String(row.black_id), Number(white.elo), winnerIsWhite ? 0 : 1, 0);
    const winner = await query<{ username: string | null; display_name: string }>('SELECT username, display_name FROM users WHERE id = $1', [winnerId]);
    const loser = await query<{ username: string | null; display_name: string }>('SELECT username, display_name FROM users WHERE id = $1', [user.id]);
    if (winner[0] && loser[0]) {
      await announceGlobal(
        chessWinAnnouncement({
          username: announcementHandle(winner[0].username, winner[0].display_name),
          opponent: announcementHandle(loser[0].username, loser[0].display_name),
          kind: 'multi',
          parkName: String(row.park_name ?? 'the park'),
          xp: CHESS_WIN_XP,
          elo: (await ensureRating(winnerId)).elo,
        }),
        { celebrateUserId: winnerId, celebrateName: winner[0].display_name, chess: 'multi' },
      );
    }
  }
  const match = viewMatch(await loadMatch(matchId), user.id);
  notify(match);
  return match;
}

export async function chessLobby(user: SessionUser) {
  const tables = await query<Record<string, unknown>>(
    "SELECT * FROM chess_tables WHERE status = 'open' ORDER BY created_at DESC LIMIT 30",
  );
  const rating = await ensureRating(user.id);
  return {
    rating,
    tables: tables.map((row) => ({
      id: String(row.id),
      hostId: String(row.host_id),
      hostName: String(row.host_name),
      parkName: row.park_name ? String(row.park_name) : null,
      mode: String(row.mode),
      challengeUsername: row.challenge_username ? String(row.challenge_username) : null,
    })),
  };
}

export async function createChessTable(user: SessionUser, input: { parkId?: string; parkName?: string; mode?: string; username?: string }) {
  const id = newId('table');
  const challenge = input.username ? String(input.username).replace(/^@/, '').trim().toLowerCase() : null;
  await query(
    'INSERT INTO chess_tables (id, host_id, host_name, park_id, park_name, mode, challenge_username, status, match_id, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULL,$9)',
    [id, user.id, user.displayName, input.parkId ?? null, input.parkName ?? null, input.mode === 'classic' ? 'classic' : 'power', challenge, 'open', Date.now()],
  );
  broadcastChess?.([], { type: 'chess-lobby' });
  return { id };
}

export async function joinChessTable(user: SessionUser, tableId: string) {
  const rows = await query<Record<string, unknown>>('SELECT * FROM chess_tables WHERE id = $1', [tableId]);
  const table = rows[0];
  if (!table || String(table.status) !== 'open') throw new Error('That chess table is no longer open.');
  if (String(table.host_id) === user.id) throw new Error('You already host this table.');
  if (table.challenge_username) {
    const wanted = String(table.challenge_username).toLowerCase();
    if ((user.username ?? '').toLowerCase() !== wanted) throw new Error('This table is reserved for a challenged friend.');
  }
  const matchId = newId('chess');
  const mode: ChessMode = table.mode === 'classic' ? 'classic' : 'power';
  const state = startingState(mode);
  await query(
    `INSERT INTO chess_matches (id, park_id, park_name, mode, kind, difficulty, white_id, black_id, white_name, black_name, state, status, winner_id, history, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'multi',NULL,$5,$6,$7,$8,$9,'active',NULL,'[]',$10,$10)`,
    [matchId, table.park_id ?? null, table.park_name ?? null, mode, table.host_id, user.id, table.host_name, user.displayName, JSON.stringify(state), Date.now()],
  );
  await query("UPDATE chess_tables SET status = 'playing', match_id = $1 WHERE id = $2", [matchId, tableId]);
  await ensureRating(user.id);
  await ensureRating(String(table.host_id));
  const match = viewMatch(await loadMatch(matchId), user.id);
  broadcastChess?.([String(table.host_id), user.id], { type: 'chess', match: viewMatch(await loadMatch(matchId), String(table.host_id)) });
  broadcastChess?.([], { type: 'chess-lobby' });
  return match;
}

export async function rematch(user: SessionUser, matchId: string) {
  const row = await loadMatch(matchId);
  if (String(row.status) === 'active') throw new Error('Finish this match before a rematch.');
  if (row.kind === 'ai') {
    return startAiMatch(user, {
      parkId: row.park_id ? String(row.park_id) : undefined,
      parkName: row.park_name ? String(row.park_name) : undefined,
      mode: String(row.mode),
      difficulty: String(row.difficulty ?? 'strategist'),
      color: row.white_id === user.id ? 'w' : 'b',
    });
  }
  if (row.white_id !== user.id && row.black_id !== user.id) throw new Error('You are not seated at this chess table.');
  const nextId = newId('chess');
  const mode: ChessMode = row.mode === 'classic' ? 'classic' : 'power';
  await query(
    `INSERT INTO chess_matches (id, park_id, park_name, mode, kind, difficulty, white_id, black_id, white_name, black_name, state, status, winner_id, history, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'multi',NULL,$5,$6,$7,$8,$9,'active',NULL,'[]',$10,$10)`,
    [nextId, row.park_id ?? null, row.park_name ?? null, mode, row.black_id, row.white_id, row.black_name, row.white_name, JSON.stringify(startingState(mode)), Date.now()],
  );
  const match = viewMatch(await loadMatch(nextId), user.id);
  notify(viewMatch(await loadMatch(nextId), String(row.white_id)));
  return match;
}

export async function getMatch(user: SessionUser, matchId: string) {
  return viewMatch(await loadMatch(matchId), user.id);
}

export async function chessLeaderboard(userId: string | null) {
  const rows = await query<{ user_id: string; elo: number; wins: number; losses: number; draws: number; win_streak: number; display_name: string; username: string | null }>(
    `SELECT r.user_id, r.elo, r.wins, r.losses, r.draws, r.win_streak, u.display_name, u.username
     FROM chess_ratings r JOIN users u ON u.id = r.user_id
     ORDER BY r.elo DESC, r.wins DESC LIMIT 25`,
  );
  const ranked = rows.map((row, index) => ({
    rank: index + 1,
    userId: row.user_id,
    name: row.display_name,
    username: row.username,
    elo: Number(row.elo),
    wins: Number(row.wins),
    losses: Number(row.losses),
    draws: Number(row.draws),
    streak: Number(row.win_streak),
    you: row.user_id === userId,
  }));
  let you = ranked.find((row) => row.you) ?? null;
  if (userId && !you) {
    const rating = await ensureRating(userId);
    const better = await query<{ count: number }>('SELECT COUNT(*) as count FROM chess_ratings WHERE elo > $1', [rating.elo]);
    you = {
      rank: Number(better[0]?.count ?? 0) + 1,
      userId,
      name: 'You',
      username: null,
      elo: Number(rating.elo),
      wins: Number(rating.wins),
      losses: Number(rating.losses),
      draws: Number(rating.draws),
      streak: Number(rating.win_streak),
      you: true,
    };
  }
  return { leaders: ranked, you };
}

export function parseChessMove(body: unknown): ChessMove {
  const raw = body as { from?: number; to?: number; promotion?: string };
  const from = Number(raw?.from);
  const to = Number(raw?.to);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 63 || to < 0 || to > 63) {
    throw new Error('Choose a legal chess move.');
  }
  const promotion = raw?.promotion === 'q' || raw?.promotion === 'r' || raw?.promotion === 'b' || raw?.promotion === 'n' ? (raw.promotion as PieceType) : undefined;
  return { from, to, promotion };
}
