import { useEffect, useMemo, useRef, useState } from 'react';
import { handStrengthLabel, type Card } from '../../shared/arcade/poker.ts';
import { ROULETTE_WHEEL, rouletteColor, roulettePocketAngle, type RouletteBet, type RouletteBetKind } from '../../shared/arcade/roulette.ts';
import { SLOT_PAYTABLE, SLOT_SYMBOLS, type SlotGrid, type SlotSymbolId } from '../../shared/arcade/slots.ts';
import { arcadeMuted, arcadeSounds, setArcadeMuted } from '../lib/arcadeAudio.ts';
import { backend } from '../lib/backend.ts';
import { useParcumStore } from '../store/useParcumStore.ts';
import { AvatarPortrait } from './AvatarPortrait.tsx';
import { CasinoCard, CasinoChip, ChipStack, SlotGlyph } from './casino/CasinoVisuals.tsx';

type Game = 'lobby' | 'slots' | 'roulette' | 'poker';

const REEL_STRIP: SlotSymbolId[] = [...SLOT_SYMBOLS, ...SLOT_SYMBOLS, ...SLOT_SYMBOLS].map((symbol) => symbol.id);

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
  const [muted, setMuted] = useState(arcadeMuted());
  const [jackpot, setJackpot] = useState(12840);

  const refreshSocial = useParcumStore((s) => s.refreshSocial);
  const refreshUser = async () => {
    const me = await backend.me();
    if (me.user) {
      applyUser(me.user);
      setChips(me.user.chips ?? 0);
      setXp(me.user.xp);
    }
    await refreshSocial();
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
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className="ghost-btn !px-3 !py-1 text-sm" onClick={() => (game === 'lobby' ? setPanel('none') : setGame('lobby'))}>
            {game === 'lobby' ? '← Back to Park' : '← Arcade Lobby'}
          </button>
          <span className="chip active">Play for XP & Level Up · Virtual Chips Only</span>
          <div className="flex items-center gap-2">
            <button
              className="chip"
              onClick={() => {
                const next = !muted;
                setArcadeMuted(next);
                setMuted(next);
              }}
            >
              {muted ? 'Sound off' : 'Sound on'}
            </button>
            <AvatarPortrait id={authUser?.avatarId ?? profile.avatarId} size={36} />
            <span className="text-sm">{chips} chips · {xp} XP</span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] px-3 py-2">
          <p className="text-sm text-[var(--cyan)]">Dealer: Table is open. Virtual chips only.</p>
          <p className="text-sm text-[var(--gold-2)]">Progressive jackpot {jackpot.toLocaleString()}</p>
        </div>
        <p className="mt-3 text-sm text-[var(--gold-2)]">{message}</p>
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
              <strong>Neon Park Slots</strong>
              <p className="mt-1 text-sm text-[var(--muted)]">Vertical reels, bounce stops, and glowing paylines.</p>
            </button>
            <button className="arcade-card" onClick={() => setGame('roulette')}>
              <strong>European Roulette</strong>
              <p className="mt-1 text-sm text-[var(--muted)]">37-pocket wheel, orbiting ball, and felt chip stacks.</p>
            </button>
            <button className="arcade-card" onClick={() => setGame('poker')}>
              <strong>Texas Hold&apos;em</strong>
              <p className="mt-1 text-sm text-[var(--muted)]">Oval felt table, raise slider, and live hand strength.</p>
            </button>
          </div>
        )}
        {game === 'slots' && (
          <SlotsGame
            chips={chips}
            onSpin={() => setJackpot((value) => value + 7)}
            onResult={(nextChips, nextXp, text) => {
              setChips(nextChips);
              if (nextXp) setXp(nextXp);
              setMessage(text);
              void refreshUser();
            }}
          />
        )}
        {game === 'roulette' && <RouletteGame chips={chips} onResult={(nextChips, nextXp, text) => { setChips(nextChips); if (nextXp) setXp(nextXp); setMessage(text); void refreshUser(); }} />}
        {game === 'poker' && <PokerGame chips={chips} onResult={(nextChips, nextXp, text) => { setChips(nextChips); if (nextXp) setXp(nextXp); setMessage(text); void refreshUser(); }} />}
      </div>
    </div>
  );
}

