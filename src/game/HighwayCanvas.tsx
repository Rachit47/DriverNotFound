import { useEffect, useRef } from 'react';
import { ttcColor } from '../core/physics.ts';
import { CORRIDORS, getRoadHalfWidth, sampleRoad } from '../core/roadSpline.ts';
import { POLICY_META, type SimSnapshot } from '../core/types.ts';

interface Props {
  snapshot: SimSnapshot | null;
  focusPolicyId: string;
  showRays: boolean;
  showShadows: boolean;
  onRoadClick?: (sOffset: number, laneIdx: number) => void;
}

/**
 * High-DPI 60 FPS Proving Ground Highway Renderer.
 * Renders curved corridors, wet puddles, LiDAR occlusion shadow wedges,
 * strict two-channel TTC rays + 4-Color Policy vehicles, and crimson skid trails.
 */
export function HighwayCanvas({ snapshot, focusPolicyId, showRays, showShadows, onRoadClick }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapRef = useRef<SimSnapshot | null>(snapshot);
  snapRef.current = snapshot;
  const focusRef = useRef(focusPolicyId);
  focusRef.current = focusPolicyId;
  const raysRef = useRef(showRays);
  raysRef.current = showRays;
  const shadRef = useRef(showShadows);
  shadRef.current = showShadows;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = 800;
    let h = 500;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(280, r.width);
      h = Math.max(280, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const render = () => {
      raf = requestAnimationFrame(render);
      if (document.hidden) return;
      const snap = snapRef.current;
      ctx.fillStyle = '#05080d';
      ctx.fillRect(0, 0, w, h);
      if (!snap) return;

      const focus =
        snap.egos.find((e) => e.policy === focusRef.current) ??
        snap.egos[0];
      if (!focus) return;

      const corridor = CORRIDORS[snap.corridorId];
      const halfW = getRoadHalfWidth(snap.corridorId);
      // Camera scale (pixels per metre)
      const scale = Math.min(13.5, Math.max(8.2, w / 68));

      // World -> Screen mapping: road travels UP on screen so forward = -Y
      const camX = focus.x;
      const camY = focus.y;
      const egoScreenY = h * 0.72;
      const toScreen = (wx: number, wy: number) => ({
        x: w * 0.5 + (wy - camY) * scale,
        y: egoScreenY - (wx - camX) * scale,
      });

      // Architectural background grid
      ctx.strokeStyle = 'rgba(148,163,184,0.04)';
      ctx.lineWidth = 1;
      const gStep = scale * 10;
      const offY = ((camX * scale) % gStep + gStep) % gStep;
      for (let gy = offY; gy < h; gy += gStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Draw curved road asphalt ribbon
      const sStart = camX - 38;
      const sEnd = camX + 95;
      const step = 3;
      const leftEdge: { x: number; y: number }[] = [];
      const rightEdge: { x: number; y: number }[] = [];

      for (let s = sStart; s <= sEnd; s += step) {
        const c = sampleRoad(snap.corridorId, s);
        const nx = -Math.sin(c.yaw);
        const ny = Math.cos(c.yaw);
        leftEdge.push(toScreen(c.x - nx * halfW, c.y - ny * halfW));
        rightEdge.push(toScreen(c.x + nx * halfW, c.y + ny * halfW));
      }

      ctx.fillStyle = snap.weather === 'monsoon' || snap.weather === 'wet' ? '#0b1422' : '#0f1724';
      ctx.beginPath();
      leftEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      for (let i = rightEdge.length - 1; i >= 0; i--) {
        ctx.lineTo(rightEdge[i].x, rightEdge[i].y);
      }
      ctx.closePath();
      ctx.fill();

      // Road outer guardrail borders
      ctx.strokeStyle = 'rgba(148,163,184,0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      leftEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.beginPath();
      rightEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Dashed lane dividers
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([scale * 2.2, scale * 2.8]);
      for (let ln = 1; ln < corridor.lanes; ln++) {
        const d = -halfW + ln * corridor.laneWidth;
        ctx.beginPath();
        for (let s = sStart; s <= sEnd; s += step) {
          const c = sampleRoad(snap.corridorId, s);
          const nx = -Math.sin(c.yaw);
          const ny = Math.cos(c.yaw);
          const pt = toScreen(c.x + nx * d, c.y + ny * d);
          if (s === sStart) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Distance markers along shoulder
      ctx.fillStyle = 'rgba(148,163,184,0.34)';
      ctx.font = '600 9.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      for (let ms = Math.ceil(sStart / 50) * 50; ms <= sEnd; ms += 50) {
        if (ms < 0) continue;
        const c = sampleRoad(snap.corridorId, ms);
        const pt = toScreen(c.x, c.y - halfW - 1.5);
        ctx.fillText(`${ms}m`, pt.x, pt.y);
      }

      // Draw puddles underneath vehicles
      for (const a of snap.actors) {
        if (a.kind !== 'puddle') continue;
        if (a.s < sStart - 15 || a.s > sEnd + 15) continue;
        const pt = toScreen(a.x, a.y);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(a.yaw);
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.strokeStyle = 'rgba(56,189,248,0.52)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, (a.width * scale) / 2, (a.length * scale) / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw pitch-black occlusion shadows behind tall buses/trucks
      if (shadRef.current) {
        const ep = toScreen(focus.x, focus.y);
        for (const a of snap.actors) {
          if (!a.occludes || a.s < sStart || a.s > sEnd) continue;
          const ap = toScreen(a.x, a.y);
          const dx = ap.x - ep.x;
          const dy = ap.y - ep.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 10 || dist > h) continue;
          const ux = dx / dist;
          const uy = dy / dist;
          const px = -uy * (a.width * scale * 0.55);
          const py = ux * (a.width * scale * 0.55);
          const ext = 140;
          ctx.fillStyle = 'rgba(0,0,0,0.46)';
          ctx.beginPath();
          ctx.moveTo(ap.x + px, ap.y + py);
          ctx.lineTo(ap.x + px + ux * ext + px * 0.7, ap.y + py + uy * ext + py * 0.7);
          ctx.lineTo(ap.x - px + ux * ext - px * 0.7, ap.y - py + uy * ext - py * 0.7);
          ctx.lineTo(ap.x - px, ap.y - py);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Draw solid traffic actors
      for (const a of snap.actors) {
        if (a.kind === 'puddle' || a.s < sStart - 15 || a.s > sEnd + 15) continue;
        const pt = toScreen(a.x, a.y);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(a.yaw);
        ctx.globalAlpha = a.occluded ? 0.35 : 1;
        if (a.kind === 'cone') {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(0, -scale * 0.55);
          ctx.lineTo(scale * 0.45, scale * 0.42);
          ctx.lineTo(-scale * 0.45, scale * 0.42);
          ctx.closePath();
          ctx.fill();
        } else {
          const bw = a.width * scale;
          const bl = a.length * scale;
          ctx.fillStyle = '#141e2e';
          ctx.strokeStyle = a.color;
          ctx.lineWidth = a.kind === 'truck-stalled' || a.kind === 'wrong-way-scooter' ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.roundRect(-bw / 2, -bl / 2, bw, bl, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = a.color;
          ctx.globalAlpha = a.occluded ? 0.25 : 0.72;
          ctx.fillRect(-bw * 0.36, -bl * 0.34, bw * 0.72, bl * 0.2);
        }
        ctx.restore();
      }

      // Draw focus vehicle LiDAR rays (strictly Channel-2 TTC color)
      if (raysRef.current) {
        const ep = toScreen(focus.x, focus.y);
        for (let i = 0; i < focus.rayAngles.length; i++) {
          const dist = focus.rayDists[i] * 68;
          const ang = focus.yaw + focus.rayAngles[i];
          const hx = focus.x + Math.cos(ang) * dist;
          const hy = focus.y + Math.sin(ang) * dist;
          const hp = toScreen(hx, hy);
          const col = ttcColor(focus.rayTtc[i] ?? 99);
          ctx.strokeStyle = `${col}66`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(ep.x, ep.y);
          ctx.lineTo(hp.x, hp.y);
          ctx.stroke();
          if (focus.rayDists[i] < 0.98) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(hp.x, hp.y, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw skid trails & all competing policy vehicles (strictly Channel-1 Identity color)
      for (const ego of snap.egos) {
        const pm = POLICY_META[ego.policy];
        if (ego.skidTrail.length > 1) {
          ctx.strokeStyle = 'rgba(244,63,94,0.55)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ego.skidTrail.forEach((ptW, idx) => {
            const p = toScreen(ptW.x, ptW.y);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
        }
        const pt = toScreen(ego.x, ego.y);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(ego.yaw);
        const bw = ego.width * scale;
        const bl = ego.length * scale;
        ctx.globalAlpha = ego.policy === focus.policy ? 1 : 0.72;
        ctx.fillStyle = '#070b12';
        ctx.strokeStyle = ego.crashed ? '#f43f5e' : pm.color;
        ctx.lineWidth = ego.policy === focus.policy ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bl / 2, bw, bl, 4);
        ctx.fill();
        ctx.stroke();
        // Windshield stripe
        ctx.fillStyle = ego.crashed ? '#f43f5e' : pm.color;
        ctx.fillRect(-bw * 0.36, -bl * 0.34, bw * 0.72, bl * 0.24);
        ctx.restore();

        // Compact floating identity tag
        ctx.fillStyle = ego.crashed ? '#f43f5e' : pm.color;
        ctx.font = '700 9.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ego.policy === 'manual' ? 'YOU' : pm.shortLabel.toUpperCase(), pt.x, pt.y + (ego.length * scale) * 0.66 + 10);
      }

      // Fog / Monsoon visual atmosphere overlay
      if (snap.weather === 'fog') {
        const grd = ctx.createLinearGradient(0, 0, 0, h * 0.52);
        grd.addColorStop(0, 'rgba(203,213,225,0.22)');
        grd.addColorStop(1, 'rgba(203,213,225,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, w, h * 0.52);
      } else if (snap.weather === 'monsoon') {
        ctx.strokeStyle = 'rgba(148,163,184,0.16)';
        ctx.lineWidth = 1;
        const dropOff = (snap.tick * 11) % 36;
        for (let rx = -10; rx < w + 10; rx += 42) {
          for (let ry = -36 + dropOff; ry < h; ry += 54) {
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 5, ry + 14);
            ctx.stroke();
          }
        }
      }
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onRoadClick || !snapRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const corridor = CORRIDORS[snapRef.current.corridorId];
    const laneIdx = Math.max(0, Math.min(corridor.lanes - 1, Math.floor(nx * corridor.lanes)));
    const sOffset = Math.max(18, Math.round((0.75 - ny) * 90));
    onRoadClick(sOffset, laneIdx);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="w-full h-full block canvas-touch-lock cursor-crosshair"
    />
  );
}
