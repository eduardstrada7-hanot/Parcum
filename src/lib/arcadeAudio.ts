let ctx: AudioContext | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('parcum.arcadeMuted') === '1';

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(frequency: number, duration: number, type: OscillatorType, gain = 0.05, delay = 0) {
  if (muted) return;
  const context = audio();
  if (!context) return;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  amp.gain.value = gain;
  osc.connect(amp);
  amp.connect(context.destination);
  const start = context.currentTime + delay;
  osc.start(start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.stop(start + duration + 0.02);
}

export function arcadeMuted(): boolean {
  return muted;
}

export function setArcadeMuted(next: boolean): void {
  muted = next;
  localStorage.setItem('parcum.arcadeMuted', next ? '1' : '0');
}

export const arcadeSounds = {
  reelClick: () => tone(420, 0.05, 'square', 0.03),
  ballSpin: () => {
    tone(180, 0.4, 'sawtooth', 0.025);
    tone(240, 0.35, 'triangle', 0.02, 0.12);
  },
  cardDeal: () => tone(620, 0.08, 'triangle', 0.04),
  chipClink: () => {
    tone(880, 0.06, 'sine', 0.04);
    tone(1240, 0.05, 'sine', 0.03, 0.04);
  },
  winFanfare: () => {
    tone(523, 0.12, 'triangle', 0.05);
    tone(659, 0.12, 'triangle', 0.05, 0.1);
    tone(784, 0.18, 'triangle', 0.06, 0.2);
  },
};
