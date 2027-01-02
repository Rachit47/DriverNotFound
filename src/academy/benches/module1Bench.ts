import { computeChaiJerk, computeClosingSpeed, computeStoppingDistance, computeTtc, turningRadius, ttcColor, stepPid } from '../../core/physics.ts';
import { drawClampedText, getBenchLayout, type BenchFrameArgs, type BenchTelemetry } from './drawHelpers.ts';

export function renderModule1Bench(args: BenchFrameArgs): BenchTelemetry {
  const { unitId, ctx, w, h, t, p, state, onParamChange, drawCarTop } = args;
  const layout = getBenchLayout(w, h);
  let items: { k: string; v: string; c?: string }[] = [];
  const goalsHit: string[] = [];
  void onParamChange;
  void state;
  void t;
  void drawCarTop;
      if (unitId === '1.1') {
        const egoV = p.egoSpeed ?? 80;
        const tgtV = p.targetSpeed ?? 60;
        const deg = p.headingDeg ?? 0;
        const ang = (deg * Math.PI) / 180;
        const rel = computeClosingSpeed(egoV, tgtV, deg);
        const stacked = layout.stackVertically;
        const halfW = stacked ? w : w * 0.5;
        const halfH = stacked ? h * 0.5 : h;

        // Divider
        ctx.strokeStyle = 'rgba(148,163,184,0.28)';
        ctx.beginPath();
        if (stacked) {
          ctx.moveTo(0, halfH);
          ctx.lineTo(w, halfH);
        } else {
          ctx.moveTo(halfW, 0);
          ctx.lineTo(halfW, h);
        }
        ctx.stroke();

        // Panel A: World Frame
        ctx.fillStyle = '#38bdf8';
        ctx.font = `600 ${Math.round(10 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'left';
        drawClampedText(ctx, stacked ? 'WORLD MAP VIEW (DRONE)' : 'WORLD MAP FRAME (DRONE)', layout.pad, 18, halfW - layout.pad * 2);
        const laneY = stacked ? halfH * 0.62 : halfH * 0.56;
        ctx.strokeStyle = 'rgba(148,163,184,0.18)';
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(layout.pad, laneY);
        ctx.lineTo(halfW - layout.pad, laneY);
        ctx.stroke();
        ctx.setLineDash([]);
        const spanW = Math.max(80, halfW - 96);
        const egoX = 48 + ((t * egoV * 0.9) % spanW);
        const tgtX = 48 + (((t * Math.abs(tgtV) * 0.9) * (tgtV >= 0 ? 1 : -1) + 9000) % spanW);
        drawCarTop(egoX, laneY + (stacked ? 20 : 28), 0, 36, 17, '#38bdf8', 'UNIT 404 (YOU)');
        drawCarTop(tgtX, laneY - (stacked ? 16 : 26), tgtV >= 0 ? ang : Math.PI + ang, 36, 17, tgtV < 0 ? '#f43f5e' : '#f59e0b', 'FRONT CAR');

        // Panel B: Ego Frame (explicitly reset textAlign so drawCarTop never leaks center alignment)
        const ox = stacked ? 0 : halfW;
        const oy = stacked ? halfH : 0;
        ctx.textAlign = 'left';
        ctx.font = `600 ${Math.round(10 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.fillStyle = '#34d399';
        drawClampedText(ctx, stacked ? 'YOUR CAR VIEW (LOCKED)' : 'YOUR BUMPER VIEW (LOCKED)', ox + layout.pad, oy + 20, halfW - layout.pad * 2);
        const cx = ox + halfW * 0.28;
        const cy = oy + halfH * 0.62;
        drawCarTop(cx, cy, 0, 40, 19, '#38bdf8', 'UNIT 404 (YOU)');
        const tx = ox + halfW * 0.72;
        const ty = cy - (stacked ? 30 : 38);
        drawCarTop(tx, ty, tgtV >= 0 ? ang : Math.PI + ang, 36, 18, rel > 40 ? '#f43f5e' : '#f59e0b', 'FRONT CAR');
        const arrowLen = Math.max(-68, Math.min(68, -rel * 0.5));
        ctx.strokeStyle = Math.abs(rel) < 5 ? '#34d399' : rel > 45 ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + arrowLen, ty);
        ctx.stroke();

        if (Math.abs(rel) <= 5) goalsHit.push('match');
        if (tgtV < 0) goalsHit.push('wrongway');
        items = [
          { k: 'Your Speed', v: `${egoV} km/h`, c: '#38bdf8' },
          { k: 'Front Car', v: `${tgtV} km/h`, c: tgtV < 0 ? '#f43f5e' : '#f59e0b' },
          { k: 'Closing Speed', v: `${rel.toFixed(1)} km/h`, c: Math.abs(rel) < 5 ? '#34d399' : rel > 45 ? '#f43f5e' : '#eef3fa' },
          { k: 'Camera View', v: 'Map ↔ Car' },
        ];
      } else if (unitId === '1.2') {
        const smooth = p.pedalRamp ?? 5;
        const brakeForcePct = p.brakeForce ?? 85;
        const { rampTimeSec: rampTime, peakJerk, spilled } = computeChaiJerk(brakeForcePct, smooth);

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
        ctx.font = `600 ${Math.round(10 * layout.fontScale)}px ui-monospace, monospace`;
        drawClampedText(ctx, 'JERK SPIKE da/dt (comfort cap = 3.5 m/s³)', 42, gy + 24, w - 58);

        if (smooth <= 2) goalsHit.push('spill');
        if (smooth >= 7 && peakJerk <= 3.5) goalsHit.push('smooth');
        items = [
          { k: 'Peak Jerk', v: `${peakJerk.toFixed(1)} m/s³`, c: spilled ? '#f43f5e' : '#34d399' },
          { k: 'Ramp Time', v: `${rampTime.toFixed(2)} s` },
          { k: 'Physics Step', v: `${p.stepHz ?? 60} Hz` },
          { k: 'Chai Status', v: spilled ? 'SPILLED' : 'STEADY', c: spilled ? '#f43f5e' : '#34d399' },
        ];
      } else if (unitId === '1.3') {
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

        drawCarTop(x0, baseLine, 0, 44, 21, '#38bdf8', 'YOU');
        const truckX = Math.min(w - 46, x0 + 22 + gapM * pxPerM);
        drawCarTop(truckX, baseLine, 0, 58, 25, '#f43f5e', 'FRONT CAR');

        // Laser TTC beam
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x0 + 22, baseLine);
        ctx.lineTo(truckX - 28, baseLine);
        ctx.stroke();

        ctx.fillStyle = '#eef3fa';
        ctx.font = `600 ${Math.round(10.5 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'left';
        if (layout.isCompact) {
          drawClampedText(ctx, `React: ${sd.reaction.toFixed(1)} m  |  Brake: ${sd.braking.toFixed(1)} m`, layout.pad, h * 0.76, w - layout.pad * 2);
          drawClampedText(ctx, `Total Stopping: ${sd.total.toFixed(1)} m`, layout.pad, h * 0.76 + 16, w - layout.pad * 2);
        } else {
          drawClampedText(ctx, `Reaction: ${sd.reaction.toFixed(1)} m  |  Braking (v²/2μg): ${sd.braking.toFixed(1)} m  |  Total: ${sd.total.toFixed(1)} m`, 32, h * 0.78, w - 52);
        }

        if ((p.speedKmh ?? 80) >= 100 && sd.total > 45) goalsHit.push('quad');
        if (ttc < 1.0) goalsHit.push('crit');
        items = [
          { k: 'Stopping Dist', v: `${sd.total.toFixed(1)} m`, c: sd.total > gapM ? '#f43f5e' : '#34d399' },
          { k: 'Braking Part', v: `${sd.braking.toFixed(1)} m`, c: '#38bdf8' },
          { k: 'Time to Hit', v: Number.isFinite(ttc) ? `${ttc.toFixed(2)} s` : '∞', c: col },
          { k: 'Threat Band', v: ttc < 1 ? 'CRITICAL' : ttc < 2.4 ? 'CAUTION' : 'SAFE', c: col },
        ];
      } else if (unitId === '1.4') {
        const L = p.wheelbase ?? 2.7;
        const delta = ((p.steerDeg ?? 6) * Math.PI) / 180;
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
          { k: 'Steer δ', v: `${(p.steerDeg ?? 6)}°`, c: '#f59e0b' },
          { k: 'Turn Radius R', v: Number.isFinite(R) ? `${Math.abs(R).toFixed(1)} m` : '∞', c: '#38bdf8' },
          { k: 'Curvature κ', v: Number.isFinite(R) ? `${(1 / Math.abs(R)).toFixed(3)} m⁻¹` : '0' },
        ];
      } else if (unitId === '1.5') {
        const vMs = (p.entrySpeed ?? 55) / 3.6;
        const mu = p.mu ?? 0.55;
        const aLat = (vMs * vMs) / 68;
        const aLong = ((p.brakePct ?? 15) / 100) * 7.8;
        const total = Math.hypot(aLat, aLong);
        const cap = mu * 9.81;
        const skid = total > cap;

        // Draw Friction Circle
        const stacked = layout.stackVertically;
        const cx = stacked ? w * 0.5 : w * 0.34;
        const cy = stacked ? h * 0.28 : h * 0.52;
        const maxR = stacked ? Math.min(w * 0.28, h * 0.21) : Math.min(w * 0.25, h * 0.36);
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
        ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
        ctx.fill();

        // Curved Sea Link mini-track (right on desktop, bottom when stacked)
        const trackCx = stacked ? w * 0.5 : w * 0.72 - 18;
        const trackCy = stacked ? h * 1.02 : h * 0.85;
        const trackR = stacked ? h * 0.34 : h * 0.55;
        ctx.strokeStyle = 'rgba(148,163,184,0.3)';
        ctx.lineWidth = stacked ? 22 : 28;
        ctx.beginPath();
        ctx.arc(trackCx, trackCy, trackR, -Math.PI * 0.8, -Math.PI * 0.2);
        ctx.stroke();
        const carAng = -Math.PI * 0.75 + ((t * 0.75) % 1) * (Math.PI * 0.5);
        const driftOut = skid ? 14 : 0;
        drawCarTop(
          trackCx + Math.cos(carAng) * (trackR + driftOut),
          trackCy + Math.sin(carAng) * (trackR + driftOut),
          carAng + Math.PI / 2,
          stacked ? 30 : 36,
          stacked ? 14 : 17,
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
      } else if (unitId === '1.6') {
        const kp = p.kp ?? 1.6;
        const ki = p.ki ?? 0.2;
        const kd = p.kd ?? 0.35;
        const target = 70;
        const hill = Math.sin(t * 0.9) * 12; // uphill/downhill drag
        const out = stepPid(state.pidState, target, state.pidSpeed, kp * 0.25, ki * 0.22, kd * 0.35, 1 / 60, -1, 1);
        state.pidSpeed = Math.max(25, Math.min(115, state.pidSpeed + (out.output * 32 - hill * 0.45) * (1 / 60)));
        state.pidTrace.push(state.pidSpeed);
        if (state.pidTrace.length > 180) state.pidTrace.shift();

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
        state.pidTrace.forEach((sv, idx) => {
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
          { k: 'Speed', v: `${state.pidSpeed.toFixed(1)} km/h`, c: '#38bdf8' },
          { k: 'Error e(t)', v: `${(target - state.pidSpeed).toFixed(1)}` },
          { k: 'Hill Load', v: `${hill.toFixed(0)} N`, c: '#f59e0b' },
          { k: 'Control u', v: `${(out.output * 100).toFixed(0)}%` },
        ];
      } else if (unitId === '1.7') {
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
        state.ppX += 0.0042;
        if (state.ppX > 0.94) {
          state.ppX = 0.06;
          state.ppY = 0.5;
          state.ppYaw = 0;
          state.ppTrail.length = 0;
        }
        const targetNx = Math.min(0.98, state.ppX + (ld / 140));
        const tx = 24 + targetNx * (w - 48);
        const ty = refY(targetNx);
        const cx = 24 + state.ppX * (w - 48);
        const cy = state.ppY * h;
        const errY = (refY(state.ppX) - cy) / h;
        if (isStanley) {
          state.ppYaw += (errY * sk * 0.45 - state.ppYaw * 0.22);
        } else {
          const alpha = Math.atan2(ty - cy, tx - cx) - state.ppYaw;
          state.ppYaw += Math.sin(alpha) * (16 / Math.max(5, ld)) * 0.22;
        }
        state.ppY += Math.sin(state.ppYaw) * 0.016;
        state.ppTrail.push({ x: cx, y: cy });
        if (state.ppTrail.length > 90) state.ppTrail.shift();

        ctx.strokeStyle = isStanley ? '#34d399' : '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        state.ppTrail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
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
        drawCarTop(cx, cy, state.ppYaw, 34, 16, '#38bdf8');
        if (!isStanley && (ld <= 7 || ld >= 22)) goalsHit.push('pp');
        if (isStanley) goalsHit.push('stan');
        items = [
          { k: 'Controller', v: isStanley ? 'Stanley' : 'Pure Pursuit', c: isStanley ? '#34d399' : '#38bdf8' },
          { k: 'Cross-Track', v: `${(Math.abs(errY) * 14).toFixed(2)} m` },
          { k: 'Lookahead', v: `${ld} m` },
          { k: 'Gain k', v: `${sk.toFixed(1)}` },
        ];
  }
  return { items, goalsHit };
}
