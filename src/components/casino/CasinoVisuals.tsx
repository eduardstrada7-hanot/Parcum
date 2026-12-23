import type { Card } from '../../../shared/arcade/poker.ts';
import type { SlotSymbolId } from '../../../shared/arcade/slots.ts';

const CHIP_COLORS: Record<number, { face: string; stripe: string; ink: string }> = {
  1: { face: '#f8fafc', stripe: '#94a3b8', ink: '#0f172a' },
  5: { face: '#be123c', stripe: '#fecdd3', ink: '#fff1f2' },
  25: { face: '#047857', stripe: '#bbf7d0', ink: '#ecfdf5' },
  100: { face: '#1e293b', stripe: '#fbbf24', ink: '#fde68a' },
  500: { face: '#6d28d9', stripe: '#f5d0fe', ink: '#faf5ff' },
};

export function chipDenomination(amount: number): number {
  if (amount >= 500) return 500;
  if (amount >= 100) return 100;
  if (amount >= 25) return 25;
  if (amount >= 5) return 5;
  return 1;
}

export function CasinoChip({ amount, size = 34 }: { amount: number; size?: number }) {
  const denom = chipDenomination(amount);
  const colors = CHIP_COLORS[denom];
  return (
    <span className="clay-chip" style={{ width: size, height: size }} aria-label={`${amount} chip`}>
      <svg viewBox="0 0 64 64" width={size} height={size}>
        <ellipse cx="32" cy="36" rx="26" ry="22" fill="#1c1917" opacity="0.35" />
        <circle cx="32" cy="30" r="26" fill={colors.face} />
        <circle cx="32" cy="30" r="26" fill="none" stroke={colors.stripe} strokeWidth="5" strokeDasharray="7 6" />
        <circle cx="32" cy="30" r="16" fill="none" stroke={colors.stripe} strokeWidth="2" />
        <circle cx="32" cy="30" r="13" fill={colors.face} stroke="rgba(255,255,255,0.35)" />
        <text x="32" y="34" textAnchor="middle" fontSize="12" fontWeight="700" fill={colors.ink}>{amount}</text>
      </svg>
    </span>
  );
}

export function ChipStack({ amount, size = 34 }: { amount: number; size?: number }) {
  if (amount <= 0) return null;
  const layers = Math.min(5, Math.max(3, Math.ceil(amount / 15)));
  return (
    <span className="chip-tower" style={{ width: size, height: size + layers * 4 }}>
      {Array.from({ length: layers }, (_, index) => (
        <span key={index} className="chip-tower-layer" style={{ bottom: index * 4 }}>
          <CasinoChip amount={amount} size={size} />
        </span>
      ))}
    </span>
  );
}

export function SlotGlyph({ id, lit = false }: { id: SlotSymbolId; lit?: boolean }) {
  return (
    <svg className={`slot-glyph ${lit ? 'lit' : ''}`} viewBox="0 0 80 80" width="68" height="68" aria-hidden="true">
      <defs>
        <radialGradient id={`shine-${id}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </radialGradient>
      </defs>
      {id === 'seven' && (
        <>
          <text x="40" y="58" textAnchor="middle" fontSize="52" fontWeight="800" fill="#9f1239" stroke="#fecdd3" strokeWidth="1.5">7</text>
          <text x="38" y="54" textAnchor="middle" fontSize="52" fontWeight="800" fill="#fb7185">7</text>
        </>
      )}
      {id === 'diamond' && (
        <polygon points="40,8 68,32 40,72 12,32" fill="#67e8f9" stroke="#ecfeff" strokeWidth="2" />
      )}
      {id === 'oak' && (
        <>
          <rect x="16" y="42" width="48" height="16" rx="3" fill={`url(#shine-${id})`} stroke="#fde68a" />
          <rect x="20" y="28" width="40" height="16" rx="3" fill="#fbbf24" stroke="#fde68a" />
          <rect x="24" y="14" width="32" height="16" rx="3" fill="#f59e0b" stroke="#fde68a" />
        </>
      )}
      {id === 'fountain' && (
        <>
          <circle cx="28" cy="46" r="14" fill="#be123c" />
          <circle cx="50" cy="48" r="14" fill="#9f1239" />
          <circle cx="24" cy="40" r="4" fill="#fecdd3" />
          <path d="M40 34 C42 18, 54 16, 58 12" fill="none" stroke="#166534" strokeWidth="3" />
        </>
      )}
      {id === 'crown' && (
        <path d="M14 54 L20 24 L32 42 L40 16 L48 42 L60 24 L66 54 Z" fill={`url(#shine-${id})`} stroke="#fde68a" strokeWidth="2" />
      )}
      {id === 'lantern' && (
        <>
          <path d="M28 22 H52 L58 50 H22 Z" fill={`url(#shine-${id})`} stroke="#fde68a" />
          <rect x="24" y="50" width="32" height="8" rx="2" fill="#b45309" />
          <circle cx="40" cy="18" r="4" fill="#fde68a" />
        </>
      )}
      {id === 'clover' && (
        <>
          <circle cx="40" cy="28" r="10" fill="#34d399" />
          <circle cx="28" cy="42" r="10" fill="#10b981" />
          <circle cx="52" cy="42" r="10" fill="#059669" />
          <rect x="37" y="48" width="6" height="16" rx="2" fill="#065f46" />
        </>
      )}
    </svg>
  );
}

const SUIT_PATH: Record<Card['suit'], string> = {
  h: 'M12 20 C12 14 4 14 4 20 C4 26 12 32 12 32 C12 32 20 26 20 20 C20 14 12 14 12 20 Z',
  d: 'M12 4 L20 18 L12 32 L4 18 Z',
  s: 'M12 4 C12 4 4 14 4 20 C4 25 8 27 12 24 C16 27 20 25 20 20 C20 14 12 4 12 4 Z M10 24 H14 L16 32 H8 Z',
  c: 'M12 6 C16 6 18 10 16 13 C20 12 22 16 19 19 C22 22 18 26 14 24 L15 32 H9 L10 24 C6 26 2 22 5 19 C2 16 4 12 8 13 C6 10 8 6 12 6 Z',
};

export function CasinoCard({ card, faceDown = false }: { card?: Card; faceDown?: boolean }) {
  if (faceDown || !card) {
    return (
      <span className="casino-card back" aria-label="Face-down card">
        <span className="casino-card-back-pattern" />
      </span>
    );
  }
  const red = card.suit === 'h' || card.suit === 'd';
  const rank = card.rank === 14 ? 'A' : card.rank === 13 ? 'K' : card.rank === 12 ? 'Q' : card.rank === 11 ? 'J' : String(card.rank);
  const court = card.rank >= 11;
  return (
    <span className={`casino-card ${red ? 'red' : ''}`}>
      <span className="casino-card-index">{rank}</span>
      <svg className="casino-card-suit" viewBox="0 0 24 36" width="22" height="28">
        <path d={SUIT_PATH[card.suit]} fill="currentColor" />
      </svg>
      {court && (
        <span className="casino-card-court" aria-hidden="true">
          <svg viewBox="0 0 40 46" width="28" height="32">
            <circle cx="20" cy="12" r="7" fill="currentColor" opacity="0.9" />
            <path d="M8 40 C8 26 32 26 32 40 Z" fill="currentColor" opacity="0.85" />
            <path d="M12 8 H28 L24 3 H16 Z" fill="currentColor" />
          </svg>
        </span>
      )}
      <span className="casino-card-suit small">{rank}</span>
    </span>
  );
}
