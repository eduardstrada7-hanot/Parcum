import { useEffect, useRef, useState } from 'react';
import { cardLabel, type Card } from '../../shared/arcade/poker.ts';
import { ROULETTE_WHEEL, rouletteColor, type RouletteBet, type RouletteBetKind } from '../../shared/arcade/roulette.ts';
import { SLOT_PAYTABLE, SLOT_SYMBOLS, type SlotGrid, type SlotSymbolId } from '../../shared/arcade/slots.ts';
import { backend } from '../lib/backend.ts';
import { useParcumStore } from '../store/useParcumStore.ts';
import { AvatarPortrait } from './AvatarPortrait.tsx';

type Game = 'lobby' | 'slots' | 'roulette' | 'poker';

const SYMBOL = Object.fromEntries(SLOT_SYMBOLS.map((symbol) => [symbol.id, symbol]));

export function Arcade() {
  const setPanel = useParcumStore((s) => s.setPanel);
  const authUser = useParcumStore((s) => s.authUser);
  const applyUser = useParcumStore((s) => s.applyUser);
  const continueAsGuest = useParcumStore((s) => s.continueAsGuest);
  const profile = useParcumStore((s) => s.profile);
  const [game, setGame] = useState<Game>('lobby');
  const [chips, setChips] = useState(authUser?.chips ?? profile.chips ?? 500);
  const [xp, setXp] = useState(authUser?.xp ?? profile.xp);
  const [message, setMessage] = useState('Play for XP & Level Up · Virtual Chips Only');

  const refreshUser = async () => {
    const me = await backend.me();
    if (me.user) {
      applyUser(me.user);
      setChips(me.user.chips ?? 0);
      setXp(me.user.xp);
    }
  };

  useEffect(() => {
    if (!authUser) void continueAsGuest(profile.name);
    else {
      void backend.arcade().then((status) => {
        setChips(status.chips);
        setXp(status.xp);
      }).catch(() => undefined);
    }
  }, [authUser, continueAsGuest, profile.name]);

  return (
    <div className="arcade-shell absolute inset-0 z-20 overflow-auto p-4 pt-20 pb-28">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className="ghost-btn !px-3 !py-1 text-sm" onClick={() => (game === 'lobby' ? setPanel('none') : setGame('lobby'))}>
            {game === 'lobby' ? '← Back to Park' : '← Arcade Lobby'}
          </button>
          <span className="chip active">Play for XP & Level Up · Virtual Chips Only</span>
          <div className="flex items-center gap-2">
            <AvatarPortrait id={authUser?.avatarId ?? profile.avatarId} size={36} />
            <span className="text-sm">{chips} chips · {xp} XP</span>
          </div>
        </div>
        <p className="mt-3 text-sm text-[var(--gold)]">{message}</p>
        {chips <= 0 && (
          <button
            className="gold-btn mt-2"
            onClick={() => void backend.refillArcade().then((result) => {
              setChips(result.chips);
              setMessage(result.refilled ? 'Daily virtual chip refill added.' : 'Chips refreshed.');
            })}
          >
            Claim virtual chip refill
          </button>
        )}
        {game === 'lobby' && (
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <button className="arcade-card" onClick={() => setGame('slots')}>
              <strong>Park Slots</strong>
              <p>3 reels, 5 paylines, park treasures.</p>
            </button>
            <button className="arcade-card" onClick={() => setGame('roulette')}>
              <strong>European Roulette</strong>
              <p>Single-zero wheel and green felt table.</p>
            </button>
            <button className="arcade-card" onClick={() => setGame('poker')}>
              <strong>Texas Hold&apos;em</strong>
              <p>Heads-up or 3-seat table vs park NPCs.</p>
            </button>
          </div>
        )}
        {game === 'slots' && <SlotsGame chips={chips} onResult={(nextChips, nextXp, text) => { setChips(nextChips); if (nextXp) setXp(nextXp); setMessage(text); void refreshUser(); }} />}
        {game === 'roulette' && <RouletteGame chips={chips} onResult={(nextChips, nextXp, text) => { setChips(nextChips); if (nextXp) setXp(nextXp); setMessage(text); void refreshUser(); }} />}
        {game === 'poker' && <PokerGame chips={chips} onResult={(nextChips, nextXp, text) => { setChips(nextChips); if (nextXp) setXp(nextXp); setMessage(text); void refreshUser(); }} />}
      </div>
    </div>
  );
}

