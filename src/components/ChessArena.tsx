import { useEffect, useMemo, useState } from 'react';
import { DIFFICULTY_LABEL, type ChessDifficulty } from '../../shared/chess/ai.ts';
import { findLegalMove, gameStatus, legalMoves, PIECE_POWERS, type ChessMode, type ChessState, type PieceType } from '../../shared/chess/engine.ts';
import { backend } from '../lib/backend.ts';
import { chessMuted, chessSounds, setChessMuted } from '../lib/chessAudio.ts';
import { useParcumStore } from '../store/useParcumStore.ts';
import { ChessBoard3D, type ChessEffect } from './ChessBoard3D.tsx';

interface MatchView {
  id: string;
  parkName: string | null;
  mode: ChessMode;
  kind: 'ai' | 'multi';
  difficulty: ChessDifficulty | null;
  whiteName: string;
  blackName: string;
  state: ChessState;
  status: string;
  history: string[];
  yourColor: 'w' | 'b' | null;
}

type Tab = 'play' | 'lobby' | 'leaders';

export function ChessArena() {
  const setPanel = useParcumStore((s) => s.setPanel);
  const authUser = useParcumStore((s) => s.authUser);
  const continueAsGuest = useParcumStore((s) => s.continueAsGuest);
  const profile = useParcumStore((s) => s.profile);
  const parks = useParcumStore((s) => s.parks);
  const parkId = useParcumStore((s) => s.selectedParkId);
  const chessMatch = useParcumStore((s) => s.chessMatch);
  const setChessMatch = useParcumStore((s) => s.setChessMatch);
  const refreshSocial = useParcumStore((s) => s.refreshSocial);
  const park = parks.find((item) => item.id === parkId);
  const [tab, setTab] = useState<Tab>('play');
  const [mode, setMode] = useState<ChessMode>('power');
  const [difficulty, setDifficulty] = useState<ChessDifficulty>('strategist');
  const [match, setMatch] = useState<MatchView | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: number; to: number } | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [muted, setMuted] = useState(chessMuted());
  const [banner, setBanner] = useState('Power Chess is ready. Classic rules stay one toggle away.');
  const [effect, setEffect] = useState<ChessEffect | null>(null);
  const [lobby, setLobby] = useState<Array<{ id: string; hostName: string; parkName: string | null; mode: string; challengeUsername: string | null }>>([]);
  const [leaders, setLeaders] = useState<Array<{ rank: number; name: string; elo: number; wins: number; you: boolean }>>([]);
  const [friend, setFriend] = useState('');
  const state = match?.state;
  const targets = useMemo(() => {
    if (!state || selected == null) return [];
    return legalMoves(state).filter((move) => move.from === selected).map((move) => move.to);
  }, [state, selected]);
  const selectedPiece = selected != null ? state?.board[selected] : null;

  useEffect(() => {
    if (!authUser) void continueAsGuest(profile.name);
  }, [authUser, continueAsGuest, profile.name]);

  useEffect(() => {
    if (chessMatch) setMatch(chessMatch as MatchView);
  }, [chessMatch]);

  useEffect(() => {
    if (tab === 'lobby') void backend.chessLobby().then((data) => setLobby(data.tables)).catch(() => undefined);
    if (tab === 'leaders') void backend.chessLeaderboard().then((data) => setLeaders(data.leaders)).catch(() => undefined);
  }, [tab, match?.status]);

  const applyMatch = (next: MatchView, last?: { captured?: unknown; shielded?: boolean; check?: boolean; promoted?: boolean; from?: number; to?: number; piece?: { type: PieceType } }) => {
    setMatch(next);
    setChessMatch(next);
    setSelected(null);
    if (last?.piece) {
      setEffect({
        from: last.from ?? 0,
        to: last.to ?? 0,
        piece: last.piece.type,
        captured: Boolean(last.captured),
        shielded: Boolean(last.shielded),
        check: Boolean(last.check),
        promoted: Boolean(last.promoted),
      });
      if (last.shielded) chessSounds.shield();
      else if (last.captured) chessSounds.capture();
      else if (last.piece.type === 'n') chessSounds.knight();
      else chessSounds.move();
      if (last.check) chessSounds.check();
      const power = PIECE_POWERS[last.piece.type].name;
      setBanner(last.shielded ? 'Iron Shield deflected the capture!' : last.captured ? `${power}!` : last.check ? 'Check!' : `${power} ready`);
    }
    if (next.status !== 'active') {
      chessSounds.win();
      void refreshSocial();
      setBanner(next.status === 'draw' ? 'Stalemate. The park table is drawn.' : 'Match complete.');
    }
  };

  const startAi = async () => {
    try {
      const result = await backend.chessAiStart({ parkId: park?.id, parkName: park?.name, mode, difficulty, color: 'w' });
      applyMatch(result.match as MatchView);
      setFlipped(false);
      setBanner(`Playing ${DIFFICULTY_LABEL[difficulty]} · ${mode === 'power' ? 'Power Chess' : 'Classic'}`);
    } catch (error) {
      setBanner(error instanceof Error ? error.message : 'Could not start chess.');
    }
  };

  const play = async (from: number, to: number, promotion?: PieceType) => {
    if (!match) return;
    try {
      const result = await backend.chessMove(match.id, { from, to, promotion });
      applyMatch(result.match as MatchView, result.last as { captured?: unknown; shielded?: boolean; check?: boolean; promoted?: boolean; from?: number; to?: number; piece?: { type: PieceType } });
    } catch (error) {
      setBanner(error instanceof Error ? error.message : 'Illegal move.');
    }
  };

  const onSquare = (square: number) => {
    if (!match || !state || match.status !== 'active') return;
    if (match.yourColor && state.turn !== match.yourColor) return;
    if (selected == null) {
      if (state.board[square]?.color === state.turn) setSelected(square);
      return;
    }
    if (square === selected) {
      setSelected(null);
      return;
    }
    const legal = findLegalMove(state, selected, square);
    if (!legal) {
      if (state.board[square]?.color === state.turn) setSelected(square);
      return;
    }
    if (legal.promotion) {
      setPendingPromo({ from: selected, to: square });
      return;
    }
    void play(selected, square);
  };

  const status = state ? gameStatus(state) : 'playing';

  return (
    <div className="chess-shell absolute inset-0 z-20 overflow-auto p-4 pt-20 pb-28">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className="ghost-btn !px-3 !py-1 text-sm" onClick={() => setPanel('none')}>← Back to Park</button>
          <span className="chip active">3D Park Chess · Power or Classic</span>
          <button className="chip" onClick={() => { const next = !muted; setChessMuted(next); setMuted(next); }}>{muted ? 'Sound off' : 'Sound on'}</button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(['play', 'lobby', 'leaders'] as Tab[]).map((item) => (
            <button key={item} className={`chip ${tab === item ? 'active' : ''}`} onClick={() => setTab(item)}>
              {item === 'play' ? 'Arena' : item === 'lobby' ? 'Multiplayer Lobby' : 'Leaderboard'}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-[var(--gold-2)]">{banner}</p>
        {tab === 'play' && (
          <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_280px]">
            <div className="chess-stage">
              {state ? (
                <ChessBoard3D
                  state={state}
                  selected={selected}
                  targets={targets}
                  lastMove={null}
                  effect={effect}
                  flipped={flipped || match?.yourColor === 'b'}
                  onSquare={onSquare}
                />
              ) : (
                <div className="grid h-full place-items-center text-sm text-[var(--muted)]">Start a match to raise the 3D board.</div>
              )}
            </div>
            <aside className="panel rounded-3xl p-3">
              <div className="flex flex-wrap gap-2">
                <button className={`chip ${mode === 'power' ? 'active' : ''}`} onClick={() => setMode('power')}>Power Chess</button>
                <button className={`chip ${mode === 'classic' ? 'active' : ''}`} onClick={() => setMode('classic')}>Classic</button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {(Object.keys(DIFFICULTY_LABEL) as ChessDifficulty[]).map((level) => (
                  <button key={level} className={`chip ${difficulty === level ? 'active' : ''}`} onClick={() => setDifficulty(level)}>{DIFFICULTY_LABEL[level]}</button>
                ))}
              </div>
              <button className="gold-btn mt-3 w-full" onClick={() => void startAi()}>Play vs Computer</button>
              <div className="mt-2 flex flex-wrap gap-2">
                <button className="ghost-btn !py-1 text-xs" onClick={() => setFlipped((value) => !value)}>Flip board</button>
                {match && match.status === 'active' && <button className="ghost-btn !py-1 text-xs" onClick={() => void backend.chessResign(match.id).then((result) => applyMatch(result.match as MatchView))}>Resign</button>}
                {match && match.status !== 'active' && <button className="emerald-btn !py-1 text-xs" onClick={() => void backend.chessRematch(match.id).then((result) => applyMatch(result.match as MatchView))}>Rematch</button>}
              </div>
              {match && <p className="mt-2 text-xs text-[var(--muted)]">{match.whiteName} vs {match.blackName} · {status} · {state?.turn === 'w' ? 'White' : 'Black'} to move</p>}
              {selectedPiece && (
                <div className="mt-3 rounded-2xl border border-[var(--line)] p-2">
                  <p className="text-xs text-[var(--muted)]">Selected Piece Power</p>
                  <p className="text-sm text-[var(--cyan)]">{PIECE_POWERS[selectedPiece.type].name}</p>
                  <p className="text-xs text-[var(--muted)]">{PIECE_POWERS[selectedPiece.type].detail}</p>
                  {selectedPiece.type === 'r' && state?.mode === 'power' && (
                    <p className="mt-1 text-xs text-[var(--gold-2)]">Iron Shield {((selectedPiece.color === 'w' ? state.whiteShield : state.blackShield) ? 'ready' : 'spent')}</p>
                  )}
                </div>
              )}
              <h4 className="mt-3 text-sm text-[var(--leaf)]">Move history</h4>
              <ol className="mt-1 max-h-40 overflow-auto text-xs text-[var(--muted)]">
                {(match?.history ?? []).map((item, index) => <li key={`${item}-${index}`}>{index + 1}. {item}</li>)}
              </ol>
              <h4 className="mt-3 text-sm text-[var(--leaf)]">Captured</h4>
              <p className="text-xs text-[var(--muted)]">{capturedLabel(match?.history ?? [])}</p>
            </aside>
          </div>
        )}
        {tab === 'lobby' && (
          <div className="panel mt-3 rounded-3xl p-4">
            <div className="flex flex-wrap gap-2">
              <button className="emerald-btn" onClick={() => void backend.chessCreateTable({ parkId: park?.id, parkName: park?.name, mode }).then(() => backend.chessLobby()).then((data) => setLobby(data.tables))}>Create Open Table</button>
              <input className="rounded-full border border-[var(--line)] bg-transparent px-3 py-2 text-sm" placeholder="Challenge @username" value={friend} onChange={(e) => setFriend(e.target.value)} />
              <button className="gold-btn" onClick={() => void backend.chessCreateTable({ parkId: park?.id, parkName: park?.name, mode, username: friend }).then(() => backend.chessLobby()).then((data) => setLobby(data.tables))}>Challenge Friend</button>
            </div>
            <div className="mt-3 grid gap-2">
              {lobby.length === 0 && <p className="text-sm text-[var(--muted)]">No open tables yet.</p>}
              {lobby.map((table) => (
                <div key={table.id} className="flex items-center justify-between rounded-2xl border border-[var(--line)] p-2 text-sm">
                  <span>{table.hostName} · {table.parkName ?? 'Park'} · {table.mode}{table.challengeUsername ? ` · @${table.challengeUsername}` : ''}</span>
                  <button className="chip" onClick={() => void backend.chessJoinTable(table.id).then((result) => { applyMatch(result.match as MatchView); setTab('play'); })}>Join</button>
                </div>
              ))}
            </div>
          </div>
        )}
        {tab === 'leaders' && (
          <div className="panel mt-3 rounded-3xl p-4">
            {leaders.map((row) => (
              <p key={`${row.rank}-${row.name}`} className={`mt-1 text-sm ${row.you ? 'text-[var(--gold-2)]' : ''}`}>#{row.rank} {row.name} · ELO {row.elo} · {row.wins} wins</p>
            ))}
          </div>
        )}
        {pendingPromo && (
          <div className="panel absolute left-1/2 top-28 z-30 flex -translate-x-1/2 gap-2 rounded-2xl p-3">
            {(['q', 'r', 'b', 'n'] as PieceType[]).map((piece) => (
              <button key={piece} className="gold-btn !px-3 !py-1 text-sm" onClick={() => { void play(pendingPromo.from, pendingPromo.to, piece); setPendingPromo(null); }}>
                {piece.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function capturedLabel(history: string[]): string {
  const captures = history.filter((item) => item.includes('x') || item.includes('Iron Shield'));
  return captures.length ? captures.join(' · ') : 'No captures yet.';
}
