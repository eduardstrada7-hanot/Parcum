let ctx: AudioContext | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('parcum.chessMuted') === '1';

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

export function chessMuted(): boolean {
  return muted;
}

export function setChessMuted(next: boolean): void {
  muted = next;
  localStorage.setItem('parcum.chessMuted', next ? '1' : '0');
}

export const chessSounds = {
  move: () => tone(320, 0.08, 'triangle', 0.04),
  capture: () => {
    tone(140, 0.16, 'sawtooth', 0.05);
    tone(520, 0.12, 'square', 0.03, 0.04);
  },
  knight: () => {
    tone(740, 0.08, 'square', 0.03);
    tone(980, 0.1, 'sawtooth', 0.025, 0.05);
  },
  shield: () => tone(220, 0.22, 'triangle', 0.05),
  check: () => tone(180, 0.2, 'sawtooth', 0.045),
  win: () => {
    tone(523, 0.12, 'triangle', 0.05);
    tone(659, 0.12, 'triangle', 0.05, 0.1);
    tone(784, 0.2, 'triangle', 0.06, 0.2);
  },
};
