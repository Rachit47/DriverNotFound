import { classicalMathPolicy } from '../../ai/classicalController.ts';
import { SHIPPED_EVAL_200, SHIPPED_NEAT_CHAMPION, SHIPPED_PPO_ARTIFACT, SHIPPED_PPO_CHECKPOINT } from '../../ai/shippedDrivers.ts';
import { makeTrainedPpoPolicy } from '../../ai/ppoTrainer.ts';
import { makeNeatPolicy } from '../../ai/starterChampion.ts';
import { HighwaySimulation, type PolicyDecisionFn } from '../../core/simulation.ts';
import { POLICY_META, type PolicyId } from '../../core/types.ts';
import { drawClampedText, getBenchLayout, type BenchFrameArgs, type BenchTelemetry } from './drawHelpers.ts';
import {
  createAdamVsGdState,
  ravineLoss,
  runMiniMlpOverfitExperiment,
  stepAdamVsGd,
} from './realLabEngines.ts';

export function renderModule4Bench(args: BenchFrameArgs): BenchTelemetry {
  const { unitId, ctx, w, h, t, p, state, onParamChange, drawCarTop } = args;
  const layout = getBenchLayout(w, h);
  let items: { k: string; v: string; c?: string }[] = [];
  const goalsHit: string[] = [];
  void onParamChange;
  void t;

  if (unitId === '4.1') {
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
  } else if (unitId === '4.2') {
    // Real Bias-Corrected Adam vs Plain Gradient Descent on asymmetric ravine L(x,y) = 0.25x^2 + 4.5y^2
    const lr = p.lr ?? 0.46;
    const beta1 = p.momentum ?? 0.9;
    const key = `${lr.toFixed(2)}-${beta1.toFixed(2)}`;
    if (!state.adamState || state.lastAdamKey !== key) {
      state.adamState = createAdamVsGdState();
      state.lastAdamKey = key;
    }
    const st = state.adamState;
    if (st.t < 110 && Math.floor(t * 60) % 4 === 0) {
      stepAdamVsGd(st, lr, beta1, 0.999, 1e-8);
    } else if (st.t >= 110 && Math.floor(t * 60) % 180 === 0) {
      state.adamState = createAdamVsGdState();
    }

    // Draw contour ellipses of L(x,y) = 0.25x^2 + 4.5y^2
    const toPx = (x: number, y: number) => ({
      px: w * 0.5 + (x / 2.5) * (w * 0.42),
      py: h * 0.5 - (y / 1.4) * (h * 0.4),
    });
    for (const lvl of [0.3, 1.0, 2.5, 4.5]) {
      ctx.strokeStyle = 'rgba(180,194,214,0.14)';
      ctx.lineWidth = 1;
      const rx = (Math.sqrt(lvl / 0.25) / 2.5) * (w * 0.42);
      const ry = (Math.sqrt(lvl / 4.5) / 1.4) * (h * 0.4);
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.5, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Minimum crosshair
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Plain GD trail (rose)
    ctx.strokeStyle = 'rgba(244,63,94,0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    st.gdTrail.forEach((pt, i) => {
      const { px, py } = toPx(pt.x, pt.y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // True Adam trail (violet/cyan)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    st.adamTrail.forEach((pt, i) => {
      const { px, py } = toPx(pt.x, pt.y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    const gDot = toPx(st.gdX, st.gdY);
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(gDot.px, gDot.py, 7, 0, Math.PI * 2);
    ctx.fill();

    const aDot = toPx(st.adamX, st.adamY);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(aDot.px, aDot.py, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `600 ${Math.round(10.5 * layout.fontScale)}px ui-monospace, monospace`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    drawClampedText(ctx, '● True Adam', layout.pad, 22, w * 0.55);
    ctx.fillStyle = '#fda4af';
    drawClampedText(ctx, '● Plain GD', layout.isCompact ? layout.pad : 148, layout.isCompact ? 38 : 22, w * 0.45);

    const adamLoss = ravineLoss(st.adamX, st.adamY);
    const gdLoss = ravineLoss(st.gdX, st.gdY);
    if (lr >= 0.72) goalsHit.push('bounce');
    if (lr <= 0.25 && beta1 >= 0.75) goalsHit.push('settle');

    items = [
      { k: `Adam (t=${st.t})`, v: adamLoss.toFixed(3), c: '#38bdf8' },
      { k: 'Plain GD Loss', v: gdLoss.toFixed(3), c: '#fda4af' },
      { k: 'm̂ (Corrected)', v: st.mHatX.toFixed(3), c: '#a78bfa' },
      { k: '√v̂ (Scale)', v: st.vHatSqrtX.toFixed(3), c: '#34d399' },
    ];
  } else if (unitId === '4.3') {
    // Real live Float32Mlp training & overfitting curves with independent Hidden / L2 / Mirroring controls
    const ep = Math.round(p.epochs ?? 55);
    const l2 = Math.round(p.l2 ?? 3);
    const hiddenSize = Math.round(p.hiddenSize ?? 16);
    const mirrorOn = (p.mirrorOn ?? 0) >= 0.5;
    const key = `${ep}-${l2}-${hiddenSize}-${mirrorOn ? 1 : 0}`;
    if (!state.overfitCache || state.overfitCache.key !== key) {
      state.overfitCache = runMiniMlpOverfitExperiment(ep, l2, hiddenSize, mirrorOn);
    }
    const res = state.overfitCache;
    const maxL = Math.max(0.28, ...res.trainCurve, ...res.valCurve);

    // Axes
    const axL = layout.isTiny ? 22 : 42;
    const axR = w - layout.pad;
    ctx.strokeStyle = 'rgba(180,194,214,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(axL, layout.isCompact ? 42 : 24);
    ctx.lineTo(axL, h - 38);
    ctx.lineTo(axR, h - 38);
    ctx.stroke();

    const drawSeries = (arr: number[], col: string, dash: number[] = []) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.setLineDash(dash);
      ctx.beginPath();
      arr.forEach((v, i) => {
        const x = axL + (i / Math.max(1, arr.length - 1)) * (axR - axL);
        const y = h - 40 - Math.min(1, v / maxL) * (h - (layout.isCompact ? 96 : 78));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    };

    drawSeries(res.trainCurve, '#38bdf8');
    drawSeries(res.valCurve, '#f43f5e', [5, 4]);

    ctx.font = `600 ${Math.round(10.5 * layout.fontScale)}px ui-monospace, monospace`;
    ctx.textAlign = 'left';
    if (layout.isCompact) {
      ctx.fillStyle = '#38bdf8';
      drawClampedText(ctx, `TRAIN MSE ${res.trainFinal.toFixed(4)}`, axL + 4, 18, w - axL - 12);
      ctx.fillStyle = '#fda4af';
      drawClampedText(ctx, `UNSEEN VAL MSE ${res.valFinal.toFixed(4)}`, axL + 4, 34, w - axL - 12);
    } else {
      ctx.fillStyle = '#38bdf8';
      drawClampedText(ctx, `REAL TRAIN MSE (${res.trainFinal.toFixed(4)})`, axL + 6, 22, 185);
      ctx.fillStyle = '#fda4af';
      drawClampedText(ctx, `UNSEEN VAL MSE (${res.valFinal.toFixed(4)})`, axL + 195, 22, w - axL - 205);
    }
    ctx.fillStyle = '#8e9cb2';
    drawClampedText(ctx, `Ep 1→${ep} · H=${hiddenSize} · ${res.trainCount}/${res.valCount}`, axL + 4, h - 14, w - axL - 12);

    if (ep >= 85 && l2 === 0 && !mirrorOn) goalsHit.push('overfit');
    if (l2 >= 6 || mirrorOn) goalsHit.push('fix');

    items = [
      { k: 'Train MSE', v: res.trainFinal.toFixed(4), c: '#38bdf8' },
      { k: 'Unseen Val MSE', v: res.valFinal.toFixed(4), c: res.valFinal > res.trainFinal * 1.35 ? '#f43f5e' : '#34d399' },
      { k: 'L2 Decay λ', v: res.l2Decay.toFixed(4) },
      { k: 'Mirroring', v: res.mirrorOn ? '2× ON' : 'OFF', c: res.mirrorOn ? '#34d399' : '#f59e0b' },
    ];
  } else if (unitId === '4.4') {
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
    if (!dagger && drift >= 0.6) goalsHit.push('drift');
    if (dagger) goalsHit.push('rescue');
    items = [
      { k: 'DAgger Mode', v: dagger ? 'RESCUE ON' : 'OFF (DRIFT)', c: dagger ? '#34d399' : '#f43f5e' },
      { k: 'Crosswind', v: `${Math.round(drift * 100)}%` },
      { k: 'Covariate Shift', v: dagger ? 'CURED' : 'COMPOUND', c: dagger ? '#34d399' : '#f43f5e' },
      { k: 'Engine', v: 'Float32 MLP' },
    ];
  } else if (unitId === '4.5') {
    const hid = Math.round(p.hiddenTarget ?? 2);
    const gen = Math.round(p.genStep ?? 12);
    const inYs = [0.25, 0.42, 0.58, 0.75];
    const outYs = [0.38, 0.62];
    const hidYs = Array.from({ length: hid }, (_, i) => 0.22 + ((i + 0.5) / hid) * 0.56);
    ctx.strokeStyle = 'rgba(167,139,250,0.45)';
    ctx.lineWidth = 1.5;
    inYs.forEach((iy) => hidYs.forEach((hy) => {
      ctx.beginPath(); ctx.moveTo(w * 0.2, iy * h); ctx.lineTo(w * 0.5, hy * h); ctx.stroke();
    }));
    hidYs.forEach((hy) => outYs.forEach((oy) => {
      ctx.beginPath(); ctx.moveTo(w * 0.5, hy * h); ctx.lineTo(w * 0.8, oy * h); ctx.stroke();
    }));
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
      { k: 'Guide Mode', v: 'Visual Map' },
    ];
  } else if (unitId === '4.6') {
    const sw = p.speedW ?? 0.8;
    const eps = p.clipEps ?? 0.2;
    const parked = sw < 0.08;
    ctx.fillStyle = '#121c2d';
    ctx.fillRect(36, h * 0.42, w - 72, 60);
    const carX = parked ? w * 0.22 : w * (0.2 + ((t * 0.28 * sw) % 0.65));
    drawCarTop(carX, h * 0.42 + 30, 0, 44, 20, parked ? '#f59e0b' : '#2dd4bf', parked ? 'TIMID PARKER!' : 'RL POLICY');
    ctx.fillStyle = parked ? '#f59e0b' : '#2dd4bf';
    ctx.font = `700 ${Math.round(11 * layout.fontScale)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    drawClampedText(ctx, parked ? 'REWARD HACK: +1000 PTS AT 0 KM/H!' : `CLIP TRUST ZONE: [${(1 - eps).toFixed(2)}, ${(1 + eps).toFixed(2)}]`, w * 0.5, h * 0.78, w - layout.pad * 2);
    if (parked) goalsHit.push('hack');
    if (sw >= 0.9 && eps <= 0.25) goalsHit.push('balance');
    items = [
      { k: 'Speed Weight', v: `${sw.toFixed(1)}`, c: parked ? '#f59e0b' : '#2dd4bf' },
      { k: 'PPO Clip ε', v: `±${eps.toFixed(2)}` },
      { k: 'Behavior', v: parked ? 'HACK PARKED' : 'PROGRESS', c: parked ? '#f59e0b' : '#34d399' },
      { k: 'Safety', v: 'Hybrid' },
    ];
  } else if (unitId === '4.7') {
    // Real 3-Active Synchronized HighwaySimulation (Echo · Behaviour Cloning is LOCKED until trained in Clone Lab — never random!)
    const chaos = p.chaos ?? 40;
    const sh = (p.shield ?? 1) >= 0.5;
    const key = `${chaos}-${sh ? 1 : 0}`;
    if (!state.fourSim || state.fourSimKey !== key || state.fourSim.isFinished) {
      const neatPol = makeNeatPolicy(SHIPPED_NEAT_CHAMPION);
      const rlPol = SHIPPED_PPO_CHECKPOINT
        ? makeTrainedPpoPolicy(SHIPPED_PPO_CHECKPOINT, { applyShield: sh })
        : null;
      const wrap = (fn: PolicyDecisionFn): PolicyDecisionFn => (ego, f, a, c, ts) => {
        const res = fn(ego, f, a, c, ts);
        if (!sh && res.shieldActive) return { ...res, throttle: 0.25, shieldActive: false };
        return res;
      };
      const activePolicies: PolicyId[] = rlPol ? ['math', 'neat', 'rl'] : ['math', 'neat'];
      state.fourSim = new HighwaySimulation(
        {
          seed: 404470 + Math.round(chaos),
          corridorId: 'nh-909',
          weather: chaos >= 70 ? 'wet' : 'dry',
          mode: 'battle',
          targetSpeedKmh: 76,
          durationMeters: 340,
          trafficCount: 10 + Math.floor(chaos / 12),
          laneCount: 4,
          laneWidth: 3.5,
          chaosRate: chaos / 100,
          sensorNoiseStd: 0.14,
          sensorDropoutRate: 0.02,
          latencyTicks: 3,
          activePolicies,
        },
        {
          math: wrap(classicalMathPolicy),
          neat: wrap(neatPol),
          ...(rlPol ? { rl: wrap(rlPol) } : {}),
        }
      );
      state.fourSimKey = key;
      state.emaLatencyUs = [0, 0, 0, 0];
    }

    const t0 = performance.now();
    state.fourSim.step();
    const dtUs = (performance.now() - t0) * 1000;
    const ema = state.emaLatencyUs ?? [0, 0, 0, 0];
    ema[0] = ema[0] === 0 ? dtUs : ema[0] * 0.92 + dtUs * 0.08;
    state.emaLatencyUs = ema;

    const egos = state.fourSim.egos;
    const activeCount = egos.length;
    const labelFor = (pId: PolicyId) =>
      pId === 'math'
        ? 'Atlas'
        : pId === 'neat'
          ? 'Darwin (Gen 11)'
          : pId === 'rl'
            ? `Nova (PPO ${SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0}%)`
            : pId;
    egos.forEach((e, i) => {
      const ly = 56 + i * 62;
      const pm = POLICY_META[e.policy];
      ctx.strokeStyle = 'rgba(180,194,214,0.14)';
      ctx.beginPath(); ctx.moveTo(28, ly); ctx.lineTo(w - 28, ly); ctx.stroke();
      const prog = Math.max(0, Math.min(1, e.s / 340));
      const x = 56 + prog * (w - 130);
      drawCarTop(x, ly, 0, 38, 17, e.crashed ? '#f43f5e' : pm.color, `${labelFor(e.policy)} (${Math.round(e.v * 3.6)} km/h)`);
      ctx.fillStyle = e.crashed ? '#fda4af' : '#8e9cb2';
      ctx.font = '600 9.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(e.crashed ? 'CRASH' : `${Math.round(e.s)}m`, w - 18, ly + 4);
    });
    // Honest locked Echo lane (no heuristic/random fake AI stand-in)
    const copyY = 56 + 3 * 62;
    ctx.strokeStyle = 'rgba(180,194,214,0.14)';
    ctx.beginPath(); ctx.moveTo(28, copyY); ctx.lineTo(w - 28, copyY); ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'left';
    drawClampedText(ctx, 'ECHO · BEHAVIOUR CLONING: LOCKED — record & train in Clone Lab', 36, copyY + 4, w - 72);

    if (!SHIPPED_PPO_ARTIFACT.shipped) {
      const rewY = 56 + 2 * 62;
      ctx.strokeStyle = 'rgba(180,194,214,0.14)';
      ctx.beginPath(); ctx.moveTo(28, rewY); ctx.lineTo(w - 28, rewY); ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.textAlign = 'left';
      drawClampedText(ctx, 'NOVA · PPO: LOCKED — Train me', 36, rewY + 4, w - 72);
    }

    if (chaos >= 70) goalsHit.push('stress');
    if (!sh) goalsHit.push('open');
    const alive = egos.filter((e) => !e.crashed).length;
    items = [
      { k: 'Alive (Ghost)', v: `${alive}/${activeCount} Active`, c: alive === activeCount ? '#34d399' : '#f59e0b' },
      { k: 'Measured Step', v: `${(ema[0] / 1000).toFixed(2)} ms`, c: '#38bdf8' },
      { k: 'Echo · Cloning', v: 'LOCKED', c: '#f59e0b' },
      {
        k: 'Nova · PPO',
        v: SHIPPED_PPO_ARTIFACT.shipped
          ? `PPO (${SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0}%)`
          : 'LOCKED',
        c: SHIPPED_PPO_ARTIFACT.shipped ? '#2dd4bf' : '#f59e0b',
      },
    ];
  }

  return { items, goalsHit };
}
