
import {
  computeFusedStd,
  computeKalmanGain,
  computeOcclusionSafeSpeed,
  computeParticleSpreadPct,
  gaussianBellShape,
} from '../../core/perceptionMath.ts';
import { drawClampedText, getBenchLayout, type BenchFrameArgs, type BenchTelemetry } from './drawHelpers.ts';

export function renderModule2Bench(args: BenchFrameArgs): BenchTelemetry {
  const { unitId, ctx, w, h, t, p, state, onParamChange, drawCarTop } = args;
  const layout = getBenchLayout(w, h);
  let items: { k: string; v: string; c?: string }[] = [];
  const goalsHit: string[] = [];
  void onParamChange;
  void state;
  void t;
  void drawCarTop;
      if (unitId === '2.1') {
        const mode = Math.round(p.sensorType ?? 0);
        const busX = w * 0.5 + (p.busX ?? 2) * 8;
        const busY = h * 0.52;
        const scX = busX + 58;
        const scY = busY + (p.scooterOffset ?? -5) * 6;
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
        const blindDistM = Math.max(4, Math.abs(scX - busX) * 0.25);
        const safeCap = computeOcclusionSafeSpeed(isHidden ? blindDistM : 48, 0.85, 0.25);
        items = [
          { k: 'Sensor', v: mode === 0 ? 'LiDAR' : mode === 1 ? 'Doppler Radar' : 'Camera', c: '#34d399' },
          { k: 'Scooter', v: isHidden ? 'OCCLUDED' : 'DETECTED', c: isHidden ? '#f43f5e' : '#34d399' },
          { k: 'Safe Cap', v: `${safeCap.speedKmh.toFixed(0)} km/h`, c: isHidden ? '#f59e0b' : '#34d399' },
          { k: 'Blind Gap (est.)', v: `${blindDistM.toFixed(1)} m` },
        ];
      } else if (unitId === '2.2') {
        const std = p.noiseStd ?? 0.8;
        const drop = (p.dropoutPct ?? 10) / 100;
        const lagMs = p.latencyMs ?? 75;
        // Sample into histogram
        if (state.rng.next() > drop) {
          const sample = state.rng.gaussian(0, std);
          const idx = Math.floor(((sample + 6) / 12) * state.histBins.length);
          if (idx >= 0 && idx < state.histBins.length) state.histBins[idx] = Math.min(80, state.histBins[idx] + 0.9);
        }
        for (let i = 0; i < state.histBins.length; i++) state.histBins[i] *= 0.992;

        // Draw live bell-curve histogram
        const padX = layout.pad + 10;
        const chartW = Math.max(120, w - padX * 2);
        const bw = chartW / state.histBins.length;
        for (let i = 0; i < state.histBins.length; i++) {
          const bh = state.histBins[i] * (layout.isTiny ? 1.6 : 2.1);
          ctx.fillStyle = 'rgba(52,211,153,0.45)';
          ctx.fillRect(padX + i * bw + 1, h - 46 - bh, Math.max(1, bw - 2), bh);
        }
        // Theoretical Gaussian overlay
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const xv = -6 + (i / 80) * 12;
          const pdf = gaussianBellShape(xv, 0, std);
          const x = padX + (i / 80) * chartW;
          const y = h - 46 - pdf * (layout.isTiny ? 105 : 140);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const lagGap = (100 / 3.6) * (lagMs / 1000);
        ctx.fillStyle = '#f59e0b';
        ctx.font = `600 ${Math.round(11 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'left';
        drawClampedText(ctx, `Ghost lag gap @ 100 km/h: ${lagGap.toFixed(1)} m blind`, padX, 24, chartW);

        if (std >= 2.0) goalsHit.push('widen');
        if (lagMs >= 175) goalsHit.push('lag');
        items = [
          { k: 'Spread σ', v: `${std.toFixed(1)} m`, c: std >= 2 ? '#f59e0b' : '#34d399' },
          { k: 'Dropouts', v: `${p.dropoutPct ?? 10}%` },
          { k: 'Blind Lag', v: `${lagGap.toFixed(1)} m`, c: lagGap > 4 ? '#f43f5e' : '#38bdf8' },
          { k: '68% Band', v: `±${std.toFixed(1)} m` },
        ];
      } else if (unitId === '2.3') {
        if ((p.clearGrid ?? 0) > 0.5) {
          state.grid.clear();
          onParamChange('clearGrid', 0);
        }
        const g = state.grid;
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
        ctx.font = `600 ${Math.round(10 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'left';
        drawClampedText(ctx, layout.isCompact ? 'TAP CELLS TO ADD DEBRIS (LOG-ODDS)' : 'CLICK / TAP ANY CELL TO ADD UNKNOWN DEBRIS (BAYESIAN LOG-ODDS)', 24, 16, w - 40);

        if (state.cellTouchedCount >= 3) goalsHit.push('paint');
        if ((p.hitStrength ?? 0.9) >= 1.3) goalsHit.push('conf');
        items = [
          { k: 'Grid Size', v: `${g.cols}×${g.rows}` },
          { k: 'Hit Step Δl', v: `+${(p.hitStrength ?? 0.9).toFixed(1)}` },
          { k: 'Cells Painted', v: `${state.cellTouchedCount}`, c: '#34d399' },
          { k: 'Law', v: 'Log-Odds' },
        ];
      } else if (unitId === '2.4') {
        const splitPct = p.splitPct ?? 50;
        const measStd = p.measNoise ?? 0.5;
        const splitX = (splitPct / 100) * w;
        const trueX = (0.15 + ((t * 0.14) % 0.7)) * w;
        const noisyX = trueX + state.rng.gaussian(0, measStd * 18);
        state.kalman.predict(1 / 60, 1.2);
        state.kalman.update(noisyX / 18, measStd);
        const estX = Math.max(40, Math.min(w - 40, state.kalman.x * 18));

        // Left side: Raw Storm Chaos
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, splitX, h);
        ctx.clip();
        ctx.fillStyle = 'rgba(244,63,94,0.06)';
        ctx.fillRect(0, 0, splitX, h);
        for (let i = 0; i < 6; i++) {
          ctx.strokeStyle = 'rgba(244,63,94,0.5)';
          ctx.strokeRect(noisyX - 24 + state.rng.gaussian(0, measStd * 12), h * 0.45 - 12 + state.rng.gaussian(0, 8), 48, 24);
        }
        ctx.fillStyle = '#f43f5e';
        ctx.font = `700 ${Math.round(10 * layout.fontScale)}px ui-monospace, monospace`;
        drawClampedText(ctx, layout.isTiny ? 'RAW NOISY' : 'RAW NOISY RADAR / LIDAR', 12, 22, Math.max(40, splitX - 20));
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
        ctx.font = `700 ${Math.round(10 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'right';
        drawClampedText(ctx, layout.isCompact ? 'KALMAN (DRAG ↔)' : '2D KALMAN FILTER (DRAG CURTAIN ↔)', w - 12, 22, Math.max(40, w - splitX - 20));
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
        const gainK = computeKalmanGain(state.kalman.p00, measStd);
        if (splitPct <= 25 || splitPct >= 75) goalsHit.push('wipe');
        if (measStd > 0.8 && kfErr < rawErr) goalsHit.push('mse');
        items = [
          { k: 'Split Curtain', v: `${splitPct}%` },
          { k: 'Raw Error', v: `${rawErr.toFixed(2)} m`, c: '#f43f5e' },
          { k: 'KF Error', v: `${kfErr.toFixed(2)} m`, c: '#34d399' },
          { k: 'Gain K', v: gainK.toFixed(2) },
        ];
      } else if (unitId === '2.5') {
        const sCam = p.camSigma ?? 1.2;
        const sRad = p.radarSigma ?? 1.1;
        const { fusedStd: sFus, reductionPct } = computeFusedStd(sCam, sRad);
        const cx = w * 0.5;
        const cy = h * 0.52;
        const drawEll = (r: number, col: string, lbl: string, ox: number, labelDy: number) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy, r * 30, r * 20, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = '600 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(lbl, cx + ox, cy + r * 20 + labelDy);
        };
        drawEll(sCam, '#f59e0b', `CAM σ=${sCam.toFixed(1)}m`, -46, 16);
        drawEll(sRad, '#38bdf8', `RADAR σ=${sRad.toFixed(1)}m`, 46, 16);
        drawEll(sFus, '#34d399', `FUSED σ=${sFus.toFixed(2)}m`, 0, 34);

        if (sCam >= 2.8) goalsHit.push('glare');
        if (sCam <= 1.0 && sRad <= 1.0) goalsHit.push('tight');
        items = [
          { k: 'Camera σ', v: `${sCam.toFixed(1)} m`, c: '#f59e0b' },
          { k: 'Radar σ', v: `${sRad.toFixed(1)} m`, c: '#38bdf8' },
          { k: 'Fused σ', v: `${sFus.toFixed(2)} m`, c: '#34d399' },
          { k: 'Reduction', v: `${reductionPct.toFixed(0)}%` },
        ];
      } else if (unitId === '2.6') {
        const slip = p.slipDrift ?? 1.0;
        const lock = (p.beaconPulse ?? 0) >= 0.5;
        state.truePosX += 0.0018;
        if (state.truePosX > 0.85) state.truePosX = 0.16;
        for (const pt of state.particles) {
          pt.x += 0.0018 + (lock ? (state.truePosX - pt.x) * 0.2 : state.rng.gaussian(0, slip * 0.004));
          pt.y += lock ? (0.52 - pt.y) * 0.2 : state.rng.gaussian(0, slip * 0.0025);
          if (pt.x > 0.92) pt.x = 0.16;
          ctx.fillStyle = lock ? '#34d399' : '#a78bfa';
          ctx.beginPath();
          ctx.arc(pt.x * w, pt.y * h, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        drawCarTop(state.truePosX * w, h * 0.52, 0, 42, 20, '#38bdf8', 'TRUE CAR');
        const spread = computeParticleSpreadPct(state.particles, state.truePosX, 0.52);
        if (slip >= 1.5) goalsHit.push('drift');
        if (lock) goalsHit.push('lock');
        items = [
          { k: 'Particles', v: `${state.particles.length} dots`, c: '#a78bfa' },
          { k: 'Slip Drift', v: `${slip.toFixed(2)} m/s` },
          { k: 'Beacon Fix', v: lock ? 'LOCKED' : 'DEAD RECKON', c: lock ? '#34d399' : '#f59e0b' },
          { k: 'Lock Score', v: `${spread.spreadQualityPct}%` },
        ];
      } else if (unitId === '2.7') {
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
  }
  return { items, goalsHit };
}
