import { useEffect, useRef } from 'react';
import { ttcColor } from '../core/physics.ts';
import { CORRIDORS, getRoadHalfWidth, sampleRoad } from '../core/roadSpline.ts';
import { POLICY_META, type SimSnapshot } from '../core/types.ts';
import { solveCameraLayout } from './cameraLayout.ts';
import { drawCorridorEnvironment, drawWeatherOverlay } from './corridorRenderer.ts';
import { drawEgoVehicle, drawTrafficVehicle } from './vehicleRenderer.ts';

interface Props {
  snapshot: SimSnapshot | null;
  focusPolicyId: string;
  showRays: boolean;
  showShadows: boolean;
  showTouchPedals?: boolean;
  policyLabels?: Partial<Record<string, string>>;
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
  policyLabels,
  beliefCurtainPct = null,
  onBeliefCurtainChange,
  onRoadClick,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapRef = useRef<SimSnapshot | null>(snapshot);
  snapRef.current = snapshot;
  const focusRef = useRef(focusPolicyId);
  focusRef.current = focusPolicyId;
  const labelsRef = useRef(policyLabels);
  labelsRef.current = policyLabels;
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
    let lastCrashPulseTick = -1;
    let shakeUntil = 0;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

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

      // Subtle damped micro-shake on impact (disabled under prefers-reduced-motion)
      if (focus.crashed && lastCrashPulseTick < 0) {
        lastCrashPulseTick = snap.tick;
        if (!reducedMotion) shakeUntil = now + 260;
      } else if (!focus.crashed && lastCrashPulseTick >= 0) {
        lastCrashPulseTick = -1;
      }
      const shakeMag = !reducedMotion && now < shakeUntil ? ((shakeUntil - now) / 260) * 4.5 : 0;
      const shakeX = shakeMag > 0 ? Math.sin(now * 0.09) * shakeMag : 0;
      const shakeY = shakeMag > 0 ? Math.cos(now * 0.11) * shakeMag : 0;

      lastCamRef.current = { w, h, scale, egoScreenY, camX, camY, focusS: focus.s };
      const toScreen = (wx: number, wy: number) => ({
        x: w * 0.5 + (wy - camY) * scale + shakeX,
        y: egoScreenY - (wx - camX) * scale + shakeY,
      });

      const sStart = camX - 38;
      const sEnd = camX + 95;

      // Living Indian corridor renderer (Mumbai Sea Link, Bengaluru ORR, Agra-Lucknow, ORR kerbs, etc.)
      drawCorridorEnvironment({
        ctx,
        w,
        h,
        scale,
        uiScale,
        corridorId: snap.corridorId,
        weather: snap.weather,
        sStart,
        sEnd,
        halfW,
        toScreen,
      });

      // Draw puddles + subtle animated water-spray ripples underneath vehicles
      for (const a of snap.actors) {
        if (a.kind !== 'puddle') continue;
        if (a.s < sStart - 15 || a.s > sEnd + 15) continue;
        const pt = toScreen(a.x, a.y);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(a.yaw);
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.strokeStyle = 'rgba(125,211,252,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, (a.width * scale) / 2, (a.length * scale) / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (!reducedMotion && (snap.weather === 'monsoon' || snap.weather === 'wet')) {
          const rProg = ((snap.tick * 0.03 + a.s * 0.1) % 1);
          ctx.strokeStyle = `rgba(186,230,253,${(1 - rProg) * 0.45})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, ((a.width * scale) / 2) * (0.3 + rProg * 0.65), ((a.length * scale) / 2) * (0.2 + rProg * 0.65), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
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

      // Draw bespoke top-down Indian traffic silhouettes
      for (const a of snap.actors) {
        if (a.kind === 'puddle' || a.s < sStart - 15 || a.s > sEnd + 15) continue;
        const pt = toScreen(a.x, a.y);
        drawTrafficVehicle({
          ctx,
          x: pt.x,
          y: pt.y,
          yaw: a.yaw,
          widthPx: a.width * scale,
          lengthPx: a.length * scale,
          kind: a.kind,
          accentColor: a.color,
          occluded: a.occluded,
          speedMs: a.v,
          lateralVel: a.vd,
          timeSec: snap.timeSec,
        });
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

      // Draw tyre skid trails & bespoke autonomous EV silhouettes (Channel-1 Identity color)
      const badgeFontPx = Math.round(Math.max(8, 9.5 * uiScale));
      const placedTagBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
      for (const ego of snap.egos) {
        const pm = POLICY_META[ego.policy];
        if (ego.skidTrail.length > 1) {
          ctx.strokeStyle = 'rgba(15,23,42,0.72)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ego.skidTrail.forEach((ptW, idx) => {
            const p = toScreen(ptW.x, ptW.y);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
          ctx.strokeStyle = 'rgba(244,63,94,0.42)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        const pt = toScreen(ego.x, ego.y);
        const isFocus = ego.policy === focus.policy;

        drawEgoVehicle({
          ctx,
          x: pt.x,
          y: pt.y,
          yaw: ego.yaw,
          widthPx: ego.width * scale,
          lengthPx: ego.length * scale,
          accentColor: pm.color,
          policy: ego.policy,
          isFocus,
          crashed: ego.crashed,
          aLong: ego.aLong,
          deltaRad: ego.delta,
          weather: snap.weather,
          timeSec: snap.timeSec,
          reducedMotion,
        });

        // Impact shockwave ring
        if (ego.crashed && !reducedMotion) {
          const pulse = ((now % 900) / 900);
          ctx.strokeStyle = `rgba(244,63,94,${(1 - pulse) * 0.7})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 14 + pulse * 32 * uiScale, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Smart non-overlapping floating identity tag (never stamps untrained fallbacks as AI)
        ctx.fillStyle = ego.crashed ? '#f43f5e' : pm.color;
        ctx.font = `700 ${badgeFontPx}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        const customTag = labelsRef.current?.[ego.policy];
        const tag =
          customTag ??
          (ego.policy === 'manual'
            ? 'YOU'
            : ego.policy === 'math'
              ? w < 420 ? 'RULES' : 'RULE DRIVER'
              : ego.policy === 'clone'
                ? 'COPY (LOCKED)'
                : ego.policy === 'neat'
                  ? w < 420 ? 'STARTER' : 'HAND-TUNED'
                  : w < 420 ? 'RISK' : 'RISK RULES');
        const tagW = ctx.measureText(tag).width + 6;
        const tagHalfW = tagW * 0.5;
        const tagX = Math.max(tagHalfW, Math.min(w - tagHalfW, pt.x));
        let tagY = Math.min(
          pedalsRef.current ? h - 82 : h - 10,
          pt.y + (ego.length * scale) * 0.66 + Math.round(11 * uiScale)
        );
        for (const box of placedTagBoxes) {
          if (tagX + tagHalfW > box.x1 && tagX - tagHalfW < box.x2 && Math.abs(tagY - box.y2) < 12) {
            tagY = Math.max(18, box.y1 - 12);
          }
        }
        placedTagBoxes.push({ x1: tagX - tagHalfW, y1: tagY - 10, x2: tagX + tagHalfW, y2: tagY });
        ctx.fillText(tag, tagX, tagY);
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
      drawWeatherOverlay(ctx, w, h, snap.weather, snap.tick);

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
