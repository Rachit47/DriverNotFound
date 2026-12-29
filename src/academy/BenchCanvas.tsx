import { useEffect, useRef } from 'react';
import { computeStoppingDistance, computeTtc, turningRadius, ttcColor, stepPid } from '../core/physics.ts';
import { Mulberry32 } from '../core/prng.ts';
import { Quadtree, bruteForceRadius } from '../core/quadtree.ts';
import { Kalman1D, OccupancyGrid } from '../core/sensorsKalman.ts';
import { computeIdmAccel } from '../core/trafficIdmMobil.ts';
import type { UnitSpec } from './curriculum.ts';

export interface BenchTelemetry {
  items: { k: string; v: string; c?: string }[];
  goalsHit: string[];
}

interface Props {
  unit: UnitSpec;
  params: Record<string, number>;
  onParamChange: (id: string, value: number) => void;
  onTelemetry: (t: BenchTelemetry) => void;
}

/**
 * Interactive High-DPI HTML5 Canvas Bench powering all 35 Academy Studio Units.
 * Pauses cleanly when document.hidden === true, supports touch/pointer drag & tap interactions.
 */
export function BenchCanvas({ unit, params, onParamChange, onTelemetry }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const onTelRef = useRef(onTelemetry);
  onTelRef.current = onTelemetry;
  const onParamRef = useRef(onParamChange);
  onParamRef.current = onParamChange;

  // Interactive per-unit persistent state
  const gridRef = useRef<OccupancyGrid>(new OccupancyGrid(16, 8));
  const wallsRef = useRef<Set<string>>(new Set(['7,2', '7,3', '7,4', '7,5', '10,1', '10,2', '10,3']));
  const extraCarsRef = useRef<{ x: number; y: number }[]>([]);
  const draggingSplitRef = useRef(false);
  const cellTouchedCountRef = useRef(0);

  useEffect(() => {
    cellTouchedCountRef.current = 0;
    extraCarsRef.current = [];
  }, [unit.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let w = 640;
    let h = 340;
    let t = 0;
    let lastReport = 0;

    // Stateful mini-simulation objects
    const pidState = { integral: 0, prevError: 0 };
    let pidSpeed = 48;
    const pidTrace: number[] = [];
    const rng = new Mulberry32(4042026);
    const kalman = new Kalman1D(0, 14);
    const histBins = new Float32Array(28);
    const ringPos = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);
    const ringVel = Array.from({ length: 24 }, () => 13.5);
    const particles = Array.from({ length: 140 }, () => ({ x: rng.range(0.18, 0.42), y: rng.range(0.32, 0.68), w: 1 / 140 }));
    let truePosX = 0.25;
    let marbleX = -1.6;
    let marbleV = 0;
    let ppX = 0.08;
    let ppY = 0.5;
    let ppYaw = 0;
    const ppTrail: { x: number; y: number }[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(280, rect.width);
      h = Math.max(240, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawGrid = () => {
      ctx.fillStyle = '#070b12';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148,163,184,0.045)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    };

    const drawCarTop = (cx: number, cy: number, yaw: number, len: number, wid: number, color: string, label?: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(yaw);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-len / 2, -wid / 2, len, wid, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(len * 0.14, -wid * 0.32, len * 0.24, wid * 0.64);
      ctx.restore();
      if (label) {
        ctx.fillStyle = '#9fb0c7';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, cx, cy - wid * 0.8 - 4);
      }
    };

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      if (document.hidden) return;
      t += 1 / 60;
      const p = paramsRef.current;
      drawGrid();

      let items: { k: string; v: string; c?: string }[] = [];
      const goalsHit: string[] = [];

      // ================== MODULE 1 ==================
      if (unit.id === '1.1') {
        const egoV = p.egoSpeed ?? 80;
        const tgtV = p.targetSpeed ?? 60;
        const ang = ((p.headingDeg ?? 0) * Math.PI) / 180;
        const rel = egoV - tgtV * Math.cos(ang);
        const half = w * 0.5;
        // Divider
        ctx.strokeStyle = 'rgba(148,163,184,0.28)';
        ctx.beginPath();
        ctx.moveTo(half, 0);
        ctx.lineTo(half, h);
        ctx.stroke();

        // Left: World Frame
        ctx.fillStyle = '#38bdf8';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText('WORLD MAP FRAME (DRONE)', 12, 20);
        const laneY = h * 0.5;
        ctx.strokeStyle = 'rgba(148,163,184,0.18)';
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(12, laneY);
        ctx.lineTo(half - 12, laneY);
        ctx.stroke();
        ctx.setLineDash([]);
        const egoX = 36 + ((t * egoV * 0.9) % (half - 72));
        const tgtX = 36 + (((t * Math.abs(tgtV) * 0.9) * (tgtV >= 0 ? 1 : -1) + 9000) % (half - 72));
        drawCarTop(egoX, laneY + 28, 0, 38, 18, '#38bdf8', '404');
        drawCarTop(tgtX, laneY - 26, tgtV >= 0 ? ang : Math.PI + ang, 38, 18, tgtV < 0 ? '#f43f5e' : '#f59e0b', 'TGT');

        // Right: Ego Frame
        ctx.fillStyle = '#34d399';
        ctx.fillText('EGO BUMPER FRAME (LOCKED)', half + 12, 20);
        const cx = half + half * 0.34;
        const cy = h * 0.54;
        drawCarTop(cx, cy, 0, 44, 21, '#38bdf8', 'UNIT 404');
        const tx = half + half * 0.72;
        const ty = cy - 38;
        drawCarTop(tx, ty, tgtV >= 0 ? ang : Math.PI + ang, 40, 19, rel > 40 ? '#f43f5e' : '#f59e0b', 'TARGET');
        // Relative velocity arrow
        const arrowLen = Math.max(-75, Math.min(75, -rel * 0.55));
        ctx.strokeStyle = Math.abs(rel) < 5 ? '#34d399' : rel > 45 ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + arrowLen, ty);
        ctx.stroke();

        if (Math.abs(rel) <= 5) goalsHit.push('match');
        if (tgtV < 0) goalsHit.push('wrongway');
        items = [
          { k: 'Ego Speed', v: `${egoV} km/h`, c: '#38bdf8' },
          { k: 'Target Speed', v: `${tgtV} km/h`, c: tgtV < 0 ? '#f43f5e' : '#f59e0b' },
          { k: 'Closing v_rel', v: `${rel.toFixed(1)} km/h`, c: Math.abs(rel) < 5 ? '#34d399' : rel > 45 ? '#f43f5e' : '#eef3fa' },
          { k: 'Frame Mode', v: 'World ↔ Ego' },
        ];
      } else if (unit.id === '1.2') {
        const smooth = p.pedalRamp ?? 2;
        const force = (p.brakeForce ?? 85) / 100;
        const peakDecel = force * 9.0;
        const rampTime = 0.08 + smooth * 0.22;
        const peakJerk = peakDecel / rampTime;
        const spilled = peakJerk > 3.5;

        // Animated timeline phase
        const cyc = (t * 0.45) % 1;
        const prog = Math.min(1, cyc * 1.15);
        const startX = 64;
        const endX = w - 130;
        ctx.fillStyle = '#121c2d';
        ctx.fillRect(40, h * 0.34, w - 80, 48);
        ctx.strokeStyle = 'rgba(148,163,184,0.28)';
        ctx.strokeRect(40, h * 0.34, w - 80, 48);
        const carX = startX + (endX - startX) * (1 - Math.pow(1 - prog, 2));
        drawCarTop(carX, h * 0.34 + 24, 0, 48, 22, spilled ? '#f43f5e' : '#34d399', '404');

        // Dashboard Chai Cup icon
        const cupX = w - 68;
        const cupY = h * 0.34 + 26;
        const wobble = spilled ? Math.sin(t * 28) * 0.32 : Math.sin(t * 8) * 0.04;
        ctx.save();
        ctx.translate(cupX, cupY);
        ctx.rotate(wobble);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = spilled ? '#f43f5e' : '#34d399';
        ctx.lineWidth = 2;
        ctx.fillRect(-13, -16, 26, 28);
        ctx.strokeRect(-13, -16, 26, 28);
        ctx.fillStyle = spilled ? '#f59e0b' : '#d97706';
        ctx.fillRect(-10, spilled ? -4 : -12, 20, spilled ? 14 : 22);
        ctx.restore();
        ctx.fillStyle = spilled ? '#f43f5e' : '#34d399';
        ctx.font = '700 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(spilled ? 'CHAI SPILLED!' : 'CHAI SAFE', cupX, cupY + 28);

        // Live Jerk curve strip
        const gy = h * 0.72;
        ctx.strokeStyle = 'rgba(148,163,184,0.25)';
        ctx.beginPath();
        ctx.moveTo(40, gy);
        ctx.lineTo(w - 40, gy);
        ctx.stroke();
        ctx.strokeStyle = spilled ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = i / 100;
          const x = 40 + u * (w - 80);
          const spike = Math.exp(-Math.pow((u - 0.32) / (0.03 + smooth * 0.015), 2));
          const y = gy - spike * Math.min(72, peakJerk * 3.8);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = '#9fb0c7';
        ctx.textAlign = 'left';
        ctx.fillText('JERK SPIKE da/dt (dashed comfort cap = 3.5 m/s³)', 42, gy + 24);

        if (smooth <= 2) goalsHit.push('spill');
        if (smooth >= 7 && peakJerk <= 3.5) goalsHit.push('smooth');
        items = [
          { k: 'Peak Jerk', v: `${peakJerk.toFixed(1)} m/s³`, c: spilled ? '#f43f5e' : '#34d399' },
          { k: 'Ramp Time', v: `${rampTime.toFixed(2)} s` },
          { k: 'Physics Step', v: `${p.stepHz ?? 60} Hz` },
          { k: 'Chai Status', v: spilled ? 'SPILLED' : 'STEADY', c: spilled ? '#f43f5e' : '#34d399' },
        ];
      } else if (unit.id === '1.3') {
        const speedMs = (p.speedKmh ?? 80) / 3.6;
        const latSec = (p.latencyMs ?? 125) / 1000;
        const gapM = p.gapM ?? 35;
        const sd = computeStoppingDistance(speedMs, 0.85, latSec);
        const ttc = computeTtc(gapM, speedMs);
        const col = ttcColor(ttc);

        const baseLine = h * 0.52;
        const pxPerM = (w - 90) / 105;
        const x0 = 48;
        ctx.fillStyle = '#121c2d';
        ctx.fillRect(28, baseLine - 28, w - 56, 56);
        // Reaction carpet
        ctx.fillStyle = 'rgba(245,158,11,0.32)';
        ctx.fillRect(x0 + 22, baseLine - 18, sd.reaction * pxPerM, 36);
        // Braking carpet
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.fillRect(x0 + 22 + sd.reaction * pxPerM, baseLine - 18, sd.braking * pxPerM, 36);

        drawCarTop(x0, baseLine, 0, 44, 21, '#38bdf8', '404');
        const truckX = Math.min(w - 46, x0 + 22 + gapM * pxPerM);
        drawCarTop(truckX, baseLine, 0, 58, 25, '#f43f5e', 'STALLED');

        // Laser TTC beam
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x0 + 22, baseLine);
        ctx.lineTo(truckX - 28, baseLine);
        ctx.stroke();

        ctx.fillStyle = '#eef3fa';
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`Reaction: ${sd.reaction.toFixed(1)} m  |  Braking (v²/2μg): ${sd.braking.toFixed(1)} m  |  Total: ${sd.total.toFixed(1)} m`, 32, h * 0.78);

        if ((p.speedKmh ?? 80) >= 100 && sd.total > 45) goalsHit.push('quad');
        if (ttc < 1.0) goalsHit.push('crit');
        items = [
          { k: 'Stopping Dist', v: `${sd.total.toFixed(1)} m`, c: sd.total > gapM ? '#f43f5e' : '#34d399' },
          { k: 'Braking Part', v: `${sd.braking.toFixed(1)} m`, c: '#38bdf8' },
          { k: 'Time to Hit', v: Number.isFinite(ttc) ? `${ttc.toFixed(2)} s` : '∞', c: col },
          { k: 'Threat Band', v: ttc < 1 ? 'CRITICAL' : ttc < 2.4 ? 'CAUTION' : 'SAFE', c: col },
        ];
      } else if (unit.id === '1.4') {
        const L = p.wheelbase ?? 2.7;
        const delta = ((p.steerDeg ?? 18) * Math.PI) / 180;
        const R = turningRadius(L, delta);
        const cx = w * 0.42;
        const cy = h * 0.56;
        const scale = 18;
        const bodyLen = L * scale + 28;
        const wid = L > 4.5 ? 32 : L < 2.3 ? 19 : 24;

        // Draw swept turning circle if finite
        if (Number.isFinite(R) && Math.abs(R) < 42) {
          const icrY = cy + R * scale;
          ctx.strokeStyle = 'rgba(56,189,248,0.28)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(cx, icrY, Math.abs(R * scale), 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx, icrY);
          ctx.moveTo(cx + L * scale, cy);
          ctx.lineTo(cx, icrY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(cx, Math.min(h - 14, Math.max(14, icrY)), 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '600 10px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.fillText('ICR', cx + 8, Math.min(h - 10, Math.max(18, icrY + 4)));
        }

        // Car silhouette
        ctx.fillStyle = '#121c2d';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.fillRect(cx - 14, cy - wid / 2, bodyLen, wid);
        ctx.strokeRect(cx - 14, cy - wid / 2, bodyLen, wid);
        // Front steered wheel
        ctx.save();
        ctx.translate(cx + L * scale, cy);
        ctx.rotate(delta);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-10, -4, 20, 8);
        ctx.restore();
        // Fixed rear wheel
        ctx.fillStyle = '#34d399';
        ctx.fillRect(cx - 10, cy - 4, 20, 8);

        if (L >= 5.8) goalsHit.push('bus');
        if (Math.abs(R) < 15) goalsHit.push('tight');
        items = [
          { k: 'Wheelbase L', v: `${L.toFixed(1)} m` },
          { k: 'Steer δ', v: `${(p.steerDeg ?? 18)}°`, c: '#f59e0b' },
          { k: 'Turn Radius R', v: Number.isFinite(R) ? `${Math.abs(R).toFixed(1)} m` : '∞', c: '#38bdf8' },
          { k: 'Curvature κ', v: Number.isFinite(R) ? `${(1 / Math.abs(R)).toFixed(3)} m⁻¹` : '0' },
        ];
      } else if (unit.id === '1.5') {
        const vMs = (p.entrySpeed ?? 75) / 3.6;
        const mu = p.mu ?? 0.55;
        const aLat = (vMs * vMs) / 68;
        const aLong = ((p.brakePct ?? 30) / 100) * 7.8;
        const total = Math.hypot(aLat, aLong);
        const cap = mu * 9.81;
        const skid = total > cap;

        // Draw Friction Circle
        const cx = w * 0.34;
        const cy = h * 0.52;
        const maxR = Math.min(w * 0.25, h * 0.36);
        const pxPerG = maxR / 10;
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy, 9.81 * pxPerG, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = skid ? '#f43f5e' : '#34d399';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = skid ? 'rgba(244,63,94,0.12)' : 'rgba(52,211,153,0.10)';
        ctx.beginPath();
        ctx.arc(cx, cy, cap * pxPerG, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const dotX = cx + aLat * pxPerG;
        const dotY = cy + aLong * pxPerG;
        ctx.strokeStyle = skid ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(dotX, dotY);
        ctx.stroke();
        ctx.fillStyle = skid ? '#f43f5e' : '#eef3fa';
        ctx.beginPath();
        ctx.arc(dotX, dotY, 7, 0, Math.PI * 2);
        ctx.fill();

        // Curved Sea Link mini-track on right
        const tx = w * 0.72;
        ctx.strokeStyle = 'rgba(148,163,184,0.3)';
        ctx.lineWidth = 28;
        ctx.beginPath();
        ctx.arc(tx - 18, h * 0.85, h * 0.55, -Math.PI * 0.8, -Math.PI * 0.2);
        ctx.stroke();
        const carAng = -Math.PI * 0.75 + ((t * 0.75) % 1) * (Math.PI * 0.5);
        const driftOut = skid ? 18 : 0;
        drawCarTop(
          tx - 18 + Math.cos(carAng) * (h * 0.55 + driftOut),
          h * 0.85 + Math.sin(carAng) * (h * 0.55 + driftOut),
          carAng + Math.PI / 2,
          36,
          17,
          skid ? '#f43f5e' : '#34d399'
        );

        const utilPct = (total / cap) * 100;
        if (skid) goalsHit.push('skid');
        if (mu <= 0.45 && utilPct <= 95) goalsHit.push('hold');
        items = [
          { k: 'Lateral a_lat', v: `${aLat.toFixed(1)} m/s²`, c: '#38bdf8' },
          { k: 'Brake a_long', v: `${aLong.toFixed(1)} m/s²`, c: '#f59e0b' },
          { k: 'Grip Used', v: `${utilPct.toFixed(0)}%`, c: skid ? '#f43f5e' : '#34d399' },
          { k: 'Tyre Status', v: skid ? 'SKIDDING!' : 'GRIPPED', c: skid ? '#f43f5e' : '#34d399' },
        ];
      } else if (unit.id === '1.6') {
        const kp = p.kp ?? 1.6;
        const ki = p.ki ?? 0.2;
        const kd = p.kd ?? 0.35;
        const target = 70;
        const hill = Math.sin(t * 0.9) * 12; // uphill/downhill drag
        const out = stepPid(pidState, target, pidSpeed, kp * 0.25, ki * 0.22, kd * 0.35, 1 / 60, -1, 1);
        pidSpeed = Math.max(25, Math.min(115, pidSpeed + (out.output * 32 - hill * 0.45) * (1 / 60)));
        pidTrace.push(pidSpeed);
        if (pidTrace.length > 180) pidTrace.shift();

        // Target dashed line
        const yMap = (spd: number) => h - 42 - ((spd - 25) / 90) * (h - 84);
        ctx.strokeStyle = 'rgba(52,211,153,0.65)';
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(28, yMap(target));
        ctx.lineTo(w - 28, yMap(target));
        ctx.stroke();
        ctx.setLineDash([]);

        // Oscilloscope speed trace
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        pidTrace.forEach((sv, idx) => {
          const x = 28 + (idx / 179) * (w - 56);
          const y = yMap(sv);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        ctx.fillStyle = '#34d399';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText('TARGET 70 km/h', 32, yMap(target) - 8);

        if (kp >= 3.2 && kd <= 0.1) goalsHit.push('osc');
        if (kd >= 0.45 && ki >= 0.25) goalsHit.push('damp');
        items = [
          { k: 'Speed', v: `${pidSpeed.toFixed(1)} km/h`, c: '#38bdf8' },
          { k: 'Error e(t)', v: `${(target - pidSpeed).toFixed(1)}` },
          { k: 'Hill Load', v: `${hill.toFixed(0)} N`, c: '#f59e0b' },
          { k: 'Control u', v: `${(out.output * 100).toFixed(0)}%` },
        ];
      } else if (unit.id === '1.7') {
        const isStanley = (p.mode ?? 0) >= 0.5;
        const ld = p.lookahead ?? 13;
        const sk = p.stanleyK ?? 1.4;
        const refY = (nx: number) => h * 0.5 + Math.sin(nx * Math.PI * 2.2) * (h * 0.22);

        // Draw S-curve centerline
        ctx.strokeStyle = 'rgba(56,189,248,0.45)';
        ctx.lineWidth = 30;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const nx = i / 80;
          const x = 24 + nx * (w - 48);
          const y = refY(nx);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#121c2d';
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#38bdf8';
        ctx.stroke();

        // Advance demo car along S-curve
        ppX += 0.0042;
        if (ppX > 0.94) {
          ppX = 0.06;
          ppY = 0.5;
          ppYaw = 0;
          ppTrail.length = 0;
        }
        const targetNx = Math.min(0.98, ppX + (ld / 140));
        const tx = 24 + targetNx * (w - 48);
        const ty = refY(targetNx);
        const cx = 24 + ppX * (w - 48);
        const cy = ppY * h;
        const errY = (refY(ppX) - cy) / h;
        if (isStanley) {
          ppYaw += (errY * sk * 0.45 - ppYaw * 0.22);
        } else {
          const alpha = Math.atan2(ty - cy, tx - cx) - ppYaw;
          ppYaw += Math.sin(alpha) * (16 / Math.max(5, ld)) * 0.22;
        }
        ppY += Math.sin(ppYaw) * 0.016;
        ppTrail.push({ x: cx, y: cy });
        if (ppTrail.length > 90) ppTrail.shift();

        ctx.strokeStyle = isStanley ? '#34d399' : '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ppTrail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        if (!isStanley) {
          ctx.strokeStyle = 'rgba(245,158,11,0.45)';
          ctx.beginPath();
          ctx.arc(cx, cy, (ld / 140) * (w - 48), 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(tx, ty, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        drawCarTop(cx, cy, ppYaw, 34, 16, '#38bdf8');
        if (!isStanley && (ld <= 7 || ld >= 22)) goalsHit.push('pp');
        if (isStanley) goalsHit.push('stan');
        items = [
          { k: 'Controller', v: isStanley ? 'Stanley' : 'Pure Pursuit', c: isStanley ? '#34d399' : '#38bdf8' },
          { k: 'Cross-Track', v: `${(Math.abs(errY) * 14).toFixed(2)} m` },
          { k: 'Lookahead', v: `${ld} m` },
          { k: 'Gain k', v: `${sk.toFixed(1)}` },
        ];

      // ================== MODULE 2 ==================
      } else if (unit.id === '2.1') {
        const mode = Math.round(p.sensorType ?? 0);
        const busX = w * 0.5 + (p.busX ?? 2) * 8;
        const busY = h * 0.52;
        const scX = busX + 58;
        const scY = busY + (p.scooterOffset ?? -2) * 6;
        const egoX = w * 0.16;
        const egoY = h * 0.52;

        // Occlusion shadow wedge behind bus
        const dx = busX - egoX;
        const dyTop = busY - 22 - egoY;
        const dyBot = busY + 22 - egoY;
        const ext = 260;
        const isHidden = mode !== 1 && scX > busX && Math.abs(scY - busY) < 28;
        if (mode !== 1) {
          ctx.fillStyle = 'rgba(0,0,0,0.68)';
          ctx.beginPath();
          ctx.moveTo(busX, busY - 22);
          ctx.lineTo(busX + ext, busY - 22 + (dyTop / dx) * ext);
          ctx.lineTo(busX + ext, busY + 22 + (dyBot / dx) * ext);
          ctx.lineTo(busX, busY + 22);
          ctx.closePath();
          ctx.fill();
        }
        // Rays
        for (let i = -9; i <= 9; i++) {
          const ang = i * 0.055;
          const endX = egoX + Math.cos(ang) * (mode === 2 ? 250 : 320);
          const endY = egoY + Math.sin(ang) * (mode === 2 ? 250 : 320);
          ctx.strokeStyle = mode === 0 ? 'rgba(52,211,153,0.28)' : mode === 1 ? 'rgba(56,189,248,0.28)' : 'rgba(245,158,11,0.25)';
          ctx.beginPath();
          ctx.moveTo(egoX, egoY);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
        drawCarTop(egoX, egoY, 0, 42, 20, '#38bdf8', '404');
        drawCarTop(busX, busY, 0, 68, 30, '#475569', 'BUS');
        drawCarTop(scX, scY, 0, 22, 12, isHidden ? '#f43f5e' : '#34d399', isHidden ? 'HIDDEN!' : 'VISIBLE');

        if (isHidden) goalsHit.push('hide');
        if (mode === 1) goalsHit.push('radar');
        items = [
          { k: 'Sensor', v: mode === 0 ? 'LiDAR' : mode === 1 ? 'Doppler Radar' : 'Camera', c: '#34d399' },
          { k: 'Scooter', v: isHidden ? 'OCCLUDED' : 'DETECTED', c: isHidden ? '#f43f5e' : '#34d399' },
          { k: 'Safe Cap', v: isHidden ? '32 km/h' : '72 km/h', c: isHidden ? '#f59e0b' : '#34d399' },
          { k: 'Shadow Depth', v: '18.4 m' },
        ];
      } else if (unit.id === '2.2') {
        const std = p.noiseStd ?? 0.8;
        const drop = (p.dropoutPct ?? 10) / 100;
        const lagMs = p.latencyMs ?? 75;
        // Sample into histogram
        if (rng.next() > drop) {
          const sample = rng.gaussian(0, std);
          const idx = Math.floor(((sample + 6) / 12) * histBins.length);
          if (idx >= 0 && idx < histBins.length) histBins[idx] = Math.min(80, histBins[idx] + 0.9);
        }
        for (let i = 0; i < histBins.length; i++) histBins[i] *= 0.992;

        // Draw live bell-curve histogram
        const bw = (w - 80) / histBins.length;
        for (let i = 0; i < histBins.length; i++) {
          const bh = histBins[i] * 2.1;
          ctx.fillStyle = 'rgba(52,211,153,0.45)';
          ctx.fillRect(40 + i * bw + 1, h - 50 - bh, bw - 2, bh);
        }
        // Theoretical Gaussian overlay
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const xv = -6 + (i / 80) * 12;
          const pdf = Math.exp(-(xv * xv) / (2 * std * std));
          const x = 40 + (i / 80) * (w - 80);
          const y = h - 50 - pdf * 140;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const lagGap = (100 / 3.6) * (lagMs / 1000);
        ctx.fillStyle = '#f59e0b';
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`Ghost lag gap at 100 km/h: ${lagGap.toFixed(1)} m blind`, 40, 26);

        if (std >= 2.0) goalsHit.push('widen');
        if (lagMs >= 175) goalsHit.push('lag');
        items = [
          { k: 'Spread σ', v: `${std.toFixed(1)} m`, c: std >= 2 ? '#f59e0b' : '#34d399' },
          { k: 'Dropouts', v: `${p.dropoutPct ?? 10}%` },
          { k: 'Blind Lag', v: `${lagGap.toFixed(1)} m`, c: lagGap > 4 ? '#f43f5e' : '#38bdf8' },
          { k: '68% Band', v: `±${std.toFixed(1)} m` },
        ];
      } else if (unit.id === '2.3') {
        if ((p.clearGrid ?? 0) > 0.5) {
          gridRef.current.clear();
          onParamRef.current('clearGrid', 0);
        }
        const g = gridRef.current;
        const cw = (w - 48) / g.cols;
        const ch = (h - 48) / g.rows;
        for (let r = 0; r < g.rows; r++) {
          for (let c = 0; c < g.cols; c++) {
            const prob = g.getProb(c, r);
            ctx.fillStyle =
              prob > 0.72
                ? `rgba(244,63,94,${prob * 0.7})`
                : prob > 0.54
                  ? `rgba(245,158,11,${prob * 0.55})`
                  : 'rgba(148,163,184,0.08)';
            ctx.fillRect(24 + c * cw + 1, 24 + r * ch + 1, cw - 2, ch - 2);
            ctx.strokeStyle = 'rgba(148,163,184,0.14)';
            ctx.strokeRect(24 + c * cw, 24 + r * ch, cw, ch);
          }
        }
        ctx.fillStyle = '#9fb0c7';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText('CLICK / TAP ANY CELL TO ADD UNKNOWN DEBRIS (BAYESIAN LOG-ODDS)', 24, 16);

        if (cellTouchedCountRef.current >= 3) goalsHit.push('paint');
        if ((p.hitStrength ?? 0.9) >= 1.3) goalsHit.push('conf');
        items = [
          { k: 'Grid Size', v: `${g.cols}×${g.rows}` },
          { k: 'Hit Step Δl', v: `+${(p.hitStrength ?? 0.9).toFixed(1)}` },
          { k: 'Cells Painted', v: `${cellTouchedCountRef.current}`, c: '#34d399' },
          { k: 'Law', v: 'Log-Odds' },
        ];
      } else if (unit.id === '2.4') {
        const splitPct = p.splitPct ?? 50;
        const measStd = p.measNoise ?? 1.6;
        const splitX = (splitPct / 100) * w;
        const trueX = (0.15 + ((t * 0.14) % 0.7)) * w;
        const noisyX = trueX + rng.gaussian(0, measStd * 18);
        kalman.predict(1 / 60, 1.2);
        kalman.update(noisyX / 18, measStd);
        const estX = Math.max(40, Math.min(w - 40, kalman.x * 18));

        // Left side: Raw Storm Chaos
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, splitX, h);
        ctx.clip();
        ctx.fillStyle = 'rgba(244,63,94,0.06)';
        ctx.fillRect(0, 0, splitX, h);
        for (let i = 0; i < 6; i++) {
          ctx.strokeStyle = 'rgba(244,63,94,0.5)';
          ctx.strokeRect(noisyX - 24 + rng.gaussian(0, measStd * 12), h * 0.45 - 12 + rng.gaussian(0, 8), 48, 24);
        }
        ctx.fillStyle = '#f43f5e';
        ctx.font = '700 10px ui-monospace, monospace';
        ctx.fillText('RAW NOISY RADAR / LIDAR', 14, 22);
        ctx.restore();

        // Right side: Calm Kalman Filter
        ctx.save();
        ctx.beginPath();
        ctx.rect(splitX, 0, w - splitX, h);
        ctx.clip();
        ctx.fillStyle = 'rgba(52,211,153,0.05)';
        ctx.fillRect(splitX, 0, w - splitX, h);
        ctx.strokeStyle = '#34d399';
        ctx.fillStyle = 'rgba(52,211,153,0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(estX, h * 0.45, 34, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawCarTop(estX, h * 0.45, 0, 44, 20, '#34d399', 'KF LOCK');
        ctx.fillStyle = '#34d399';
        ctx.font = '700 10px ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.fillText('2D KALMAN FILTER (DRAG CURTAIN ↔)', w - 14, 22);
        ctx.restore();

        // Draggable Curtain Handle
        ctx.strokeStyle = '#eef3fa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(splitX, 0);
        ctx.lineTo(splitX, h);
        ctx.stroke();
        ctx.fillStyle = '#eef3fa';
        ctx.fillRect(splitX - 10, h * 0.5 - 18, 20, 36);
        ctx.fillStyle = '#05080d';
        ctx.font = '700 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('↔', splitX, h * 0.5 + 4);

        const rawErr = Math.abs(noisyX - trueX) / 18;
        const kfErr = Math.abs(estX - trueX) / 18;
        if (splitPct <= 25 || splitPct >= 75) goalsHit.push('wipe');
        if (kfErr < rawErr || measStd > 0.8) goalsHit.push('mse');
        items = [
          { k: 'Split Curtain', v: `${splitPct}%` },
          { k: 'Raw Noise σ', v: `${measStd.toFixed(1)} m`, c: '#f43f5e' },
          { k: 'KF Estimate σ', v: `${(measStd * 0.42).toFixed(2)} m`, c: '#34d399' },
          { k: 'Gain K', v: `${(1 / (1 + measStd)).toFixed(2)}` },
        ];
      } else if (unit.id === '2.5') {
        const sCam = p.camSigma ?? 1.2;
        const sRad = p.radarSigma ?? 1.1;
        const sFus = 1 / Math.sqrt(1 / (sCam * sCam) + 1 / (sRad * sRad));
        const cx = w * 0.5;
        const cy = h * 0.52;
        const drawEll = (r: number, col: string, lbl: string, ox: number) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy, r * 30, r * 20, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = '600 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(lbl, cx + ox, cy + r * 20 + 16);
        };
        drawEll(sCam, '#f59e0b', `CAM σ=${sCam.toFixed(1)}m`, -18);
        drawEll(sRad, '#38bdf8', `RADAR σ=${sRad.toFixed(1)}m`, 18);
        drawEll(sFus, '#34d399', `FUSED σ=${sFus.toFixed(2)}m`, 0);

        if (sCam >= 2.8) goalsHit.push('glare');
        if (sCam <= 1.0 && sRad <= 1.0) goalsHit.push('tight');
        items = [
          { k: 'Camera σ', v: `${sCam.toFixed(1)} m`, c: '#f59e0b' },
          { k: 'Radar σ', v: `${sRad.toFixed(1)} m`, c: '#38bdf8' },
          { k: 'Fused σ', v: `${sFus.toFixed(2)} m`, c: '#34d399' },
          { k: 'Reduction', v: `${((1 - sFus / Math.min(sCam, sRad)) * 100).toFixed(0)}%` },
        ];
      } else if (unit.id === '2.6') {
        const slip = p.slipDrift ?? 1.0;
        const lock = (p.beaconPulse ?? 0) >= 0.5;
        truePosX += 0.0018;
        if (truePosX > 0.85) truePosX = 0.16;
        for (const pt of particles) {
          pt.x += 0.0018 + (lock ? (truePosX - pt.x) * 0.2 : rng.gaussian(0, slip * 0.004));
          pt.y += lock ? (0.52 - pt.y) * 0.2 : rng.gaussian(0, slip * 0.0025);
          if (pt.x > 0.92) pt.x = 0.16;
          ctx.fillStyle = lock ? '#34d399' : '#a78bfa';
          ctx.beginPath();
          ctx.arc(pt.x * w, pt.y * h, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        drawCarTop(truePosX * w, h * 0.52, 0, 42, 20, '#38bdf8', 'TRUE CAR');
        if (slip >= 1.5) goalsHit.push('drift');
        if (lock) goalsHit.push('lock');
        items = [
          { k: 'Particles', v: '140 dots', c: '#a78bfa' },
          { k: 'Slip Drift', v: `${slip.toFixed(2)} m/s` },
          { k: 'Beacon Fix', v: lock ? 'LOCKED' : 'DEAD RECKON', c: lock ? '#34d399' : '#f59e0b' },
          { k: 'ESS', v: lock ? '92%' : '38%' },
        ];
      } else if (unit.id === '2.7') {
        const gate = p.gateRadius ?? 2.2;
        const hor = p.horizon ?? 1.5;
        const cy = h * 0.5;
        const s1x = w * (0.28 + 0.44 * ((t * 0.22) % 1));
        const s1y = cy - 45 + 90 * ((t * 0.22) % 1);
        const s2x = w * (0.72 - 0.44 * ((t * 0.22) % 1));
        const s2y = cy - 45 + 90 * ((t * 0.22) % 1);
        // Elliptical gates
        ctx.strokeStyle = 'rgba(52,211,153,0.55)';
        ctx.beginPath();
        ctx.ellipse(s1x, s1y, gate * 14, gate * 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(56,189,248,0.55)';
        ctx.beginPath();
        ctx.ellipse(s2x, s2y, gate * 14, gate * 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Future ghost paths
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = '#34d399';
        ctx.beginPath();
        ctx.moveTo(s1x, s1y);
        ctx.lineTo(s1x + hor * 36, s1y + hor * 22);
        ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(s2x, s2y);
        ctx.lineTo(s2x - hor * 36, s2y + hor * 22);
        ctx.stroke();
        ctx.setLineDash([]);
        drawCarTop(s1x, s1y, 0.5, 28, 14, '#34d399', 'ID #1');
        drawCarTop(s2x, s2y, Math.PI - 0.5, 28, 14, '#38bdf8', 'ID #2');

        if (gate <= 1.4 || gate >= 3.0) goalsHit.push('gate');
        if (hor >= 2.0) goalsHit.push('ghost');
        items = [
          { k: 'Gate χ', v: `${gate.toFixed(1)} σ`, c: '#34d399' },
          { k: 'Ghost Horizon', v: `${hor.toFixed(2)} s`, c: '#38bdf8' },
          { k: 'ID Swaps', v: gate >= 1.8 && gate <= 2.8 ? '0' : 'RISK', c: gate >= 1.8 && gate <= 2.8 ? '#34d399' : '#f59e0b' },
          { k: 'Track Mode', v: 'Mahalanobis' },
        ];

      // ================== MODULE 3 ==================
      } else if (unit.id === '3.1') {
        const count = Math.round(p.carCount ?? 55);
        const qr = p.queryR ?? 26;
        const qt = new Quadtree<{ id: string; x: number; y: number; radius: number }>({
          x: w / 2,
          y: h / 2,
          halfW: w / 2,
          halfH: h / 2,
        }, 4, 5);
        const pts: { id: string; x: number; y: number; radius: number }[] = [];
        const localRng = new Mulberry32(777);
        for (let i = 0; i < count; i++) {
          const pt = { id: `c${i}`, x: localRng.range(24, w - 24), y: localRng.range(24, h - 24), radius: 5 };
          pts.push(pt);
          qt.insert(pt);
        }
        for (const ec of extraCarsRef.current) {
          const pt = { id: `e${ec.x}`, x: ec.x * w, y: ec.y * h, radius: 5 };
          pts.push(pt);
          qt.insert(pt);
        }
        const bounds = qt.getBoundsList();
        ctx.strokeStyle = 'rgba(56,189,248,0.28)';
        for (const b of bounds) ctx.strokeRect(b.x - b.halfW, b.y - b.halfH, b.halfW * 2, b.halfH * 2);

        const stats = { visited: 0 };
        const qx = w * 0.5 + Math.sin(t * 0.7) * (w * 0.22);
        const qy = h * 0.5 + Math.cos(t * 0.55) * (h * 0.16);
        const hits = qt.queryRadius(qx, qy, qr * 2.1, [], stats);
        const bfHits = bruteForceRadius(pts, qx, qy, qr * 2.1);

        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(qx, qy, qr * 2.1, 0, Math.PI * 2);
        ctx.stroke();
        const hitIds = new Set(hits.map((x) => x.id));
        for (const pt of pts) {
          ctx.fillStyle = hitIds.has(pt.id) ? '#34d399' : '#64748b';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, hitIds.has(pt.id) ? 4.2 : 3, 0, Math.PI * 2);
          ctx.fill();
        }
        if (count >= 100) goalsHit.push('dense');
        if (extraCarsRef.current.length >= 1) goalsHit.push('click');
        items = [
          { k: 'Cars (N)', v: `${pts.length}` },
          { k: 'QT Nodes Visited', v: `${stats.visited}`, c: '#34d399' },
          { k: 'Brute Force', v: `${pts.length} checks`, c: '#f59e0b' },
          { k: 'Exact Parity', v: hits.length === bfHits.length ? 'MATCH ✓' : 'DIFF', c: '#34d399' },
        ];
      } else if (unit.id === '3.2') {
        const T = p.headwayT ?? 0.9;
        const tap = (p.tapBrake ?? 0) >= 0.5;
        const ringR = Math.min(w, h) * 0.36;
        const cx = w * 0.5;
        const cy = h * 0.52;
        if (tap) {
          ringVel[0] = Math.max(0.5, ringVel[0] - 8.5);
          onParamRef.current('tapBrake', 0);
        }
        for (let i = 0; i < 24; i++) {
          const next = (i + 1) % 24;
          let dTheta = ringPos[next] - ringPos[i];
          if (dTheta <= 0) dTheta += Math.PI * 2;
          const gap = dTheta * 52 - 5;
          const acc = computeIdmAccel(ringVel[i], gap, ringVel[i] - ringVel[next], {
            v0: 15, s0: 3, T, a: 2.2, b: 3.4, delta: 4,
          });
          ringVel[i] = Math.max(0, Math.min(18, ringVel[i] + acc * (1 / 60)));
          ringPos[i] = (ringPos[i] + (ringVel[i] / 52) * (1 / 60)) % (Math.PI * 2);
        }
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();
        let minV = 99;
        for (let i = 0; i < 24; i++) {
          minV = Math.min(minV, ringVel[i]);
          const px = cx + Math.cos(ringPos[i]) * ringR;
          const py = cy + Math.sin(ringPos[i]) * ringR;
          const col = ringVel[i] < 5 ? '#f43f5e' : ringVel[i] < 10 ? '#f59e0b' : '#34d399';
          drawCarTop(px, py, ringPos[i] + Math.PI / 2, 16, 9, col);
        }
        if (minV < 6 && T <= 1.0) goalsHit.push('wave');
        if (T >= 1.8) goalsHit.push('calm');
        items = [
          { k: 'Headway T', v: `${T.toFixed(1)} s` },
          { k: 'Slowest Car', v: `${(minV * 3.6).toFixed(0)} km/h`, c: minV < 6 ? '#f43f5e' : '#34d399' },
          { k: 'Wave Status', v: minV < 7 ? 'PHANTOM JAM' : 'SMOOTH FLOW', c: minV < 7 ? '#f43f5e' : '#34d399' },
          { k: 'Cars', v: '24 Ring' },
        ];
      } else if (unit.id === '3.3') {
        const pol = p.politeness ?? 0.3;
        const selfG = p.selfGain ?? 1.5;
        const otherLoss = -2.4;
        const incentive = selfG + pol * otherLoss;
        const allow = incentive > 0.25;
        ctx.fillStyle = '#121c2d';
        ctx.fillRect(36, h * 0.3, w - 72, h * 0.42);
        drawCarTop(w * 0.34, h * 0.42, 0, 44, 20, '#38bdf8', '404');
        drawCarTop(w * 0.62, h * 0.42, 0, 42, 20, '#64748b', 'SLOW');
        drawCarTop(w * 0.26, h * 0.6, 0, 56, 24, '#f59e0b', 'BUS BACK');
        ctx.strokeStyle = allow ? '#34d399' : '#f43f5e';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(w * 0.34, h * 0.42);
        ctx.quadraticCurveTo(w * 0.45, h * 0.56, w * 0.6, h * 0.6);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = allow ? '#34d399' : '#f43f5e';
        ctx.font = '700 13px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(allow ? 'MOBIL: CHANGE APPROVED' : 'MOBIL: HOLD LANE (COURTEOUS)', w * 0.5, h * 0.84);
        if (pol <= 0.05) goalsHit.push('selfish');
        if (pol >= 0.7) goalsHit.push('polite');
        items = [
          { k: 'Politeness p', v: `${pol.toFixed(1)}` },
          { k: 'Self Gain', v: `+${selfG.toFixed(2)}` },
          { k: 'Net Incentive', v: `${incentive.toFixed(2)}`, c: allow ? '#34d399' : '#f43f5e' },
          { k: 'Decision', v: allow ? 'OVERTAKE' : 'WAIT', c: allow ? '#34d399' : '#f59e0b' },
        ];
      } else if (unit.id === '3.4') {
        const slow = p.leadSlow ?? 60;
        const gap = p.sideGap ?? 10;
        const state = slow < 30 ? 'CRUISE' : gap < 6 ? 'ABORT GUARD' : gap >= 14 ? 'LANE CHANGE' : 'PREPARE';
        const nodes = ['CRUISE', 'PREPARE', 'LANE CHANGE', 'HOLD', 'ABORT GUARD'];
        nodes.forEach((n, idx) => {
          const bx = 32 + idx * ((w - 64) / 5);
          const bw = (w - 92) / 5;
          const active = n === state;
          ctx.fillStyle = active ? (n === 'ABORT GUARD' ? 'rgba(244,63,94,0.22)' : 'rgba(56,189,248,0.22)') : '#0c131f';
          ctx.strokeStyle = active ? (n === 'ABORT GUARD' ? '#f43f5e' : '#38bdf8') : 'rgba(148,163,184,0.28)';
          ctx.lineWidth = active ? 2.5 : 1;
          ctx.fillRect(bx, h * 0.36, bw, 62);
          ctx.strokeRect(bx, h * 0.36, bw, 62);
          ctx.fillStyle = active ? '#eef3fa' : '#9fb0c7';
          ctx.font = '700 9.5px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(n, bx + bw / 2, h * 0.36 + 34);
        });
        if (gap >= 14 && slow >= 50) goalsHit.push('change');
        if (gap <= 5) goalsHit.push('abort');
        items = [
          { k: 'FSM State', v: state, c: state === 'ABORT GUARD' ? '#f43f5e' : '#38bdf8' },
          { k: 'Side Gap', v: `${gap} m` },
          { k: 'Lead Slow', v: `${slow}%` },
          { k: 'Nodes', v: '5 States' },
        ];
      } else if (unit.id === '3.5') {
        const algo = Math.round(p.algo ?? 2);
        const wH = p.weightH ?? 1.0;
        const cols = 16;
        const rows = 8;
        const start = [1, 4];
        const goal = [14, 4];
        const key = (c: number, r: number) => `${c},${r}`;
        const open: { c: number; r: number; g: number; f: number }[] = [{ c: start[0], r: start[1], g: 0, f: 0 }];
        const visited = new Set<string>();
        const parent = new Map<string, string>();
        let found = false;
        while (open.length > 0 && visited.size < 160) {
          open.sort((a, b) => a.f - b.f);
          const cur = open.shift()!;
          const ck = key(cur.c, cur.r);
          if (visited.has(ck)) continue;
          visited.add(ck);
          if (cur.c === goal[0] && cur.r === goal[1]) {
            found = true;
            break;
          }
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nc = cur.c + dc;
            const nr = cur.r + dr;
            if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
            const nk = key(nc, nr);
            if (visited.has(nk) || wallsRef.current.has(nk)) continue;
            const g = cur.g + 1;
            const hVal = algo === 2 ? (Math.abs(goal[0] - nc) + Math.abs(goal[1] - nr)) * wH : 0;
            open.push({ c: nc, r: nr, g, f: algo === 0 ? visited.size : g + hVal });
            if (!parent.has(nk)) parent.set(nk, ck);
          }
        }
        const path = new Set<string>();
        if (found) {
          let k = key(goal[0], goal[1]);
          while (k && k !== key(start[0], start[1])) {
            path.add(k);
            k = parent.get(k) ?? '';
          }
        }
        const cw = (w - 40) / cols;
        const ch = (h - 44) / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const k = key(c, r);
            ctx.fillStyle = wallsRef.current.has(k)
              ? '#475569'
              : c === start[0] && r === start[1]
                ? '#34d399'
                : c === goal[0] && r === goal[1]
                  ? '#f59e0b'
                  : path.has(k)
                    ? '#38bdf8'
                    : visited.has(k)
                      ? 'rgba(56,189,248,0.22)'
                      : 'rgba(148,163,184,0.06)';
            ctx.fillRect(20 + c * cw + 1, 24 + r * ch + 1, cw - 2, ch - 2);
          }
        }
        ctx.fillStyle = '#9fb0c7';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText('CLICK CELLS TO TOGGLE WALLS  ·  BLUE = EXPANDED  ·  CYAN = PATH', 20, 16);
        if (wallsRef.current.size >= 8) goalsHit.push('paint');
        if (algo === 2) goalsHit.push('compare');
        items = [
          { k: 'Algorithm', v: algo === 0 ? 'BFS' : algo === 1 ? 'Dijkstra' : 'A* Min-Heap', c: '#38bdf8' },
          { k: 'Expanded', v: `${visited.size} cells`, c: visited.size < 45 ? '#34d399' : '#f59e0b' },
          { k: 'Path Len', v: found ? `${path.size} steps` : 'BLOCKED', c: found ? '#34d399' : '#f43f5e' },
          { k: 'Walls', v: `${wallsRef.current.size}` },
        ];
      } else if (unit.id === '3.6') {
        const amp = (p.curveAmp ?? 60) / 100;
        const bLane = Math.round(p.blockerLane ?? 1);
        const lanes = [-1, 0, 1];
        const midY = h * 0.5;
        lanes.forEach((ln, idx) => {
          ctx.strokeStyle = idx === bLane ? 'rgba(244,63,94,0.35)' : 'rgba(56,189,248,0.45)';
          ctx.lineWidth = idx === (bLane === 1 ? 0 : 1) ? 3 : 1.5;
          ctx.beginPath();
          for (let i = 0; i <= 50; i++) {
            const u = i / 50;
            const x = 36 + u * (w - 72);
            const y = midY + ln * 36 + Math.sin(u * Math.PI * 1.6) * (amp * 44);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });
        const bx = w * 0.56;
        const by = midY + (bLane - 1) * 36 + Math.sin(0.56 * Math.PI * 1.6) * (amp * 44);
        drawCarTop(bx, by, 0, 42, 19, '#f43f5e', 'BLOCK');
        drawCarTop(w * 0.16, midY + Math.sin(0.16 * Math.PI * 1.6) * (amp * 44), 0, 38, 18, '#38bdf8', '404');
        if (amp >= 0.8) goalsHit.push('curve');
        if (bLane === 1) goalsHit.push('lane');
        items = [
          { k: 'Curvature', v: `${Math.round(amp * 100)}%` },
          { k: 'Blocked Lane', v: `Lane ${bLane + 1}`, c: '#f43f5e' },
          { k: 'Picked Arc', v: bLane === 1 ? 'Lane 1 (s,d)' : 'Lane 2 (s,d)', c: '#38bdf8' },
          { k: 'Frame', v: 'Frenet (s, d)' },
        ];
      } else if (unit.id === '3.7') {
        const boxIn = (p.boxIn ?? 0) >= 0.5;
        const shield = (p.shieldOn ?? 1) >= 0.5;
        const cy = h * 0.5;
        drawCarTop(w * 0.25, cy, 0, 44, 20, '#38bdf8', '404');
        drawCarTop(w * 0.62, cy, 0, 50, 22, '#f43f5e', 'BRAKING LEAD');
        if (boxIn) {
          drawCarTop(w * 0.34, cy - 42, 0, 62, 24, '#64748b', 'BOX LEFT');
          drawCarTop(w * 0.34, cy + 42, 0, 62, 24, '#64748b', 'BOX RIGHT');
        }
        ctx.fillStyle = boxIn && shield ? '#34d399' : boxIn ? '#f43f5e' : '#38bdf8';
        ctx.font = '700 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          boxIn
            ? shield
              ? 'SHIELD ACTIVE: HARD BRAKE IN LANE (ZERO CRASH)'
              : 'WARNING: UNSHIELDED SWERVE COLLISION!'
            : 'CLASSICAL STACK: 0.4ms PERC · 0.5ms PLAN · 0.2ms CTRL · 0.1ms SHIELD',
          w * 0.5,
          h * 0.84
        );
        if (boxIn && shield) goalsHit.push('ambush');
        if (!shield) goalsHit.push('off');
        items = [
          { k: 'Total Budget', v: '1.2 ms', c: '#34d399' },
          { k: 'Box-In', v: boxIn ? 'ACTIVE' : 'CLEAR', c: boxIn ? '#f59e0b' : '#34d399' },
          { k: 'Safety Shield', v: shield ? 'ENGAGED' : 'OFF', c: shield ? '#34d399' : '#f43f5e' },
          { k: 'Outcome', v: boxIn && !shield ? 'CRASH' : 'SAFE', c: boxIn && !shield ? '#f43f5e' : '#34d399' },
        ];

      // ================== MODULE 4 ==================
      } else if (unit.id === '4.1') {
        const w1 = p.w1 ?? 1.0;
        const w2 = p.w2 ?? -1.0;
        const hid = (p.hiddenOn ?? 0) >= 0.5;
        const cx = w * 0.5;
        const cy = h * 0.52;
        const pts = [
          { x: -1, y: -1, safe: true },
          { x: 1, y: 1, safe: true },
          { x: -1, y: 1, safe: false },
          { x: 1, y: -1, safe: false },
        ];
        if (hid) {
          ctx.fillStyle = 'rgba(167,139,250,0.22)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, 130, 52, Math.PI * 0.25, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#a78bfa';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cx - 120, cy - (w1 / Math.max(0.2, Math.abs(w2))) * 60);
          ctx.lineTo(cx + 120, cy + (w1 / Math.max(0.2, Math.abs(w2))) * 60);
          ctx.stroke();
        }
        pts.forEach((pt) => {
          ctx.fillStyle = pt.safe ? '#34d399' : '#f43f5e';
          ctx.beginPath();
          ctx.arc(cx + pt.x * 72, cy + pt.y * 54, 12, 0, Math.PI * 2);
          ctx.fill();
        });
        if (Math.abs(w1 - 1) > 0.3) goalsHit.push('bias');
        if (hid) goalsHit.push('xor');
        items = [
          { k: 'Weights', v: `${w1.toFixed(1)}, ${w2.toFixed(1)}`, c: '#a78bfa' },
          { k: 'Hidden Layer', v: hid ? 'ON (Curves!)' : 'OFF (Line)', c: hid ? '#34d399' : '#f59e0b' },
          { k: 'XOR Trap', v: hid ? 'SOLVED' : 'STUCK', c: hid ? '#34d399' : '#f43f5e' },
          { k: 'Activation', v: 'tanh(z)' },
        ];
      } else if (unit.id === '4.2') {
        const lr = p.lr ?? 0.18;
        const mom = p.momentum ?? 0.85;
        const grad = 2 * marbleX;
        marbleV = mom * marbleV - lr * grad * 0.24;
        marbleX = Math.max(-2.1, Math.min(2.1, marbleX + marbleV));
        if (Math.abs(marbleX) < 0.04 && Math.abs(marbleV) < 0.02) marbleX = -1.7;
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const xv = -2.2 + (i / 80) * 4.4;
          const x = 40 + (i / 80) * (w - 80);
          const y = h - 42 - (xv * xv) * 42;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const mx = 40 + ((marbleX + 2.2) / 4.4) * (w - 80);
        const my = h - 42 - (marbleX * marbleX) * 42;
        ctx.fillStyle = lr >= 0.7 ? '#f43f5e' : '#34d399';
        ctx.beginPath();
        ctx.arc(mx, my, 9, 0, Math.PI * 2);
        ctx.fill();
        if (lr >= 0.72) goalsHit.push('bounce');
        if (lr <= 0.25 && mom >= 0.75) goalsHit.push('settle');
        items = [
          { k: 'Loss (x²)', v: `${(marbleX * marbleX).toFixed(3)}`, c: '#a78bfa' },
          { k: 'Learn Rate η', v: `${lr.toFixed(2)}`, c: lr >= 0.7 ? '#f43f5e' : '#34d399' },
          { k: 'Momentum β1', v: `${mom.toFixed(2)}` },
          { k: 'Optimizer', v: 'Adam' },
        ];
      } else if (unit.id === '4.3') {
        const ep = p.epochs ?? 55;
        const l2 = p.l2 ?? 3;
        const drawCurve = (col: string, fn: (u: number) => number) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let i = 0; i <= 50; i++) {
            const u = i / 50;
            const x = 40 + u * (w - 80);
            const y = h - 44 - fn(u) * (h - 90);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };
        drawCurve('#38bdf8', (u) => Math.exp(-u * 3.4) * 0.85 + 0.08);
        drawCurve('#f43f5e', (u) => Math.exp(-u * 3.0) * 0.8 + 0.14 + Math.max(0, (u - 0.35) * (1 - l2 * 0.095) * 0.95));
        const curX = 40 + (ep / 100) * (w - 80);
        ctx.strokeStyle = '#eef3fa';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(curX, 26);
        ctx.lineTo(curX, h - 44);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#38bdf8';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.fillText('TRAIN LOSS ↓', 44, 24);
        ctx.fillStyle = '#f43f5e';
        ctx.fillText('UNSEEN ROAD LOSS (U-CURVE)', 150, 24);
        if (ep >= 85 && l2 === 0) goalsHit.push('overfit');
        if (l2 >= 7) goalsHit.push('fix');
        items = [
          { k: 'Epoch', v: `${ep}` },
          { k: 'L2 + Mirror', v: `${l2}/10`, c: l2 >= 7 ? '#34d399' : '#f59e0b' },
          { k: 'Overfit Risk', v: l2 < 4 && ep > 60 ? 'HIGH' : 'LOW', c: l2 < 4 && ep > 60 ? '#f43f5e' : '#34d399' },
          { k: 'Data Mult', v: l2 >= 5 ? '2× Mirror' : '1×' },
        ];
      } else if (unit.id === '4.4') {
        const dagger = (p.daggerOn ?? 0) >= 0.5;
        const drift = (p.driftNoise ?? 50) / 100;
        const midY = h * 0.5;
        ctx.fillStyle = '#121c2d';
        ctx.fillRect(36, midY - 46, w - 72, 92);
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(36, midY);
        ctx.lineTo(w - 36, midY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = dagger ? '#34d399' : '#f43f5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const u = i / 60;
          const x = 44 + u * (w - 88);
          const y = dagger
            ? midY + Math.sin(u * 9) * drift * 18 * Math.exp(-u * 1.4)
            : midY - u * u * drift * 78;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        if (!dagger) goalsHit.push('drift');
        if (dagger) goalsHit.push('rescue');
        items = [
          { k: 'DAgger Mode', v: dagger ? 'RESCUE ON' : 'OFF (DRIFT)', c: dagger ? '#34d399' : '#f43f5e' },
          { k: 'Crosswind', v: `${Math.round(drift * 100)}%` },
          { k: 'Covariate Shift', v: dagger ? 'CURED' : 'COMPOUND', c: dagger ? '#34d399' : '#f43f5e' },
          { k: 'Engine', v: 'Float32 MLP' },
        ];
      } else if (unit.id === '4.5') {
        const hid = Math.round(p.hiddenTarget ?? 2);
        const gen = Math.round(p.genStep ?? 12);
        const inYs = [0.25, 0.42, 0.58, 0.75];
        const outYs = [0.38, 0.62];
        const hidYs = Array.from({ length: hid }, (_, i) => 0.22 + ((i + 0.5) / hid) * 0.56);
        // Wires
        ctx.strokeStyle = 'rgba(167,139,250,0.45)';
        ctx.lineWidth = 1.5;
        inYs.forEach((iy) => hidYs.forEach((hy) => {
          ctx.beginPath(); ctx.moveTo(w * 0.2, iy * h); ctx.lineTo(w * 0.5, hy * h); ctx.stroke();
        }));
        hidYs.forEach((hy) => outYs.forEach((oy) => {
          ctx.beginPath(); ctx.moveTo(w * 0.5, hy * h); ctx.lineTo(w * 0.8, oy * h); ctx.stroke();
        }));
        // Nodes
        const drawNodes = (nx: number, ys: number[], col: string) => ys.forEach((ny) => {
          ctx.fillStyle = '#070b12'; ctx.strokeStyle = col; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(w * nx, ny * h, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
        drawNodes(0.2, inYs, '#38bdf8');
        drawNodes(0.5, hidYs, '#a78bfa');
        drawNodes(0.8, outYs, '#34d399');
        if (hid >= 4) goalsHit.push('grow');
        if (gen >= 25) goalsHit.push('gen');
        items = [
          { k: 'Hidden Nodes', v: `${hid}`, c: '#a78bfa' },
          { k: 'Generation', v: `${gen}/40` },
          { k: 'Cycles (DFS)', v: '0 (DAG ✓)', c: '#34d399' },
          { k: 'Est Fitness', v: `${(180 + gen * 7 + hid * 12).toFixed(0)}` },
        ];
      } else if (unit.id === '4.6') {
        const sw = p.speedW ?? 0.8;
        const eps = p.clipEps ?? 0.2;
        const parked = sw < 0.08;
        ctx.fillStyle = '#121c2d';
        ctx.fillRect(36, h * 0.42, w - 72, 60);
        const carX = parked ? w * 0.22 : w * (0.2 + ((t * 0.28 * sw) % 0.65));
        drawCarTop(carX, h * 0.42 + 30, 0, 44, 20, parked ? '#f59e0b' : '#2dd4bf', parked ? 'TIMID PARKER!' : 'PPO CRUISE');
        ctx.fillStyle = parked ? '#f59e0b' : '#2dd4bf';
        ctx.font = '700 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(parked ? 'REWARD HACK: +1000 SAFE POINTS AT 0 KM/H!' : `CLIP TRUST ZONE: [${(1 - eps).toFixed(2)}, ${(1 + eps).toFixed(2)}]`, w * 0.5, h * 0.78);
        if (parked) goalsHit.push('hack');
        if (sw >= 0.9 && eps <= 0.25) goalsHit.push('balance');
        items = [
          { k: 'Speed Weight', v: `${sw.toFixed(1)}`, c: parked ? '#f59e0b' : '#2dd4bf' },
          { k: 'PPO Clip ε', v: `±${eps.toFixed(2)}` },
          { k: 'Behavior', v: parked ? 'HACK PARKED' : 'PROGRESS', c: parked ? '#f59e0b' : '#34d399' },
          { k: 'Safety', v: 'Hybrid' },
        ];
      } else if (unit.id === '4.7') {
        const chaos = p.chaos ?? 40;
        const sh = (p.shield ?? 1) >= 0.5;
        const racers = [
          { name: 'Math A*', col: '#38bdf8', spd: 0.24 },
          { name: 'NEAT DAG', col: '#a78bfa', spd: 0.22 },
          { name: 'AI Twin', col: '#f4f7fb', spd: 0.2 },
          { name: 'PPO RL', col: '#2dd4bf', spd: 0.23 },
        ];
        racers.forEach((r, i) => {
          const ly = 56 + i * 62;
          ctx.strokeStyle = 'rgba(148,163,184,0.14)';
          ctx.beginPath(); ctx.moveTo(28, ly); ctx.lineTo(w - 28, ly); ctx.stroke();
          const x = 60 + (((t * r.spd + i * 0.14) % 0.85) * (w - 120));
          drawCarTop(x, ly, 0, 38, 17, r.col, r.name);
        });
        if (chaos >= 70) goalsHit.push('stress');
        goalsHit.push('open');
        items = [
          { k: 'Paradigms', v: '4 Live Brains' },
          { k: 'Chaos Level', v: `${chaos}%`, c: chaos >= 70 ? '#f43f5e' : '#f59e0b' },
          { k: 'Shield', v: sh ? 'ON' : 'OFF', c: sh ? '#34d399' : '#f43f5e' },
          { k: 'Identity', v: '4-Color Cast' },
        ];

      // ================== MODULE 5 ==================
      } else if (unit.id === '5.1') {
        const isShort = (p.shortcutBot ?? 0) >= 0.5;
        const side = p.threatLane ?? 0;
        const labels = ['Far L', 'Near L', 'Center', 'Near R', 'Far R', 'Sky Color'];
        const vals = isShort
          ? [0.04, 0.05, 0.08, 0.05, 0.04, 0.74]
          : side < -0.2
            ? [0.22, 0.52, 0.14, 0.05, 0.04, 0.03]
            : side > 0.2
              ? [0.04, 0.05, 0.14, 0.52, 0.22, 0.03]
              : [0.08, 0.15, 0.54, 0.15, 0.06, 0.02];
        labels.forEach((lbl, idx) => {
          const y = 44 + idx * 42;
          ctx.fillStyle = '#9fb0c7';
          ctx.font = '600 10.5px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(lbl, 28, y + 14);
          ctx.fillStyle = '#121c2d';
          ctx.fillRect(118, y, w - 190, 20);
          ctx.fillStyle = idx === 5 && isShort ? '#f43f5e' : '#f59e0b';
          ctx.fillRect(118, y, (w - 190) * vals[idx], 20);
          ctx.fillStyle = '#eef3fa';
          ctx.textAlign = 'right';
          ctx.fillText(`${Math.round(vals[idx] * 100)}%`, w - 28, y + 14);
        });
        if (isShort) goalsHit.push('expose');
        if (!isShort && Math.abs(side) >= 0.5) goalsHit.push('shift');
        items = [
          { k: 'Bot Type', v: isShort ? 'SHORTCUT BOT!' : 'HONEST MODEL', c: isShort ? '#f43f5e' : '#34d399' },
          { k: 'Top Feature', v: isShort ? 'Sky Color (74%)' : 'Obstacle Ray', c: isShort ? '#f43f5e' : '#f59e0b' },
          { k: 'Method', v: 'Perturbation' },
          { k: 'Trust', v: isShort ? 'FAIL' : 'PASS', c: isShort ? '#f43f5e' : '#34d399' },
        ];
      } else if (unit.id === '5.2') {
        const scrub = p.scrubMs ?? -200;
        const perc = p.percMs ?? 45;
        const totalMs = perc + 12 + 18 + 6;
        const blindM = (80 / 3.6) * (totalMs / 1000);
        const segs = [
          { lbl: 'Perception', ms: perc, col: '#f59e0b' },
          { lbl: 'Fusion', ms: 12, col: '#34d399' },
          { lbl: 'Planning', ms: 18, col: '#38bdf8' },
          { lbl: 'Control', ms: 6, col: '#a78bfa' },
        ];
        let ox = 36;
        segs.forEach((sg) => {
          const sw = (sg.ms / 160) * (w - 72);
          ctx.fillStyle = sg.col;
          ctx.fillRect(ox, h * 0.34, Math.max(8, sw), 34);
          ctx.fillStyle = '#05080d';
          ctx.font = '700 9.5px ui-monospace, monospace';
          ctx.textAlign = 'center';
          if (sw > 36) ctx.fillText(`${sg.ms}ms`, ox + sw / 2, h * 0.34 + 21);
          ox += sw + 2;
        });
        ctx.fillStyle = '#eef3fa';
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`Ring-Buffer Replay Cursor: ${scrub} ms  |  Total Latency: ${totalMs} ms (${blindM.toFixed(2)} m blind)`, 36, h * 0.66);
        if (scrub <= -400) goalsHit.push('rewind');
        if (perc >= 90) goalsHit.push('lag');
        items = [
          { k: 'Cursor', v: `${scrub} ms`, c: '#f59e0b' },
          { k: 'Total Lag', v: `${totalMs} ms`, c: totalMs > 90 ? '#f43f5e' : '#34d399' },
          { k: 'Blind Travel', v: `${blindM.toFixed(2)} m` },
          { k: 'Buffer Cap', v: '1,800 frames' },
        ];
      } else if (unit.id === '5.3') {
        const cov = p.testDepth ?? 40;
        const grd = p.guardLevel ?? 50;
        const uu = Math.max(4, Math.round(45 - cov * 0.38));
        const ks = Math.min(82, Math.round(28 + grd * 0.5));
        const boxes = [
          { title: 'KNOWN SAFE', pct: ks, col: '#34d399' },
          { title: 'KNOWN UNSAFE', pct: Math.max(6, Math.round(18 - grd * 0.1)), col: '#f59e0b' },
          { title: 'UNKNOWN SAFE', pct: Math.max(8, 100 - ks - uu), col: '#38bdf8' },
          { title: 'UNKNOWN UNSAFE (SOTIF)', pct: uu, col: '#f43f5e' },
        ];
        boxes.forEach((bx, idx) => {
          const x = 28 + (idx % 2) * ((w - 64) / 2 + 8);
          const y = 32 + Math.floor(idx / 2) * ((h - 68) / 2 + 8);
          const bw = (w - 64) / 2;
          const bh = (h - 68) / 2;
          ctx.fillStyle = `${bx.col}18`;
          ctx.strokeStyle = bx.col;
          ctx.lineWidth = 2;
          ctx.fillRect(x, y, bw, bh);
          ctx.strokeRect(x, y, bw, bh);
          ctx.fillStyle = bx.col;
          ctx.font = '700 10.5px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(bx.title, x + 12, y + 24);
          ctx.font = '700 28px ui-monospace, monospace';
          ctx.fillText(`${bx.pct}%`, x + 12, y + bh - 18);
        });
        if (cov >= 80) goalsHit.push('shrink');
        if (grd >= 80) goalsHit.push('guard');
        items = [
          { k: 'Known Safe', v: `${ks}%`, c: '#34d399' },
          { k: 'Unknown Unsafe', v: `${uu}%`, c: uu < 18 ? '#34d399' : '#f43f5e' },
          { k: 'Standard', v: 'ISO 21448' },
          { k: 'Coverage', v: `${cov}%` },
        ];
      } else if (unit.id === '5.4') {
        const rain = p.rain ?? 35;
        const vis = p.fogVis ?? 75;
        const outside = rain >= 80 || vis <= 20;
        const cx = w * 0.5;
        const cy = h * 0.52;
        const r = Math.min(w, h) * 0.34;
        ctx.strokeStyle = outside ? '#f43f5e' : '#34d399';
        ctx.fillStyle = outside ? 'rgba(244,63,94,0.12)' : 'rgba(52,211,153,0.10)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const ptX = cx + ((rain / 100) * r * 1.15 - r * 0.2);
        const ptY = cy + (((120 - vis) / 110) * r * 1.1 - r * 0.2);
        ctx.fillStyle = outside ? '#f43f5e' : '#eef3fa';
        ctx.beginPath();
        ctx.arc(ptX, ptY, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = outside ? '#f43f5e' : '#34d399';
        ctx.font = '700 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(outside ? 'ODD EXIT → SHOULDER MRM ACTIVE' : 'INSIDE CERTIFIED SAE LEVEL 4 ODD', cx, h - 18);
        if (outside) goalsHit.push('exit');
        else goalsHit.push('safe');
        items = [
          { k: 'ODD Status', v: outside ? 'MRM EXIT' : 'CERTIFIED', c: outside ? '#f43f5e' : '#34d399' },
          { k: 'Monsoon', v: `${rain}%` },
          { k: 'Visibility', v: `${vis} m` },
          { k: 'SAE Level', v: outside ? 'MRM Stop' : 'Level 4' },
        ];
      } else if (unit.id === '5.5') {
        const margin = (p.safetyBias ?? 65) / 100;
        // Illustrative CDF shape guide
        ctx.strokeStyle = 'rgba(244,63,94,0.6)';
        ctx.setLineDash([4, 4]);
        const critX = 48 + (1.0 / 5.0) * (w - 84);
        ctx.beginPath(); ctx.moveTo(critX, 24); ctx.lineTo(critX, h - 42); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const tSec = (i / 50) * 5;
          const cdf = 1 - Math.exp(-Math.pow(tSec / (1.0 + margin * 2.1), 2.2));
          const x = 48 + (tSec / 5) * (w - 84);
          const y = h - 42 - cdf * (h - 76);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = '#9fb0c7';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.fillText('1.0s CRIT', critX + 6, 36);
        if (margin >= 0.8) goalsHit.push('cdf');
        goalsHit.push('exam');
        items = [
          { k: 'Demo Shape', v: 'CDF Guide' },
          { k: 'Safety Margin', v: `${Math.round(margin * 100)}%`, c: '#38bdf8' },
          { k: 'Live Data', v: 'Run /exam', c: '#f59e0b' },
          { k: 'Seeds', v: '100 Unseen' },
        ];
      } else if (unit.id === '5.6') {
        const host = p.caution ?? 75;
        const creep = p.creep ?? 35;
        const frozen = host >= 85 && creep <= 15;
        const cx = frozen ? w * 0.25 : w * (0.2 + ((t * (0.06 + creep * 0.0022)) % 0.65));
        drawCarTop(cx, h * 0.5, 0, 44, 20, frozen ? '#f43f5e' : '#34d399', frozen ? 'FROZEN!' : 'FLOWING');
        for (let i = 0; i < 4; i++) {
          const ax = w * 0.58 + (i % 2) * 55;
          const ay = h * 0.34 + Math.sin(t * 2 + i) * 32 + Math.floor(i / 2) * 54;
          drawCarTop(ax, ay, Math.PI * 0.5, 24, 14, '#f59e0b', 'AUTO');
        }
        if (frozen) goalsHit.push('freeze');
        if (creep >= 60) goalsHit.push('cure');
        items = [
          { k: 'Hostility', v: `${host}%`, c: host >= 85 ? '#f43f5e' : '#f59e0b' },
          { k: 'Coop Creep', v: `${creep}%`, c: creep >= 60 ? '#34d399' : '#9fb0c7' },
          { k: 'Robot State', v: frozen ? 'FROZEN' : 'PROGRESSING', c: frozen ? '#f43f5e' : '#34d399' },
          { k: 'Corridors', v: '5 Indian Cities' },
        ];
      } else {
        // 5.7 Chief Autonomy Stack Sweep
        const sw = p.stackCheck ?? 100;
        const layers = [
          { k: 'M1 · Vehicle Dynamics & Control', c: '#38bdf8' },
          { k: 'M2 · Optical Fusion & Kalman', c: '#34d399' },
          { k: 'M3 · Quadtree, IDM & Frenet A*', c: '#38bdf8' },
          { k: 'M4 · MLP Clone, NEAT & PPO', c: '#a78bfa' },
          { k: 'M5 · XAI, SOTIF & ODD MRM', c: '#f59e0b' },
        ];
        layers.forEach((l, idx) => {
          const y = 34 + idx * 52;
          const ok = sw >= (idx + 1) * 20;
          ctx.fillStyle = ok ? `${l.c}1c` : '#0c131f';
          ctx.strokeStyle = ok ? l.c : 'rgba(148,163,184,0.22)';
          ctx.lineWidth = 1.8;
          ctx.fillRect(36, y, w - 72, 38);
          ctx.strokeRect(36, y, w - 72, 38);
          ctx.fillStyle = ok ? '#eef3fa' : '#64748b';
          ctx.font = '600 11.5px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(l.k, 52, y + 23);
          ctx.textAlign = 'right';
          ctx.fillStyle = ok ? '#34d399' : '#64748b';
          ctx.fillText(ok ? 'VERIFIED ✓' : 'PENDING', w - 52, y + 23);
        });
        if (sw >= 100) goalsHit.push('sweep');
        items = [
          { k: 'Diagnostic', v: `${sw}%`, c: sw >= 100 ? '#34d399' : '#f59e0b' },
          { k: 'Stack Layers', v: `${Math.floor(sw / 20)}/5 OK` },
          { k: 'Licence', v: 'READY PNG', c: '#38bdf8' },
          { k: 'Storage', v: 'IndexedDB' },
        ];
      }

      if (now - lastReport > 140) {
        lastReport = now;
        onTelRef.current({ items, goalsHit });
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [unit.id]);

  // Pointer interaction handler (Kalman Curtain, Occupancy Grid, A* Walls, Quadtree Click)
  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>, isDown: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ry = (e.clientY - rect.top) / Math.max(1, rect.height);

    if (unit.id === '2.4') {
      if (isDown) {
        draggingSplitRef.current = true;
        canvas.setPointerCapture(e.pointerId);
      }
      if (draggingSplitRef.current) {
        onParamChange('splitPct', Math.max(5, Math.min(95, Math.round(rx * 100))));
      }
    } else if (isDown && unit.id === '2.3') {
      const col = Math.floor(((e.clientX - rect.left - 24) / Math.max(1, rect.width - 48)) * gridRef.current.cols);
      const row = Math.floor(((e.clientY - rect.top - 24) / Math.max(1, rect.height - 48)) * gridRef.current.rows);
      if (col >= 0 && row >= 0 && col < gridRef.current.cols && row < gridRef.current.rows) {
        gridRef.current.updateCell(col, row, true, paramsRef.current.hitStrength ?? 0.9);
        cellTouchedCountRef.current++;
      }
    } else if (isDown && unit.id === '3.5') {
      const col = Math.floor(((e.clientX - rect.left - 20) / Math.max(1, rect.width - 40)) * 16);
      const row = Math.floor(((e.clientY - rect.top - 24) / Math.max(1, rect.height - 44)) * 8);
      if (col >= 0 && row >= 0 && col < 16 && row < 8 && !(col === 1 && row === 4) && !(col === 14 && row === 4)) {
        const k = `${col},${row}`;
        if (wallsRef.current.has(k)) wallsRef.current.delete(k);
        else wallsRef.current.add(k);
      }
    } else if (isDown && unit.id === '3.1') {
      for (let i = 0; i < 6; i++) {
        extraCarsRef.current.push({
          x: Math.max(0.06, Math.min(0.94, rx + (i - 2.5) * 0.015)),
          y: Math.max(0.08, Math.min(0.92, ry + ((i % 3) - 1) * 0.025)),
        });
      }
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block canvas-touch-lock cursor-crosshair"
      onPointerDown={(e) => handlePointer(e, true)}
      onPointerMove={(e) => handlePointer(e, false)}
      onPointerUp={(e) => {
        draggingSplitRef.current = false;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerCancel={() => {
        draggingSplitRef.current = false;
      }}
    />
  );
}
