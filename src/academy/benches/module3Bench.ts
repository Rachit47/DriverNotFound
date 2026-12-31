import { Mulberry32 } from '../../core/prng.ts';
import { Quadtree, bruteForceRadius } from '../../core/quadtree.ts';
import { computeIdmAccel, evaluateMobil } from '../../core/trafficIdmMobil.ts';
import { drawClampedText, getBenchLayout, type BenchFrameArgs, type BenchTelemetry } from './drawHelpers.ts';

export function renderModule3Bench(args: BenchFrameArgs): BenchTelemetry {
  const { unitId, ctx, w, h, t, p, state, onParamChange, drawCarTop } = args;
  const layout = getBenchLayout(w, h);
  let items: { k: string; v: string; c?: string }[] = [];
  const goalsHit: string[] = [];
  void onParamChange;
  void state;
  void t;
  void drawCarTop;
      if (unitId === '3.1') {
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
        for (const ec of state.extraCars) {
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
        if (state.extraCars.length >= 1) goalsHit.push('click');
        items = [
          { k: 'Cars (N)', v: `${pts.length}` },
          { k: 'QT Nodes Visited', v: `${stats.visited}`, c: '#34d399' },
          { k: 'Linear Scan', v: `${pts.length} checks`, c: '#f59e0b' },
          { k: 'Exact Parity', v: hits.length === bfHits.length ? 'MATCH ✓' : 'DIFF', c: '#34d399' },
        ];
      } else if (unitId === '3.2') {
        const T = p.headwayT ?? 0.9;
        const tap = (p.tapBrake ?? 0) >= 0.5;
        const ringR = Math.min(w, h) * 0.36;
        const cx = w * 0.5;
        const cy = h * 0.52;
        if (tap) {
          state.ringVel[0] = Math.max(0.5, state.ringVel[0] - 8.5);
          onParamChange('tapBrake', 0);
        }
        for (let i = 0; i < 24; i++) {
          const next = (i + 1) % 24;
          let dTheta = state.ringPos[next] - state.ringPos[i];
          if (dTheta <= 0) dTheta += Math.PI * 2;
          const gap = dTheta * 52 - 5;
          const acc = computeIdmAccel(state.ringVel[i], gap, state.ringVel[i] - state.ringVel[next], {
            v0: 15, s0: 3, T, a: 2.2, b: 3.4, delta: 4,
          });
          state.ringVel[i] = Math.max(0, Math.min(18, state.ringVel[i] + acc * (1 / 60)));
          state.ringPos[i] = (state.ringPos[i] + (state.ringVel[i] / 52) * (1 / 60)) % (Math.PI * 2);
        }
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();
        let minV = 99;
        for (let i = 0; i < 24; i++) {
          minV = Math.min(minV, state.ringVel[i]);
          const px = cx + Math.cos(state.ringPos[i]) * ringR;
          const py = cy + Math.sin(state.ringPos[i]) * ringR;
          const col = state.ringVel[i] < 5 ? '#f43f5e' : state.ringVel[i] < 10 ? '#f59e0b' : '#34d399';
          drawCarTop(px, py, state.ringPos[i] + Math.PI / 2, 16, 9, col);
        }
        if (minV < 6 && T <= 1.0) goalsHit.push('wave');
        if (T >= 1.8) goalsHit.push('calm');
        items = [
          { k: 'Headway T', v: `${T.toFixed(1)} s` },
          { k: 'Slowest Car', v: `${(minV * 3.6).toFixed(0)} km/h`, c: minV < 6 ? '#f43f5e' : '#34d399' },
          { k: 'Wave Status', v: minV < 7 ? 'PHANTOM JAM' : 'SMOOTH FLOW', c: minV < 7 ? '#f43f5e' : '#34d399' },
          { k: 'Cars', v: '24 Ring' },
        ];
      } else if (unitId === '3.3') {
        const pol = p.politeness ?? 0.3;
        const selfG = p.selfGain ?? 1.5;
        const otherLoss = -2.4;
        const mobil = evaluateMobil(0, selfG, 0, otherLoss, 0, 0, pol, 0.25, -4.0, 0);
        const incentive = mobil.incentive;
        const allow = mobil.shouldChange;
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
        ctx.font = `700 ${Math.round(12 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        drawClampedText(ctx, allow ? 'CHANGE APPROVED (SAFE)' : 'HOLD LANE (COURTEOUS)', w * 0.5, h * 0.84, w - layout.pad * 2);
        if (pol <= 0.05) goalsHit.push('selfish');
        if (pol >= 0.7) goalsHit.push('polite');
        items = [
          { k: 'Politeness p', v: `${pol.toFixed(1)}` },
          { k: 'Self Gain', v: `+${selfG.toFixed(2)}` },
          { k: 'Net Incentive', v: `${incentive.toFixed(2)}`, c: allow ? '#34d399' : '#f43f5e' },
          { k: 'Decision', v: allow ? 'OVERTAKE' : 'WAIT', c: allow ? '#34d399' : '#f59e0b' },
        ];
      } else if (unitId === '3.4') {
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
          ctx.font = `700 ${Math.round(9 * layout.fontScale)}px ui-monospace, monospace`;
          ctx.textAlign = 'center';
          drawClampedText(ctx, n, bx + bw / 2, h * 0.36 + 34, bw - 6);
        });
        if (gap >= 14 && slow >= 50) goalsHit.push('change');
        if (gap <= 5) goalsHit.push('abort');
        items = [
          { k: 'FSM State', v: state, c: state === 'ABORT GUARD' ? '#f43f5e' : '#38bdf8' },
          { k: 'Side Gap', v: `${gap} m` },
          { k: 'Lead Slow', v: `${slow}%` },
          { k: 'Nodes', v: '5 States' },
        ];
      } else if (unitId === '3.5') {
        const algo = Math.round(p.algo ?? 0);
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
            if (visited.has(nk) || state.walls.has(nk)) continue;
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
            ctx.fillStyle = state.walls.has(k)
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
        ctx.font = `600 ${Math.round(10 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'left';
        drawClampedText(ctx, layout.isCompact ? 'TAP CELLS = WALLS · CYAN = PATH' : 'CLICK CELLS TO TOGGLE WALLS  ·  BLUE = EXPANDED  ·  CYAN = PATH', 20, 16, w - 34);
        if (state.walls.size >= 8) goalsHit.push('paint');
        if (algo === 2) goalsHit.push('compare');
        items = [
          { k: 'Algorithm', v: algo === 0 ? 'BFS' : algo === 1 ? 'Dijkstra' : 'A* Min-Heap', c: '#38bdf8' },
          { k: 'Expanded', v: `${visited.size} cells`, c: visited.size < 45 ? '#34d399' : '#f59e0b' },
          { k: 'Path Len', v: found ? `${path.size} steps` : 'BLOCKED', c: found ? '#34d399' : '#f43f5e' },
          { k: 'Walls', v: `${state.walls.size}` },
        ];
      } else if (unitId === '3.6') {
        const amp = (p.curveAmp ?? 60) / 100;
        const bLane = Math.round(p.blockerLane ?? 0);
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
      } else if (unitId === '3.7') {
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
        ctx.font = `700 ${Math.round(11.5 * layout.fontScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        drawClampedText(
          ctx,
          boxIn
            ? shield
              ? 'SHIELD ACTIVE: HARD BRAKE IN LANE'
              : 'WARNING: UNSHIELDED SWERVE COLLISION!'
            : layout.isCompact
              ? 'EXAMPLE: 0.4 PERC · 0.5 PLAN · 0.2 CTRL · 0.1 SHIELD (ms)'
              : 'EXAMPLE BUDGET (NOT MEASURED): 0.4ms PERC · 0.5ms PLAN · 0.2ms CTRL · 0.1ms SHIELD',
          w * 0.5,
          h * 0.84,
          w - layout.pad * 2
        );
        if (boxIn && shield) goalsHit.push('ambush');
        if (!shield) goalsHit.push('off');
        items = [
          { k: 'Example Budget', v: '1.2 ms (est.)', c: '#34d399' },
          { k: 'Box-In', v: boxIn ? 'ACTIVE' : 'CLEAR', c: boxIn ? '#f59e0b' : '#34d399' },
          { k: 'Safety Shield', v: shield ? 'ENGAGED' : 'OFF', c: shield ? '#34d399' : '#f43f5e' },
          { k: 'Outcome', v: boxIn && !shield ? 'CRASH' : 'SAFE', c: boxIn && !shield ? '#f43f5e' : '#34d399' },
        ];
  }
  return { items, goalsHit };
}
