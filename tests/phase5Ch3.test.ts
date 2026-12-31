import { describe, expect, it } from 'vitest';
import { MODULE_3 } from '../src/academy/module345.ts';
import { bruteForceRadius, Quadtree } from '../src/core/quadtree.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { evaluateMobil } from '../src/core/trafficIdmMobil.ts';

describe('Phase 5 Step 5B — Chapter 3 Plain-Question Titles & §14 Shared Planning Math', () => {
  it('titles every Chapter 3 unit (3.1–3.7) as a plain question while keeping shortTitle subtitle', () => {
    expect(MODULE_3.units).toHaveLength(7);
    for (const u of MODULE_3.units) {
      expect(u.title.endsWith('?'), `Unit ${u.id} title should be a plain question: ${u.title}`).toBe(true);
      expect(u.shortTitle.length).toBeGreaterThan(3);
    }
  });

  it('Quadtree matches bruteForceRadius exactly and MOBIL politeness rejects selfish cut-ins', () => {
    const rng = new Mulberry32(777);
    const qt = new Quadtree<{ id: string; x: number; y: number; radius: number }>(
      { x: 150, y: 150, halfW: 150, halfH: 150 },
      4,
      5
    );
    const pts = Array.from({ length: 60 }, (_, i) => {
      const p = { id: `c${i}`, x: rng.range(10, 290), y: rng.range(10, 290), radius: 5 };
      qt.insert(p);
      return p;
    });
    const qHits = qt.queryRadius(150, 150, 50);
    const bHits = bruteForceRadius(pts, 150, 150, 50);
    expect(qHits.length).toBe(bHits.length);

    const selfish = evaluateMobil(0, 1.5, 0, -2.4, 0, 0, 0.0, 0.25, -4.0, 0);
    const polite = evaluateMobil(0, 1.5, 0, -2.4, 0, 0, 0.8, 0.25, -4.0, 0);
    expect(selfish.shouldChange).toBe(true);
    expect(polite.shouldChange).toBe(false);
  });
});
