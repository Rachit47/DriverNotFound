import { describe, expect, it } from 'vitest';
import { MODULE_4 } from '../src/academy/module345.ts';
import { renderModule4Bench } from '../src/academy/benches/module4Bench.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { OccupancyGrid } from '../src/core/sensorsKalman.ts';
import { Kalman1D } from '../src/core/sensorsKalman.ts';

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

describe('Phase 5 Step 5C — Chapter 4 Plain-Question Titles & Honest Unit 4.7 Drivers', () => {
  it('titles every Chapter 4 unit (4.1–4.7) as a plain question while keeping shortTitle subtitle', () => {
    expect(MODULE_4.units).toHaveLength(7);
    for (const u of MODULE_4.units) {
      expect(u.title.endsWith('?'), `Unit ${u.id} title should be a plain question: ${u.title}`).toBe(true);
      expect(u.shortTitle.length).toBeGreaterThan(3);
    }
  });

  it('Unit 4.7 runs real active drivers (3/3 with unlocked Reward PPO) and keeps Copy LOCKED', () => {
    const out = renderModule4Bench({
      unitId: '4.7',
      ctx: makeNoopCtx(),
      w: 500,
      h: 320,
      t: 0.1,
      p: { chaos: 40, shield: 1 },
      state: {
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
        walls: new Set(),
        cellTouchedCount: 0,
      },
      onParamChange: () => {},
      drawCarTop: () => {},
    });
    expect(out.items.some((i) => i.v.includes('/3 Active'))).toBe(true);
    expect(out.items.some((i) => i.k === 'Copy Driver' && i.v === 'LOCKED')).toBe(true);
    expect(out.items.some((i) => i.k === 'Reward Driver' && i.v.startsWith('PPO ('))).toBe(true);
  });
});
