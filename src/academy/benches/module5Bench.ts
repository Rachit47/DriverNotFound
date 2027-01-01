import { drawClampedText, getBenchLayout, type BenchFrameArgs, type BenchTelemetry } from './drawHelpers.ts';
import { runLiveSaliencyAttribution } from './realLabEngines.ts';

export function renderModule5Bench(args: BenchFrameArgs): BenchTelemetry {
  const { unitId, ctx, w, h, t, p, state, onParamChange, drawCarTop } = args;
  const layout = getBenchLayout(w, h);
  let items: { k: string; v: string; c?: string }[] = [];
  const goalsHit: string[] = [];
  void onParamChange;
  void t;

  if (unitId === '5.1') {
    // True live perturbation saliency attribution on real honest vs shortcut policies
    const isShort = (p.shortcutBot ?? 0) >= 0.5;
    const side = p.threatLane ?? 0;
    const sal = runLiveSaliencyAttribution(side, isShort, 0.24);

    const lblW = layout.isTiny ? 62 : 84;
    const barX = layout.pad + lblW;
    const pctW = 38;
    const barW = Math.max(40, w - barX - pctW - layout.pad);
    const rowStep = Math.min(42, Math.max(30, (h - 72) / 6));
    sal.labels.forEach((lbl, idx) => {
      const y = 26 + idx * rowStep;
      const pctVal = sal.weights[idx] ?? 0;
      ctx.fillStyle = '#b6c2d4';
      ctx.font = `600 ${Math.round(10.5 * layout.fontScale)}px ui-monospace, monospace`;
      ctx.textAlign = 'left';
      drawClampedText(ctx, lbl, layout.pad, y + 14, lblW - 6);
      ctx.fillStyle = '#121822';
      ctx.fillRect(barX, y, barW, 18);
      ctx.fillStyle = idx === 5 && isShort ? '#f43f5e' : '#d98a4a';
      ctx.fillRect(barX, y, Math.max(2, barW * pctVal), 18);
      ctx.fillStyle = '#f2f4f8';
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round(pctVal * 100)}%`, w - layout.pad, y + 14);
    });

    ctx.fillStyle = '#8e9cb2';
    ctx.font = `600 ${Math.round(10 * layout.fontScale)}px ui-monospace, monospace`;
    ctx.textAlign = 'left';
    drawClampedText(
      ctx,
      `Output → Steer: ${(sal.steerCmd * 57.3).toFixed(1)}° · Pedal: ${sal.throttleCmd >= 0 ? '+' : ''}${Math.round(sal.throttleCmd * 100)}%`,
      layout.pad,
      h - 14,
      w - layout.pad * 2
    );

    if (isShort) goalsHit.push('expose');
    if (!isShort && Math.abs(side) >= 0.5) goalsHit.push('shift');
    items = [
      { k: 'Bot Type', v: isShort ? 'SHORTCUT BOT!' : 'HONEST MODEL', c: isShort ? '#f43f5e' : '#34d399' },
      { k: 'Top Feature', v: `${sal.topLabel} (${sal.topPct}%)`, c: isShort && sal.topLabel === 'Road Bend' ? '#f43f5e' : '#d98a4a' },
      { k: 'Method', v: 'Live Perturb' },
      { k: 'Trust', v: isShort ? 'FAIL' : 'PASS', c: isShort ? '#f43f5e' : '#34d399' },
    ];
  } else if (unitId === '5.2') {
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
      ctx.fillStyle = '#07090d';
      ctx.font = '700 9.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      if (sw > 36) ctx.fillText(`${sg.ms}ms`, ox + sw / 2, h * 0.34 + 21);
      ox += sw + 2;
    });
    ctx.fillStyle = '#f2f4f8';
    ctx.font = `600 ${Math.round(11 * layout.fontScale)}px ui-monospace, monospace`;
    ctx.textAlign = 'left';
    if (layout.isCompact) {
      drawClampedText(ctx, `Replay Cursor: ${scrub} ms`, layout.pad, h * 0.62, w - layout.pad * 2);
      drawClampedText(ctx, `Total Latency: ${totalMs} ms (${blindM.toFixed(2)} m blind)`, layout.pad, h * 0.62 + 18, w - layout.pad * 2);
    } else {
      drawClampedText(ctx, `Ring-Buffer Replay Cursor: ${scrub} ms  |  Total Latency: ${totalMs} ms (${blindM.toFixed(2)} m blind)`, 36, h * 0.66, w - 60);
    }
    if (scrub <= -400) goalsHit.push('rewind');
    if (perc >= 90) goalsHit.push('lag');
    items = [
      { k: 'Cursor', v: `${scrub} ms`, c: '#f59e0b' },
      { k: 'Example Lag', v: `${totalMs} ms (est.)`, c: totalMs > 90 ? '#f43f5e' : '#34d399' },
      { k: 'Est. Blind Move', v: `${blindM.toFixed(2)} m` },
      { k: 'Buffer Cap', v: '1,800 frames' },
    ];
  } else if (unitId === '5.3') {
    const cov = p.testDepth ?? 40;
    const grd = p.guardLevel ?? 50;
    const ku = Math.max(4, Math.round(18 - grd * 0.1));
    const uu = Math.max(4, Math.round(42 - cov * 0.36));
    const ks = Math.min(100 - ku - uu - 6, Math.round(26 + grd * 0.44));
    const us = 100 - ks - ku - uu; // Strictly sums to 100% at every slider value
    const boxes = [
      { title: 'KNOWN SAFE', pct: ks, col: '#34d399' },
      { title: 'KNOWN UNSAFE', pct: ku, col: '#f59e0b' },
      { title: 'UNKNOWN SAFE', pct: us, col: '#38bdf8' },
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
      { k: 'Known Safe (est.)', v: `${ks}%`, c: '#34d399' },
      { k: 'Unknown Unsafe (est.)', v: `${uu}%`, c: uu < 18 ? '#34d399' : '#f43f5e' },
      { k: 'Standard', v: 'ISO 21448' },
      { k: 'Type', v: 'Illustration' },
    ];
  } else if (unitId === '5.4') {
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
    ctx.fillStyle = outside ? '#f43f5e' : '#f2f4f8';
    ctx.beginPath();
    ctx.arc(ptX, ptY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = outside ? '#f43f5e' : '#34d399';
    ctx.font = `700 ${Math.round(11 * layout.fontScale)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    drawClampedText(ctx, outside ? 'OUTSIDE SAFE ZONE → PULLOVER ACTIVE' : 'INSIDE SAFE OPERATING ZONE', cx, h - 18, w - layout.pad * 2);
    const stateEx = state as typeof state & { visitedOddExit?: boolean };
    if (outside) {
      stateEx.visitedOddExit = true;
      goalsHit.push('exit');
    } else if (stateEx.visitedOddExit) {
      goalsHit.push('safe');
    }
    items = [
      { k: 'ODD Status', v: outside ? 'MRM EXIT' : 'CERTIFIED', c: outside ? '#f43f5e' : '#34d399' },
      { k: 'Monsoon', v: `${rain}%` },
      { k: 'Visibility', v: `${vis} m` },
      { k: 'SAE Level', v: outside ? 'MRM Stop' : 'Level 4' },
    ];
  } else if (unitId === '5.5') {
    const margin = (p.safetyBias ?? 65) / 100;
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
    ctx.fillStyle = '#b6c2d4';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText('1.0s CRIT', critX + 6, 36);
    if (margin >= 0.8) goalsHit.push('cdf');
    if (margin <= 0.3) goalsHit.push('exam');
    items = [
      { k: 'Demo Shape', v: 'CDF Guide' },
      { k: 'Safety Margin', v: `${Math.round(margin * 100)}%`, c: '#38bdf8' },
      { k: 'Live Data', v: 'Run /exam', c: '#f59e0b' },
      { k: 'Seeds', v: '100 Unseen' },
    ];
  } else if (unitId === '5.6') {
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
      { k: 'Coop Creep', v: `${creep}%`, c: creep >= 60 ? '#34d399' : '#b6c2d4' },
      { k: 'Robot State', v: frozen ? 'FROZEN' : 'PROGRESSING', c: frozen ? '#f43f5e' : '#34d399' },
      { k: 'Corridors', v: '5 Indian Cities' },
    ];
  } else if (unitId === '5.7') {
    // 5.7 Live Chief Autonomy Capstone Stage reading real IndexedDB/Zustand progress
    const sw = p.stackCheck ?? 0;
    const cap = state.capstone;
    const unitsDone = cap?.completedUnits.length ?? 0;
    const mCount = (m: number) =>
      cap ? cap.completedUnits.filter((id) => id.startsWith(`${m}.`)).length : 0;

    const subsystems = [
      { k: `M1–M3 · Core Stack (${mCount(1) + mCount(2) + mCount(3)}/21)`, ok: mCount(1) + mCount(2) + mCount(3) > 0, c: '#38bdf8' },
      { k: `M4 · Echo & Darwin (${cap?.hasClone ? 'Echo ✓' : 'Echo Locked'} · ${cap?.hasNeat ? 'Yours ✓' : 'Gen 11'})`, ok: Boolean(cap?.hasClone || cap?.hasNeat), c: '#a78bfa' },
      { k: `M5 · Safety & Forensics (${mCount(5)}/7)`, ok: mCount(5) > 0, c: '#d98a4a' },
      { k: `Proving Ground Stars (${cap?.missionStars ?? 0}/30 ★)`, ok: (cap?.missionStars ?? 0) > 0, c: '#34d399' },
    ];

    subsystems.forEach((s, idx) => {
      const y = 32 + idx * Math.min(58, (h - 46) / 4);
      const padX = layout.pad;
      const boxW = w - padX * 2;
      ctx.fillStyle = s.ok ? `${s.c}1c` : '#121822';
      ctx.strokeStyle = s.ok ? s.c : 'rgba(180,194,214,0.22)';
      ctx.lineWidth = 1.8;
      ctx.fillRect(padX, y, boxW, 42);
      ctx.strokeRect(padX, y, boxW, 42);
      ctx.fillStyle = '#f2f4f8';
      ctx.font = `600 ${Math.round(11 * layout.fontScale)}px ui-monospace, monospace`;
      ctx.textAlign = 'left';
      drawClampedText(ctx, s.k, padX + 12, y + 25, boxW - 92);
      ctx.textAlign = 'right';
      ctx.fillStyle = s.ok ? '#4ade80' : '#8e9cb2';
      ctx.fillText(s.ok ? 'ACTIVE ✓' : 'START LAB', w - padX - 10, y + 25);
    });

    if (sw >= 100) goalsHit.push('sweep');
    items = [
      { k: 'Units Complete', v: `${unitsDone}/35`, c: '#d98a4a' },
      { k: 'Mission Stars', v: `${cap?.missionStars ?? 0}/30`, c: '#f5b982' },
      { k: 'Echo · Cloning', v: cap?.hasClone ? 'Saved' : 'Locked', c: cap?.hasClone ? '#34d399' : '#f59e0b' },
      { k: 'Darwin · NEAT', v: cap?.hasNeat ? 'Saved' : 'Gen 11', c: cap?.hasNeat ? '#34d399' : '#a78bfa' },
    ];
  }

  return { items, goalsHit };
}