function SlotsGame({ chips, onResult, onSpin }: { chips: number; onResult: (chips: number, xp: number, text: string) => void; onSpin: () => void }) {
  const [bet, setBet] = useState(10);
  const [grid, setGrid] = useState<SlotGrid>([
    ['oak', 'lantern', 'fountain'],
    ['clover', 'crown', 'diamond'],
    ['seven', 'oak', 'lantern'],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [stopping, setStopping] = useState<number[]>([]);
  const [paytable, setPaytable] = useState(false);
  const [wins, setWins] = useState<number[]>([]);
  const [payout, setPayout] = useState(0);
  const [auto, setAuto] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = auto;

  const spin = async () => {
    if (spinning) return;
    setSpinning(true);
    setStopping([]);
      setWins([]);
      setPayout(0);
    onSpin();
    arcadeSounds.reelClick();
    const click = window.setInterval(() => arcadeSounds.reelClick(), 140);
    try {
      const result = await backend.slots(bet);
      const nextGrid = result.grid as SlotGrid;
      for (let reel = 0; reel < 3; reel += 1) {
        await wait(420 + reel * 280);
        setStopping((current) => [...current, reel]);
        arcadeSounds.reelClick();
      }
      window.clearInterval(click);
      setGrid(nextGrid);
      const winLines = ((result.wins as Array<{ line: number }>) ?? []).map((win) => win.line);
      setWins(winLines);
      setPayout(Number(result.payout) || 0);
      setSpinning(false);
      if (Number(result.payout) > 0) arcadeSounds.winFanfare();
      onResult(Number(result.chips), Number(result.xp), Number(result.payout) > 0 ? `Slots paid ${result.payout} chips.` : 'No payline this spin. +XP for playing.');
      if (autoRef.current && Number(result.chips) >= bet) window.setTimeout(() => void spin(), 700);
    } catch (error) {
      window.clearInterval(click);
      setSpinning(false);
      onResult(chips, 0, error instanceof Error ? error.message : 'Could not spin.');
    }
  };

  return (
    <div className={`slot-machine mt-4 ${wins.length ? 'win-burst' : ''}`}>
      <div className="slot-marquee" aria-hidden="true">
        {Array.from({ length: 18 }, (_, index) => <i key={index} style={{ animationDelay: `${index * 0.08}s` }} />)}
      </div>
      <div className="flex items-center justify-between px-3 pt-3">
        <h3 className="display text-2xl">Monte Carlo Slots</h3>
        <button className="slot-paytable" onClick={() => setPaytable((value) => !value)}>Paytable</button>
      </div>
      <div className="slot-leds">
        <span>BALANCE <b>{chips}</b></span>
        <span>BET <b>{bet}</b></span>
        <span>WIN <b>{payout > 0 ? payout : '—'}</b></span>
      </div>
      <div className={`slot-window ${wins.length && !spinning ? 'payline-glow' : ''}`}>
        <div className="slot-glass" />
        <div className={`slot-cabinet ${wins.length && !spinning ? 'payline-glow' : ''}`}>
          {[0, 1, 2].map((col) => (
            <div key={col} className={`slot-reel ${spinning && !stopping.includes(col) ? 'spinning' : ''} ${stopping.includes(col) ? 'stopping' : ''}`}>
              <div className="slot-strip">
                {(spinning && !stopping.includes(col) ? REEL_STRIP : [grid[0][col], grid[1][col], grid[2][col]]).map((symbol, index) => (
                  <div key={`${col}-${index}-${symbol}`} className={`slot-cell ${wins.length && !spinning ? 'lit' : ''}`}>
                    <SlotGlyph id={symbol as SlotSymbolId} lit={wins.length > 0 && !spinning} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="slot-controls">
        {[10, 25, 50].map((value) => (
          <button key={value} className="chip-pick" onClick={() => setBet(value)}>
            <CasinoChip amount={value} size={36} />
          </button>
        ))}
        <button className={`chip ${auto ? 'active' : ''}`} onClick={() => setAuto((value) => !value)}>Auto-spin</button>
        <button className={`slot-spin ${spinning ? 'pulled' : ''}`} onClick={() => void spin()} disabled={spinning || chips < bet}>SPIN</button>
        <span className={`slot-handle ${spinning ? 'pulled' : ''}`} aria-hidden="true" />
      </div>
      {paytable && (
        <div className="mt-3 grid grid-cols-2 gap-2 px-3 pb-3 text-sm">
          {SLOT_SYMBOLS.map((symbol) => (
            <p key={symbol.id} className="flex items-center gap-2"><SlotGlyph id={symbol.id} /> {symbol.name} · {SLOT_PAYTABLE[symbol.id]}x</p>
          ))}
        </div>
      )}
    </div>
  );
}

function RouletteGame({ chips, onResult }: { chips: number; onResult: (chips: number, xp: number, text: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bets, setBets] = useState<RouletteBet[]>([]);
  const [lastBets, setLastBets] = useState<RouletteBet[]>([]);
  const [stake, setStake] = useState(10);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [recent, setRecent] = useState<number[]>([]);

  const draw = (angle: number, ball: number, drop = 0) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cx = 210;
    const cy = 210;
    ctx.clearRect(0, 0, 420, 420);
    const wood = ctx.createRadialGradient(cx - 30, cy - 40, 40, cx, cy, 200);
    wood.addColorStop(0, '#8a5a32');
    wood.addColorStop(0.55, '#5c3317');
    wood.addColorStop(1, '#2a160c');
    ctx.beginPath();
    ctx.arc(cx, cy, 200, 0, Math.PI * 2);
    ctx.fillStyle = wood;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 186, 0, Math.PI * 2);
    ctx.strokeStyle = '#d6b36a';
    ctx.lineWidth = 10;
    ctx.stroke();
    ROULETTE_WHEEL.forEach((n, index) => {
      const start = angle + (index / 37) * Math.PI * 2;
      const end = angle + ((index + 1) / 37) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 168, start, end);
      ctx.closePath();
      ctx.fillStyle = rouletteColor(n) === 'green' ? '#0f7a45' : rouletteColor(n) === 'red' ? '#9f1239' : '#111827';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(start) * 78, cy + Math.sin(start) * 78);
      ctx.lineTo(cx + Math.cos(start) * 168, cy + Math.sin(start) * 168);
      ctx.strokeStyle = '#e8c872';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((start + end) / 2);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px Georgia, serif';
      ctx.fillText(String(n), 132, 4);
      ctx.restore();
    });
    for (let i = 0; i < 8; i += 1) {
      const a = angle * 0.2 + (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * 176, cy + Math.sin(a) * 176);
      ctx.rotate(a);
      ctx.fillStyle = '#f5e6b8';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const turret = ctx.createRadialGradient(cx - 8, cy - 10, 6, cx, cy, 62);
    turret.addColorStop(0, '#fff4cc');
    turret.addColorStop(0.45, '#d4a84b');
    turret.addColorStop(1, '#7a5416');
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fillStyle = turret;
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = '#f8e7b0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-46, 0);
    ctx.lineTo(46, 0);
    ctx.moveTo(0, -46);
    ctx.lineTo(0, 46);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#f6e7b2';
    ctx.fill();
    const bounce = drop > 0.85 ? Math.sin(drop * 28) * 4 : 0;
    const radius = 176 - drop * 58 + bounce;
    const bx = cx + Math.cos(ball) * radius;
    const by = cy + Math.sin(ball) * radius;
    ctx.beginPath();
    ctx.ellipse(bx + 3, by + 5, 8, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    const ivory = ctx.createRadialGradient(bx - 2, by - 3, 1, bx, by, 8);
    ivory.addColorStop(0, '#ffffff');
    ivory.addColorStop(1, '#e7d7b1');
    ctx.beginPath();
    ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = ivory;
    ctx.fill();
  };

  useEffect(() => {
    draw(0, -Math.PI / 2);
  }, []);

  const place = (kind: RouletteBetKind, value?: number) => {
    arcadeSounds.chipClink();
    setBets((current) => [...current, { kind, value, amount: stake }]);
  };

  const stacked = (kind: RouletteBetKind, value?: number) =>
    bets.filter((bet) => bet.kind === kind && bet.value === value).reduce((sum, bet) => sum + bet.amount, 0);

  const spin = async () => {
    if (spinning || bets.length === 0) return;
    setSpinning(true);
    arcadeSounds.ballSpin();
    try {
      const payload = await backend.roulette(bets);
        const winning = Number(payload.result);
      const index = Math.max(0, ROULETTE_WHEEL.indexOf(winning));
      const pocket = roulettePocketAngle(index);
      const start = performance.now();
      const animate = (now: number) => {
        const t = Math.min(1, (now - start) / 2800);
        const ease = 1 - (1 - t) ** 3;
        const drop = t > 0.72 ? (t - 0.72) / 0.28 : 0;
        const wheelTurns = Math.PI * 10 + 0.85;
        draw(ease * wheelTurns, pocket + wheelTurns * ease - ease * Math.PI * 14, drop);
        if (t < 1) requestAnimationFrame(animate);
        else {
          setResult(winning);
          setRecent((current) => [winning, ...current].slice(0, 12));
          setLastBets(bets);
          setSpinning(false);
          setBets([]);
          if (Number(payload.payout) > 0) arcadeSounds.winFanfare();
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
    <div className={`arcade-machine mt-4 ${result !== null && !spinning ? 'win-burst' : ''}`}>
      <h3 className="display text-2xl">European Roulette</h3>
      <div className="mt-2 grid items-start gap-3 lg:grid-cols-[420px_1fr]">
      <canvas ref={canvasRef} width={420} height={420} className="roulette-wheel mx-auto" />
      <div>
      {result !== null && <p className="text-center text-[var(--gold-2)]">Last result: {result} {rouletteColor(result)}</p>}
      <div className="mt-2 flex flex-wrap justify-center gap-1">
        {recent.map((n, index) => (
          <span key={`${n}-${index}`} className={`roulette-num ${rouletteColor(n)} !px-2 !py-1 text-xs`}>{n}</span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {[5, 10, 25, 100].map((value) => (
          <button key={value} className={`chip-pick ${stake === value ? 'active' : ''}`} onClick={() => setStake(value)}>
            <CasinoChip amount={value} size={38} />
          </button>
        ))}
        <button className="chip" onClick={() => setBets([])}>Clear</button>
        <button className="chip" onClick={() => setBets(lastBets)} disabled={!lastBets.length}>Rebet</button>
        <button className="gold-btn" onClick={() => void spin()} disabled={spinning || total === 0 || total > chips}>Spin wheel</button>
      </div>
      <div className="roulette-rail mt-3">
      <div className="roulette-felt grid grid-cols-6 gap-1 p-3">
        <button className={`roulette-num green col-span-6 ${result === 0 ? 'dolly' : ''}`} onClick={() => place('straight', 0)}>
          0
          {stacked('straight', 0) > 0 && <span className="felt-chips"><ChipStack amount={stacked('straight', 0)} size={28} /></span>}
        </button>
        {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => (
          <button key={n} className={`roulette-num ${rouletteColor(n)} ${result === n ? 'dolly' : ''}`} onClick={() => place('straight', n)}>
            {n}
            {stacked('straight', n) > 0 && <span className="felt-chips"><ChipStack amount={stacked('straight', n)} size={26} /></span>}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 px-2 pb-2">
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
          <button key={kind} className="roulette-outside" onClick={() => place(kind)}>
            {label}
            {stacked(kind) > 0 && <span className="felt-chips"><ChipStack amount={stacked(kind)} size={26} /></span>}
          </button>
        ))}
      </div>
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">On the table: {total} chips across {bets.length} bets.</p>
      </div>
      </div>
    </div>
  );
}

function PokerGame({ chips, onResult }: { chips: number; onResult: (chips: number, xp: number, text: string) => void }) {
  const [seats, setSeats] = useState(2);
  const [hand, setHand] = useState<Record<string, unknown> | null>(null);
  const [raiseTo, setRaiseTo] = useState(20);
  const players = (hand?.players as Array<{ id: string; name: string; stack: number; bet: number; folded: boolean; hole: Card[]; handName: string | null }>) ?? [];
  const community = (hand?.community as Card[]) ?? [];
  const street = String(hand?.street ?? '');
  const you = players.find((player) => player.id === 'you');
  const toCall = Math.max(0, Number(hand?.currentBet ?? 0) - (you?.bet ?? 0));
  const pot = Number(hand?.pot ?? 0);
  const strength = useMemo(() => (you ? handStrengthLabel(you.hole, community) : ''), [you, community]);

  const start = async () => {
    try {
      arcadeSounds.cardDeal();
      const payload = await backend.pokerStart(seats, 80);
      setHand(payload.hand as Record<string, unknown>);
      onResult(Number(payload.chips), 0, 'Hand started. Virtual chips only.');
    } catch (error) {
      onResult(chips, 0, error instanceof Error ? error.message : 'Could not deal.');
    }
  };

  const act = async (action: string, amount = 0) => {
    try {
      arcadeSounds.chipClink();
      const payload = await backend.pokerAction(action, amount);
      setHand(payload.hand as Record<string, unknown>);
      if (payload.chips != null) {
        arcadeSounds.winFanfare();
        onResult(Number(payload.chips), Number(payload.xp ?? 0), String((payload.hand as { result?: string }).result ?? 'Hand complete.'));
      }
    } catch (error) {
      onResult(chips, 0, error instanceof Error ? error.message : 'Could not act.');
    }
  };

  return (
    <div className="arcade-machine mt-4">
      <h3 className="display text-2xl">Texas Hold&apos;em</h3>
      <div className="mt-2 flex gap-2">
        <button className={`chip ${seats === 2 ? 'active' : ''}`} onClick={() => setSeats(2)}>Heads-Up</button>
        <button className={`chip ${seats === 3 ? 'active' : ''}`} onClick={() => setSeats(3)}>3-Seat</button>
        <button className="gold-btn" onClick={() => void start()} disabled={chips < 80}>Deal · 80 chips</button>
      </div>
      {hand && street !== 'showdown' && (
        <div className="poker-actions mt-3 flex flex-wrap gap-2">
          <button className="ghost-btn" onClick={() => void act('fold')}>Fold</button>
          <button className="ghost-btn" onClick={() => void act('check')} disabled={toCall > 0}>Check</button>
          <button className="ghost-btn" onClick={() => void act('call')} disabled={toCall === 0}>Call</button>
          <button className="gold-btn" onClick={() => void act('raise', raiseTo)}>Raise {raiseTo}</button>
          <button className="gold-btn" onClick={() => void act('allin')}>All-In</button>
          <button className="chip" onClick={() => setRaiseTo(Math.max(10, Math.floor(pot / 2) || 10))}>1/2 Pot</button>
          <button className="chip" onClick={() => setRaiseTo(Math.max(10, pot || 20))}>Pot</button>
        </div>
      )}
      {hand && (
        <div className="poker-rail mt-3">
        <div className="poker-table">
          <div className="poker-spotlight" />
          <p className="text-sm text-[var(--gold-2)]">Pot {pot} · Blinds 5/10 · {street}</p>
          <div className="poker-pot"><ChipStack amount={Math.max(pot, 1)} size={32} /><span className="dealer-puck">DEALER</span></div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {community.map((card, index) => <CasinoCard key={index} card={card} />)}
          </div>
          {you && street !== 'showdown' && <p className="mt-2 text-center text-sm text-[var(--cyan)]">Hand strength: {strength}</p>}
          <div className="poker-seats">
            {players.map((player, index) => (
              <div
                key={player.id}
                className={`poker-seat ${Number(hand.toAct) === index && street !== 'showdown' ? 'active-turn' : ''} ${street === 'showdown' && player.handName ? 'winner' : ''}`}
              >
                <p className="text-sm">{player.name} · {player.stack} {player.folded ? '· folded' : ''}</p>
                <div className="mt-1 flex justify-center gap-1">
                  {player.hole.length ? player.hole.map((card, cardIndex) => <CasinoCard key={cardIndex} card={card} />) : <><CasinoCard faceDown /><CasinoCard faceDown /></>}
                </div>
                <div className="mt-2 flex justify-center"><ChipStack amount={Math.max(player.bet, player.stack > 0 ? 5 : 0)} size={28} /></div>
                {player.handName && <p className="text-xs text-[var(--leaf)]">{player.handName}</p>}
              </div>
            ))}
          </div>
          {street !== 'showdown' && (
            <input className="mt-3 w-full" type="range" min={10} max={Math.max(20, you?.stack ?? 80)} value={raiseTo} onChange={(e) => setRaiseTo(Number(e.target.value))} />
          )}
          <p className="mt-2 text-xs text-[var(--muted)]">{((hand.log as string[]) ?? []).join(' ')}</p>
        </div>
        </div>
      )}
    </div>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
