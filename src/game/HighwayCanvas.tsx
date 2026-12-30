import { useEffect, useRef } from 'react';
import { ttcColor } from '../core/physics.ts';
import { CORRIDORS, getRoadHalfWidth, sampleRoad } from '../core/roadSpline.ts';
import { POLICY_META, type SimSnapshot } from '../core/types.ts';
import { solveCameraLayout } from './cameraLayout.ts';

interface Props {
  snapshot: SimSnapshot | null;
  focusPolicyId: string;
  showRays: boolean;
  showShadows: boolean;
  showTouchPedals?: boolean;
  beliefCurtainPct?: number | null;
  onBeliefCurtainChange?: (pct: number) => void;
  onRoadClick?: (sOffset: number, laneIdx: number) => void;
}

interface TapRipple {
  x: number;
  y: number;
  bornAt: number;
}

/**
 * High-DPI 60 FPS Proving Ground Highway Renderer.
 * Aspect-aware camera solver guarantees full road + shoulders fit cleanly on
 * 320px phones, landscape phones, tablets, laptops, and 4K ultrawides.
 */
export function HighwayCanvas({
  snapshot,
  focusPolicyId,
  showRays,
  showShadows,
  showTouchPedals = false,
  beliefCurtainPct = null,
  onBeliefCurtainChange,
  onRoadClick,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapRef = useRef<SimSnapshot | null>(snapshot);
  snapRef.current = snapshot;
  const focusRef = useRef(focusPolicyId);
  focusRef.current = focusPolicyId;
  const raysRef = useRef(showRays);
  raysRef.current = showRays;
  const shadRef = useRef(showShadows);
  shadRef.current = showShadows;
  const pedalsRef = useRef(showTouchPedals);
  pedalsRef.current = showTouchPedals;
  const curtainRef = useRef<number | null>(beliefCurtainPct);
  curtainRef.current = beliefCurtainPct;
  const draggingCurtainRef = useRef(false);
  const ripplesRef = useRef<TapRipple[]>([]);
  const pointerDownRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const lastCamRef = useRef<{
    w: number;
    h: number;
    scale: number;
    egoScreenY: number;
    camX: number;
    camY: number;
    focusS: number;
  } | null>(null);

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
      w = Math.max(240, r.width);
      h = Math.max(200, r.height);
      const dprCap = w < 500 ? 2 : 2.5;
      const dpr = Math.min(dprCap, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener('orientationchange', resize);

    const render = (now: number) => {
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
      const cam = solveCameraLayout({
        width: w,
        height: h,
        halfRoadWidthMeters: halfW,
        showTouchPedals: pedalsRef.current,
      });
      const { scale, egoScreenY, uiScale } = cam;

      const camX = focus.x;
      const camY = focus.y;
      lastCamRef.current = { w, h, scale, egoScreenY, camX, camY, focusS: focus.s };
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

      // Outer asphalt shoulder apron for grounded highway depth
      const shoulderW = halfW + 1.4;
      const shLeft: { x: number; y: number }[] = [];
      const shRight: { x: number; y: number }[] = [];
      for (let s = sStart; s <= sEnd; s += step) {
        const c = sampleRoad(snap.corridorId, s);
        const nx = -Math.sin(c.yaw);
        const ny = Math.cos(c.yaw);
        shLeft.push(toScreen(c.x - nx * shoulderW, c.y - ny * shoulderW));
        shRight.push(toScreen(c.x + nx * shoulderW, c.y + ny * shoulderW));
      }
      ctx.fillStyle = '#090e16';
      ctx.beginPath();
      shLeft.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      for (let i = shRight.length - 1; i >= 0; i--) ctx.lineTo(shRight[i].x, shRight[i].y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = snap.weather === 'monsoon' || snap.weather === 'wet' ? '#0b1524' : '#111a28';
      ctx.beginPath();
      leftEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      for (let i = rightEdge.length - 1; i >= 0; i--) {
        ctx.lineTo(rightEdge[i].x, rightEdge[i].y);
      }
      ctx.closePath();
      ctx.fill();

      // Road outer guardrail borders
      ctx.strokeStyle = 'rgba(217,138,74,0.34)';
      ctx.lineWidth = Math.max(1.8, 2.2 * uiScale);
      ctx.beginPath();
      shLeft.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.beginPath();
      shRight.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226,232,240,0.48)';
      ctx.lineWidth = Math.max(1.4, 1.8 * uiScale);
      ctx.beginPath();
      leftEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.beginPath();
      rightEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Dashed lane dividers
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = Math.max(1, 1.5 * uiScale);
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

      // Distance markers along shoulder (only when enough shoulder space exists)
      if (w >= 340) {
        ctx.fillStyle = 'rgba(148,163,184,0.34)';
        ctx.font = `600 ${Math.round(9.5 * uiScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'right';
        for (let ms = Math.ceil(sStart / 50) * 50; ms <= sEnd; ms += 50) {
          if (ms < 0) continue;
          const c = sampleRoad(snap.corridorId, ms);
          const pt = toScreen(c.x, c.y - halfW - 1.5);
          if (pt.x > 26) ctx.fillText(`${ms}m`, pt.x, pt.y);
        }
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
          const ext = 140 * uiScale;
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
          const bw = Math.max(6, a.width * scale);
          const bl = Math.max(10, a.length * scale);
          // Subtle grounded contact shadow
          ctx.fillStyle = 'rgba(0,0,0,0.38)';
          ctx.beginPath();
          ctx.roundRect(-bw / 2 + 2, -bl / 2 + 3, bw, bl, 4);
          ctx.fill();
          ctx.fillStyle = '#141e2e';
          ctx.strokeStyle = a.color;
          ctx.lineWidth = a.kind === 'truck-stalled' || a.kind === 'wrong-way-scooter' ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.roundRect(-bw / 2, -bl / 2, bw, bl, 3.5);
          ctx.fill();
          ctx.stroke();
          // Windshield & subtle rear glass
          ctx.fillStyle = a.color;
          ctx.globalAlpha = a.occluded ? 0.25 : 0.72;
          ctx.fillRect(-bw * 0.36, -bl * 0.32, bw * 0.72, bl * 0.19);
          ctx.globalAlpha = a.occluded ? 0.14 : 0.32;
          ctx.fillRect(-bw * 0.3, bl * 0.22, bw * 0.6, bl * 0.11);
          // Subtle red taillights
          ctx.globalAlpha = a.occluded ? 0.2 : 0.7;
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(-bw * 0.38, bl * 0.44, bw * 0.2, Math.max(2, bl * 0.05));
          ctx.fillRect(bw * 0.18, bl * 0.44, bw * 0.2, Math.max(2, bl * 0.05));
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
            ctx.arc(hp.x, hp.y, Math.max(2.2, 2.8 * uiScale), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw skid trails & all competing policy vehicles (strictly Channel-1 Identity color)
      const badgeFontPx = Math.round(Math.max(8, 9.5 * uiScale));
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
        const bw = Math.max(9, ego.width * scale);
        const bl = Math.max(16, ego.length * scale);
        const isFocus = ego.policy === focus.policy;
        ctx.globalAlpha = isFocus ? 1 : 0.72;
        // Soft headlight beam cone on focused vehicle
        if (isFocus && !ego.crashed) {
          const beamGrad = ctx.createLinearGradient(0, -bl * 0.5, 0, -bl * 2.8);
          beamGrad.addColorStop(0, `${pm.color}28`);
          beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(-bw * 0.38, -bl * 0.48);
          ctx.lineTo(-bw * 1.15, -bl * 2.8);
          ctx.lineTo(bw * 1.15, -bl * 2.8);
          ctx.lineTo(bw * 0.38, -bl * 0.48);
          ctx.closePath();
          ctx.fill();
        }
        // Contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(-bw / 2 + 2, -bl / 2 + 3, bw, bl, 5);
        ctx.fill();
        // Chassis body
        ctx.fillStyle = '#070b12';
        ctx.strokeStyle = ego.crashed ? '#f43f5e' : pm.color;
        ctx.lineWidth = isFocus ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bl / 2, bw, bl, 4.5);
        ctx.fill();
        ctx.stroke();
        // Windshield & cabin roof panel
        ctx.fillStyle = ego.crashed ? '#f43f5e' : pm.color;
        ctx.fillRect(-bw * 0.36, -bl * 0.33, bw * 0.72, bl * 0.22);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(-bw * 0.28, -bl * 0.08, bw * 0.56, bl * 0.3);
        // Active brake-light glow
        if (ego.aLong < -1.2 || ego.crashed) {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(-bw * 0.42, bl * 0.42, bw * 0.26, Math.max(2.5, bl * 0.07));
          ctx.fillRect(bw * 0.16, bl * 0.42, bw * 0.26, Math.max(2.5, bl * 0.07));
        }
        ctx.restore();

        // Compact floating identity tag
        ctx.fillStyle = ego.crashed ? '#f43f5e' : pm.color;
        ctx.font = `700 ${badgeFontPx}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        const tag =
          ego.policy === 'manual'
            ? 'YOU'
            : w < 380
              ? pm.shortLabel.split(' ')[0].toUpperCase()
              : pm.shortLabel.toUpperCase();
        ctx.fillText(tag, pt.x, pt.y + (ego.length * scale) * 0.66 + Math.round(10 * uiScale));
      }

      // Tap-to-drop expanding ripple rings
      if (ripplesRef.current.length > 0) {
        const active: TapRipple[] = [];
        for (const rip of ripplesRef.current) {
          const age = (now - rip.bornAt) / 480;
          if (age < 1) {
            active.push(rip);
            const radius = 8 + age * 36 * uiScale;
            ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - age) * 0.85})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(rip.x, rip.y, radius, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ripplesRef.current = active;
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

      // Ground-Truth vs. Belief Split-Vision Curtain overlay
      const cPct = curtainRef.current;
      if (cPct !== null && snap.worldModel) {
        const splitX = Math.max(24, Math.min(w - 24, (cPct / 100) * w));
        const wm = snap.worldModel;

        ctx.save();
        ctx.beginPath();
        ctx.rect(splitX, 0, w - splitX, h);
        ctx.clip();

        // Subtle cool radar-chamber tint on Unit 404's Belief half
        ctx.fillStyle = 'rgba(6, 18, 28, 0.56)';
        ctx.fillRect(splitX, 0, w - splitX, h);

        // Perceived tracks with uncertainty ellipses & raw noisy sensor crosses
        for (const tr of wm.tracks) {
          const ep = toScreen(tr.estX, tr.estY);
          const rp = toScreen(tr.rawX, tr.rawY);
          const rxPx = Math.max(8, tr.stdY * scale * 2.2);
          const ryPx = Math.max(12, tr.stdX * scale * 2.2);
          const strokeCol = tr.occluded ? '#f59e0b' : wm.mode === 'raw-noisy' ? '#f43f5e' : '#34d399';

          // Raw noisy measurement marker (cross)
          if (wm.mode !== 'ground-truth') {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(rp.x - 4, rp.y - 4);
            ctx.lineTo(rp.x + 4, rp.y + 4);
            ctx.moveTo(rp.x + 4, rp.y - 4);
            ctx.lineTo(rp.x - 4, rp.y + 4);
            ctx.stroke();
          }

          // Covariance uncertainty ellipse
          ctx.strokeStyle = strokeCol;
          ctx.fillStyle = tr.occluded ? 'rgba(245,158,11,0.12)' : 'rgba(52,211,153,0.10)';
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(ep.x, ep.y, rxPx, ryPx, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);

          // Compact source tag for legible world-model inspection
          ctx.fillStyle = strokeCol;
          ctx.font = `600 ${Math.round(Math.max(8, 8.5 * uiScale))}px ui-monospace, monospace`;
          ctx.textAlign = 'center';
          const tag = tr.missedFrames > 0
            ? 'COAST'
            : tr.occluded
              ? 'RADAR'
              : tr.sources.length > 0
                ? tr.sources.join('+')
                : 'EST';
          ctx.fillText(tag, ep.x, ep.y - ryPx - 4);
        }

        // Estimated ego pose ring when IMU slip drift is active
        const egoEst = toScreen(wm.egoPoseEstimate.x, wm.egoPoseEstimate.y);
        if (wm.egoPoseEstimate.driftM > 0.05) {
          ctx.strokeStyle = '#d98a4a';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(egoEst.x, egoEst.y, Math.max(10, wm.egoPoseEstimate.driftM * scale * 4), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();

        // Curtain dividing line + draggable handle
        ctx.strokeStyle = '#f2f4f8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(splitX, 0);
        ctx.lineTo(splitX, h);
        ctx.stroke();
        ctx.fillStyle = '#f2f4f8';
        ctx.beginPath();
        ctx.roundRect(splitX - 11, h * 0.5 - 20, 22, 40, 4);
        ctx.fill();
        ctx.fillStyle = '#07090d';
        ctx.font = '700 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('↔', splitX, h * 0.5 + 4);

        // Compact side headers (lifted cleanly above mobile touch pedals when visible)
        const labelY = pedalsRef.current ? h - 86 : h - 14;
        ctx.font = `700 ${Math.round(9.5 * uiScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(242,244,248,0.85)';
        ctx.fillText('ACTUAL ROAD', 12, labelY);
        ctx.textAlign = 'right';
        ctx.fillStyle = wm.stats.cameraBlinded ? '#f59e0b' : '#34d399';
        ctx.fillText(
          wm.stats.cameraBlinded ? 'BELIEF · CAM BLINDED' : `BELIEF · ${wm.stats.fusedTracks} TRACKS`,
          w - 12,
          labelY
        );
      }
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('orientationchange', resize);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    if (curtainRef.current !== null && onBeliefCurtainChange) {
      const splitX = (curtainRef.current / 100) * rect.width;
      if (Math.abs(lx - splitX) < 28) {
        draggingCurtainRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
    }
    pointerDownRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingCurtainRef.current || !onBeliefCurtainChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(10, Math.min(90, Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
    onBeliefCurtainChange(pct);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingCurtainRef.current) {
      draggingCurtainRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!onRoadClick || !snapRef.current || !start) return;
    // Ignore drags or long presses so scrolling never drops accidental cones
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (moved > 10 || performance.now() - start.t > 450) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const cam = lastCamRef.current;
    if (!cam) return;

    // Invert toScreen() so tapping maps accurately to the real rendered road & lanes
    const wx = cam.camX + (cam.egoScreenY - ly) / cam.scale;
    const wy = cam.camY + (lx - cam.w * 0.5) / cam.scale;
    const corridorId = snapRef.current.corridorId;
    const corridor = CORRIDORS[corridorId];
    const halfW = getRoadHalfWidth(corridorId);
    const center = sampleRoad(corridorId, wx);
    const d = wy - center.y;
    // Ignore clicks in the empty outer margin outside road + shoulder
    if (Math.abs(d) > halfW + 1.5) return;

    const laneIdx = Math.max(0, Math.min(corridor.lanes - 1, Math.floor((d + halfW) / corridor.laneWidth)));
    const sOffset = Math.max(14, Math.round(wx - cam.focusS));
    ripplesRef.current.push({ x: lx, y: ly, bornAt: performance.now() });
    onRoadClick(sOffset, laneIdx);
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        draggingCurtainRef.current = false;
        pointerDownRef.current = null;
      }}
      className="w-full h-full block canvas-touch-lock cursor-crosshair"
    />
  );
}
