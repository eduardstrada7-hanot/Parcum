import { useRef } from 'react';
import { useParcumStore } from '../store/useParcumStore.ts';

export function Joystick() {
  const setStick = useParcumStore((s) => s.setStick);
  const ref = useRef<HTMLDivElement>(null);

  const update = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const mag = Math.hypot(dx, dy) || 1;
    const max = rect.width / 2;
    const scale = Math.min(1, mag / max);
    setStick((dx / mag) * scale, (dy / mag) * scale);
  };

  return (
    <div
      ref={ref}
      className="relative h-28 w-28 rounded-full border border-[var(--line)] bg-black/30"
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.buttons) update(e.clientX, e.clientY);
      }}
      onPointerUp={() => setStick(0, 0)}
      onPointerCancel={() => setStick(0, 0)}
    >
      <div className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--gold)]/80" />
    </div>
  );
}
