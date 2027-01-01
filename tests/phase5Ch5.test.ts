import { describe, expect, it } from 'vitest';
import { MODULE_1, MODULE_2 } from '../src/academy/module12.ts';
import { MODULE_3, MODULE_4, MODULE_5 } from '../src/academy/module345.ts';
import { renderModule5Bench } from '../src/academy/benches/module5Bench.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { Kalman1D, OccupancyGrid } from '../src/core/sensorsKalman.ts';

function makeNoopCtx(): CanvasRenderingContext2D {
  const noop = () => {};
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fillRect: noop,
    strokeRect: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    setLineDash: noop,
    measureText: (t: string) => ({ width: t.length * 6 }),
  } as unknown as CanvasRenderingContext2D;
}

describe('Phase 5 Step 5D — Chapter 5 & Complete 35/35 Plain-Question Audit', () => {
  it('titles ALL 35 academy units (Chapters 1–5) as plain questions while preserving shortTitle subtitles', () => {
    const allUnits = [
      ...MODULE_1.units,
      ...MODULE_2.units,
      ...MODULE_3.units,
      ...MODULE_4.units,
      ...MODULE_5.units,
    ];
    expect(allUnits).toHaveLength(35);
    for (const u of allUnits) {
      expect(u.title.endsWith('?'), `Unit ${u.id} title should be a plain question: ${u.title}`).toBe(true);
      expect(u.shortTitle.length).toBeGreaterThan(3);
    }
  });

  it('Unit 5.3 labels estimates honestly as Illustration and quadrants always sum to 100%', () => {
    const baseState = {
      pidState: { integral: 0, prevError: 0 },
      pidSpeed: 0,
      pidTrace: [],
      rng: new Mulberry32(42),
      grid: new OccupancyGrid(16, 8),
      kalman: new Kalman1D(0, 0),
      histBins: new Float32Array(24),
      particles: [],
      truePosX: 0.2,
      marbleX: 0,
      marbleV: 0,
      ppX: 0,
      ppY: 0,
      ppYaw: 0,
      ppTrail: [],
      extraCars: [],
      ringPos: [],
      ringVel: [],
      walls: new Set<string>(),
      cellTouchedCount: 0,
      capstone: { completedUnits: [], missionStars: 0, hasClone: false, hasNeat: false },
    };
    const r53 = renderModule5Bench({
      unitId: '5.3',
      ctx: makeNoopCtx(),
      w: 500,
      h: 320,
      t: 0.1,
      p: { testDepth: 40, guardLevel: 50 },
      state: baseState,
      onParamChange: () => {},
      drawCarTop: () => {},
    });
    expect(r53.items.some((i) => i.v === 'Illustration')).toBe(true);

    // Check rendered percentage strings strictly sum to 100% across defaults and slider extremes
    for (const cfg of [
      { testDepth: 10, guardLevel: 10 },
      { testDepth: 40, guardLevel: 50 },
      { testDepth: 100, guardLevel: 100 },
    ]) {
      const pcts: number[] = [];
      const capCtx = makeNoopCtx();
      capCtx.fillText = (text: string) => {
        const m = String(text).match(/^(\d+)%$/);
        if (m) pcts.push(Number(m[1]));
      };
      renderModule5Bench({
        unitId: '5.3',
        ctx: capCtx,
        w: 500,
        h: 320,
        t: 0.1,
        p: cfg,
        state: baseState,
        onParamChange: () => {},
        drawCarTop: () => {},
      });
      expect(pcts).toHaveLength(4);
      expect(pcts.reduce((a, b) => a + b, 0)).toBe(100);
    }

    const r57 = renderModule5Bench({
      unitId: '5.7',
      ctx: makeNoopCtx(),
      w: 500,
      h: 320,
      t: 0.1,
      p: { stackCheck: 0 },
      state: baseState,
      onParamChange: () => {},
      drawCarTop: () => {},
    });
    expect(r57.items.find((i) => i.k === 'Units Complete')?.v).toBe('0/35');
    expect(r57.items.find((i) => i.k === 'Echo · Cloning')?.v).toBe('Locked');
    expect(r57.items.find((i) => i.k === 'Darwin · NEAT')?.v).toBe('Gen 11');
  });
});
