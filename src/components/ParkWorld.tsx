import { useEffect, useRef } from 'react';
import { parkById } from '../../shared/parks.ts';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/geo.ts';
import { useParcumStore } from '../store/useParcumStore.ts';

const CATEGORY_COLOR: Record<string, string> = {
  Yoga: '#9be7be',
  'Live Music': '#f3d48a',
  Art: '#e7a0d2',
  Fitness: '#7ec8ff',
  Games: '#ffb36b',
  Nature: '#6fdf8a',
  Social: '#d7c4ff',
  Wellness: '#8ee0d4',
};

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function drawParkLayout(ctx: CanvasRenderingContext2D, park: { id: string; slug: string; layout: string }, night: boolean) {
  const path = night ? '#c9b27a' : '#d8c48a';
  ctx.strokeStyle = path;
  ctx.lineCap = 'round';

  if (park.slug === 'rittenhouse-square' || park.layout === 'plaza-square') {
    ctx.strokeStyle = path;
    ctx.lineWidth = 22;
    ctx.strokeRect(180, 140, 1240, 920);
    ctx.beginPath();
    ctx.moveTo(220, 180);
    ctx.lineTo(1380, 1020);
    ctx.moveTo(1380, 180);
    ctx.lineTo(220, 1020);
    ctx.stroke();
    ctx.fillStyle = night ? '#1a3f4c' : '#3a7f96';
    ctx.beginPath();
    ctx.arc(800, 600, 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f3d48a';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#d8c48a';
    for (let i = 0; i < 10; i += 1) {
      const t = 0.18 + i * 0.07;
      ctx.fillRect(220 + (1160 * t) - 10, 180 + (840 * t) - 4, 20, 8);
      ctx.fillRect(1380 - (1160 * t) - 10, 180 + (840 * t) - 4, 20, 8);
    }
    return;
  }

  if (park.layout === 'linear') {
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(120, 980);
    ctx.bezierCurveTo(420, 820, 760, 420, 1480, 220);
    ctx.stroke();
    return;
  }

  if (park.layout === 'lakefront' || park.layout === 'waterfront') {
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.ellipse(800, 620, 420, 240, 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = night ? '#163c4a' : '#2b6d86';
    ctx.beginPath();
    ctx.ellipse(800, 620, 280, 150, 0.1, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(80, 600);
  ctx.bezierCurveTo(400, 520, 700, 700, 1100, 540);
  ctx.bezierCurveTo(1300, 460, 1450, 620, 1540, 500);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(800, 80);
  ctx.bezierCurveTo(760, 300, 860, 520, 800, 1120);
  ctx.stroke();

  ctx.fillStyle = night ? '#163c4a' : '#2b6d86';
  ctx.beginPath();
  ctx.ellipse(1180, 820, 170, 90, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath();
  ctx.ellipse(420, 280, 120, 70, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2e';
  ctx.fillRect(700, 180, 90, 60);
}

export function ParkWorld() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const parkId = useParcumStore((s) => s.selectedParkId);
  const walkTo = useParcumStore((s) => s.walkTo);
  const selectActivity = useParcumStore((s) => s.selectActivity);
  const openDm = useParcumStore((s) => s.openDm);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !parkId) return;
    const park = parkById(parkId) ?? useParcumStore.getState().parks.find((item) => item.id === parkId);
    if (!park) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    let last = performance.now();
    const treeCount = park.layout === 'plaza-square' ? 28 : 46;
    const trees = Array.from({ length: treeCount }, (_, i) => ({
      x: 40 + (hash(`${park.id}:tx:${i}`) % (WORLD_WIDTH - 80)),
      y: 40 + (hash(`${park.id}:ty:${i}`) % (WORLD_HEIGHT - 80)),
      r: 10 + (hash(`${park.id}:tr:${i}`) % 16),
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth * devicePixelRatio;
      canvas.height = parent.clientHeight * devicePixelRatio;
      canvas.style.width = `${parent.clientWidth}px`;
      canvas.style.height = `${parent.clientHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      useParcumStore.getState().tick(dt);
      const state = useParcumStore.getState();
      const dpr = devicePixelRatio;
      const viewW = canvas.width / dpr;
      const viewH = canvas.height / dpr;
      const camX = Math.min(Math.max(0, state.player.x - viewW / 2), Math.max(0, WORLD_WIDTH - viewW));
      const camY = Math.min(Math.max(0, state.player.y - viewH / 2), Math.max(0, WORLD_HEIGHT - viewH));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      const hour = new Date().getHours();
      const night = hour < 6 || hour > 19;
      ctx.fillStyle = night ? '#0b241c' : park.biome === 'bayou' ? '#1a4a32' : '#1d5a38';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(-camX, -camY);

      ctx.fillStyle = night ? '#123328' : '#2a7346';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      drawParkLayout(ctx, park, night);

      for (const tree of trees) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.ellipse(tree.x + 6, tree.y + 10, tree.r, tree.r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = night ? '#0f3a28' : '#1f6a3c';
        ctx.beginPath();
        ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = night ? '#1a5a3a' : '#2f8a4e';
        ctx.beginPath();
        ctx.arc(tree.x - 3, tree.y - 4, tree.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }

      const activities = state.activities.filter(
        (activity) => activity.parkId === park.id && (activity.visibility === 'public' || activity.participants.includes(state.profile.id)),
      );
      activities.forEach((activity, index) => {
        const pulse = 16 + Math.sin(now / 280) * 4;
        const nearby = activities.slice(0, index).filter((other) => Math.hypot(other.x - activity.x, other.y - activity.y) < 48).length;
        const labelY = activity.y - 18 - nearby * 14;
        ctx.fillStyle = CATEGORY_COLOR[activity.category] ?? '#f3d48a';
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(activity.x, activity.y, pulse + 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(activity.x, activity.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0b1c16';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(activity.category, activity.x, activity.y + 4);
        ctx.fillStyle = '#f6f0e4';
        ctx.fillText(`${activity.title} · ${activity.participants.length}`, activity.x, labelY);
      });

      for (const npc of state.explorers.filter((item) => item.parkId === park.id)) {
        ctx.fillStyle = `hsl(${npc.avatarHue} 55% 58%)`;
        ctx.beginPath();
        ctx.arc(npc.x, npc.y, 9, 0, Math.PI * 2);
        ctx.fill();
        if (npc.privacyShield) {
          ctx.strokeStyle = '#9be7be';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(npc.x, npc.y, 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#f6f0e4';
        ctx.font = '11px sans-serif';
        ctx.fillText(npc.privacyShield ? 'Shielded explorer' : npc.name, npc.x, npc.y - 16);
      }

      ctx.fillStyle = `hsl(${state.profile.avatarHue} 60% 60%)`;
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = state.profile.privacyShield ? '#9be7be' : '#f3d48a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fff8e8';
      ctx.font = '12px sans-serif';
      ctx.fillText(state.profile.name, state.player.x, state.player.y - 20);

      if (night) {
        ctx.fillStyle = 'rgba(6, 16, 24, 0.28)';
        ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      } else {
        const glow = ctx.createRadialGradient(state.player.x, state.player.y, 40, state.player.x, state.player.y, 280);
        glow.addColorStop(0, 'rgba(243, 212, 138, 0.08)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      }

      ctx.restore();
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    const onPointer = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const state = useParcumStore.getState();
      const viewW = rect.width;
      const viewH = rect.height;
      const camX = Math.min(Math.max(0, state.player.x - viewW / 2), Math.max(0, WORLD_WIDTH - viewW));
      const camY = Math.min(Math.max(0, state.player.y - viewH / 2), Math.max(0, WORLD_HEIGHT - viewH));
      const worldX = event.clientX - rect.left + camX;
      const worldY = event.clientY - rect.top + camY;
      const activity = state.activities.find(
        (item) => item.parkId === park.id && Math.hypot(item.x - worldX, item.y - worldY) < 22,
      );
      if (activity) {
        selectActivity(activity.id);
        return;
      }
      const npc = state.explorers.find(
        (item) => item.parkId === park.id && Math.hypot(item.x - worldX, item.y - worldY) < 18,
      );
      if (npc) {
        openDm(npc.id);
        return;
      }
      walkTo(worldX, worldY);
    };
    canvas.addEventListener('pointerdown', onPointer);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointer);
    };
  }, [parkId, walkTo, selectActivity, openDm]);

  return <canvas ref={canvasRef} className="h-full w-full touch-none" />;
}
