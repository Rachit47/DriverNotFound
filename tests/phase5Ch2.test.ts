import { describe, expect, it } from 'vitest';
import { MODULE_1, MODULE_2 } from '../src/academy/module12.ts';
import {
  computeFusedStd,
  computeKalmanGain,
  computeMahalanobisGate,
  computeOcclusionSafeSpeed,
  computeParticleSpreadPct,
  gaussianBellShape,
  gaussianPdf,
  updateLogOddsCell,
} from '../src/core/perceptionMath.ts';

describe('Phase 5 Step 5A — Chapter 2 Plain-Question Titles & §14 Shared Math Helpers', () => {
  it('titles every Chapter 1 (1.1–1.7) and Chapter 2 unit (2.1–2.7) as a plain question while keeping shortTitle subtitle', () => {
    expect(MODULE_1.units).toHaveLength(7);
    expect(MODULE_2.units).toHaveLength(7);
    for (const u of [...MODULE_1.units, ...MODULE_2.units]) {
      expect(u.title.endsWith('?'), `Unit ${u.id} title should be a plain question: ${u.title}`).toBe(true);
      expect(u.shortTitle.length).toBeGreaterThan(3);
    }
  });

  it('computes physically consistent occlusion safe speed, Gaussian PDF, log-odds, fusion, Kalman gain & particle spread', () => {
    const near = computeOcclusionSafeSpeed(6, 0.85, 0.25);
    const far = computeOcclusionSafeSpeed(24, 0.85, 0.25);
    const wet = computeOcclusionSafeSpeed(24, 0.4, 0.25);
    expect(far.speedMs).toBeGreaterThan(near.speedMs);
    expect(wet.speedMs).toBeLessThan(far.speedMs);

    expect(gaussianBellShape(0, 0, 1)).toBeCloseTo(1, 6);
    expect(gaussianPdf(0, 0, 1)).toBeGreaterThan(gaussianPdf(2, 0, 1));

    const hit1 = updateLogOddsCell(0, 0.9);
    const hit2 = updateLogOddsCell(hit1.logOdds, 0.9);
    expect(hit1.prob).toBeGreaterThan(0.5);
    expect(hit2.prob).toBeGreaterThan(hit1.prob);

    const fused = computeFusedStd(1.2, 1.1);
    expect(fused.fusedStd).toBeLessThan(Math.min(1.2, 1.1));
    expect(fused.reductionPct).toBeGreaterThan(0);

    // Higher measurement variance R lowers Kalman gain K toward 0
    expect(computeKalmanGain(1, 4)).toBeLessThan(computeKalmanGain(1, 0.5));

    // Tight particle cluster beats dispersed cloud
    const tight = computeParticleSpreadPct([{ x: 0.5, y: 0.52 }, { x: 0.51, y: 0.52 }], 0.5, 0.52);
    const wide = computeParticleSpreadPct([{ x: 0.2, y: 0.3 }, { x: 0.8, y: 0.7 }], 0.5, 0.52);
    expect(tight.spreadQualityPct).toBeGreaterThan(wide.spreadQualityPct);

    expect(computeMahalanobisGate(0.5, 0.2, 1, 1, 2).insideGate).toBe(true);
    expect(computeMahalanobisGate(3.0, 0.2, 1, 1, 2).insideGate).toBe(false);
  });
});