function SlotsGame({ chips, onResult }: { chips: number; onResult: (chips: number, xp: number, text: string) => void }) {
  const [bet, setBet] = useState(10);
  const [grid, setGrid] = useState<SlotGrid>([
    ['oak', 'lantern', 'fountain'],
    ['clover', 'crown', 'diamond'],
    ['seven', 'oak', 'lantern'],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [paytable, setPaytable] = useState(false);
  const [wins, setWins] = useState<number[]>([]);

  const spin = async () => {
    if (spinning) return;
    setSpinning(true);
    setWins([]);
    const tick = window.setInterval(() => {
      setGrid([0, 1, 2].map(() => [0, 1, 2].map(() => SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)].id)));
    }, 80);
    try {
      const result = await backend.slots(bet);
      window.setTimeout(() => {
        window.clearInterval(tick);
        setGrid(result.grid as SlotGrid);
        setWins(((result.wins as Array<{ line: number }>) ?? []).map((win) => win.line));
        setSpinning(false);
        onResult(Number(result.chips), Number(result.xp), Number(result.payout) > 0 ? `Slots paid ${result.payout} chips.` : 'No payline this spin. +XP for playing.');
      }, 900);
    } catch (error) {
      window.clearInterval(tick);
      setSpinning(false);
      onResult(chips, 0, error instanceof Error ? error.message : 'Could not spin.');
    }
  };

  return (
    <div className="arcade-machine mt-4 rounded-3xl p-4">
      <div className="flex items-center justify-between">
        <h3 className="display text-2xl">Park Slots</h3>
        <button className="chip" onClick={() => setPaytable((value) => !value)}>Paytable</button>
      </div>
      <div className={`slot-grid mt-3 ${spinning ? 'spinning' : ''}`}>
        {grid.map((row, rowIndex) =>
          row.map((symbol, colIndex) => (
            <div key={`${rowIndex}-${colIndex}`} className={`slot-cell ${wins.length && !spinning ? 'lit' : ''}`}>
              {SYMBOL[symbol as SlotSymbolId]?.glyph ?? symbol}
            </div>
          )),
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {[10, 25, 50].map((value) => (
          <button key={value} className={`chip ${bet === value ? 'active' : ''}`} onClick={() => setBet(value)}>{value}</button>
        ))}
        <button className="gold-btn" onClick={() => void spin()} disabled={spinning || chips < bet}>Spin</button>
      </div>
      {paytable && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          {SLOT_SYMBOLS.map((symbol) => (
            <p key={symbol.id}>{symbol.glyph} {symbol.name} · {SLOT_PAYTABLE[symbol.id]}x line</p>
          ))}
        </div>
      )}
    </div>
  );
}

function RouletteGame({ chips, onResult }: { chips: number; onResult: (chips: number, xp: number, text: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bets, setBets] = useState<RouletteBet[]>([]);
  const [stake, setStake] = useState(10);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);

  const draw = (angle: number, ball: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cx = 140;
    const cy = 140;
    ctx.clearRect(0, 0, 280, 280);
    ROULETTE_WHEEL.forEach((n, index) => {
      const start = angle + (index / 37) * Math.PI * 2;
      const end = angle + ((index + 1) / 37) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 120, start, end);
      ctx.fillStyle = rouletteColor(n) === 'green' ? '#1f8a4c' : rouletteColor(n) === 'red' ? '#b13232' : '#1a1a1a';
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#0b1c16';
    ctx.fill();
    const bx = cx + Math.cos(ball) * 100;
    const by = cy + Math.sin(ball) * 100;
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#f6f0e4';
    ctx.fill();
  };

  useEffect(() => {
    draw(0, -Math.PI / 2);
  }, []);

  const place = (kind: RouletteBetKind, value?: number) => {
    setBets((current) => [...current, { kind, value, amount: stake }]);
  };

  const spin = async () => {
    if (spinning || bets.length === 0) return;
    setSpinning(true);
    try {
      const payload = await backend.roulette(bets);
      const winning = Number(payload.result);
      const index = ROULETTE_WHEEL.indexOf(winning);
      const start = performance.now();
      const animate = (now: number) => {
        const t = Math.min(1, (now - start) / 2200);
        const ease = 1 - (1 - t) ** 3;
        draw(ease * Math.PI * 8, -Math.PI / 2 + ease * Math.PI * 10 + (index / 37) * Math.PI * 2);
        if (t < 1) requestAnimationFrame(animate);
        else {
          setResult(winning);
          setSpinning(false);
          setBets([]);
          onResult(Number(payload.chips), Number(payload.xp), `Wheel landed on ${winning}. Payout ${payload.payout} chips.`);
        }
      };
      requestAnimationFrame(animate);
    } catch (error) {
      setSpinning(false);
      onResult(chips, 0, error instanceof Error ? error.message : 'Could not spin.');
    }
  };

  const total = bets.reduce((sum, bet) => sum + bet.amount, 0);

  return (
    <div className="arcade-machine mt-4 rounded-3xl p-4">
      <h3 className="display text-2xl">European Roulette</h3>
      <canvas ref={canvasRef} width={280} height={280} className="mx-auto mt-2" />
      {result !== null && <p className="text-center text-[var(--gold)]">Last result: {result} {rouletteColor(result)}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {[5, 10, 25].map((value) => (
          <button key={value} className={`chip ${stake === value ? 'active' : ''}`} onClick={() => setStake(value)}>{value}</button>
        ))}
        <button className="chip" onClick={() => setBets([])}>Clear bets</button>
        <button className="gold-btn" onClick={() => void spin()} disabled={spinning || total === 0 || total > chips}>Spin wheel</button>
      </div>
      <div className="roulette-felt mt-3 grid grid-cols-6 gap-1 p-2">
        {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => (
          <button key={n} className={`roulette-num ${rouletteColor(n)}`} onClick={() => place('straight', n)}>{n}</button>
        ))}
        <button className="roulette-num green col-span-6" onClick={() => place('straight', 0)}>0</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {([
          ['red', 'Red'],
          ['black', 'Black'],
          ['even', 'Even'],
          ['odd', 'Odd'],
          ['low', '1–18'],
          ['high', '19–36'],
          ['dozen1', '1st 12'],
          ['dozen2', '2nd 12'],
          ['dozen3', '3rd 12'],
        ] as Array<[RouletteBetKind, string]>).map(([kind, label]) => (
          <button key={kind} className="chip" onClick={() => place(kind)}>{label}</button>
        ))}
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">On the table: {total} chips across {bets.length} bets.</p>
    </div>
  );
}

function PokerGame({ chips, onResult }: { chips: number; onResult: (chips: number, xp: number, text: string) => void }) {
  const [seats, setSeats] = useState(2);
  const [hand, setHand] = useState<Record<string, unknown> | null>(null);
  const players = (hand?.players as Array<{ id: string; name: string; stack: number; bet: number; folded: boolean; hole: Card[]; handName: string | null }>) ?? [];
  const community = (hand?.community as Card[]) ?? [];
  const street = String(hand?.street ?? '');

  const start = async () => {
    try {
      const payload = await backend.pokerStart(seats, 80);
      setHand(payload.hand as Record<string, unknown>);
      onResult(Number(payload.chips), 0, 'Hand started. Virtual chips only.');
    } catch (error) {
      onResult(chips, 0, error instanceof Error ? error.message : 'Could not deal.');
    }
  };

  const act = async (action: string, amount = 0) => {
    try {
      const payload = await backend.pokerAction(action, amount);
      setHand(payload.hand as Record<string, unknown>);
      if (payload.chips != null) onResult(Number(payload.chips), Number(payload.xp ?? 0), String((payload.hand as { result?: string }).result ?? 'Hand complete.'));
    } catch (error) {
      onResult(chips, 0, error instanceof Error ? error.message : 'Could not act.');
    }
  };

  return (
    <div className="arcade-machine mt-4 rounded-3xl p-4">
      <h3 className="display text-2xl">Texas Hold&apos;em</h3>
      <div className="mt-2 flex gap-2">
        <button className={`chip ${seats === 2 ? 'active' : ''}`} onClick={() => setSeats(2)}>Heads-Up</button>
        <button className={`chip ${seats === 3 ? 'active' : ''}`} onClick={() => setSeats(3)}>3-Seat</button>
        <button className="gold-btn" onClick={() => void start()} disabled={chips < 80}>Deal · 80 chips</button>
      </div>
      {hand && (
        <div className="poker-table mt-3 rounded-3xl p-3">
          <p className="text-sm text-[var(--gold)]">Pot {String(hand.pot)} · {street}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {community.map((card, index) => <span key={index} className="playing-card">{cardLabel(card)}</span>)}
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            {players.map((player) => (
              <div key={player.id} className="rounded-2xl border border-[var(--line)] p-2">
                <p className="text-sm">{player.name} · {player.stack} {player.folded ? '· folded' : ''}</p>
                <div className="mt-1 flex gap-1">
                  {player.hole.map((card, index) => <span key={index} className="playing-card">{cardLabel(card)}</span>)}
                </div>
                {player.handName && <p className="text-xs text-[var(--leaf)]">{player.handName}</p>}
              </div>
            ))}
          </div>
          {street !== 'showdown' && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="ghost-btn" onClick={() => void act('fold')}>Fold</button>
              <button className="ghost-btn" onClick={() => void act('check')}>Check</button>
              <button className="ghost-btn" onClick={() => void act('call')}>Call</button>
              <button className="gold-btn" onClick={() => void act('bet', Number(hand.currentBet) + 10)}>Bet</button>
              <button className="gold-btn" onClick={() => void act('raise', Number(hand.currentBet) + 20)}>Raise</button>
            </div>
          )}
          <p className="mt-2 text-xs text-[var(--muted)]">{((hand.log as string[]) ?? []).join(' ')}</p>
        </div>
      )}
    </div>
  );
}
