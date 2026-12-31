import { describe, expect, it } from 'vitest';
import { LIGHT_MODULES } from '../src/academy/curriculumMeta.ts';
import { solveCameraLayout } from '../src/game/cameraLayout.ts';

describe('Phase 2 — Phone & Speed', () => {
  it('LIGHT_MODULES exposes all 5 modules and 35 units without pulling deepLessonsM1–M5', () => {
    expect(LIGHT_MODULES).toHaveLength(5);
    let total = 0;
    let withoutDeep = 0;
    for (const m of LIGHT_MODULES) {
      total += m.units.length;
      for (const u of m.units) {
        if (u.deepLesson === undefined) withoutDeep++;
      }
    }
    expect(total).toBe(35);
    // Only 1.1 & 1.2 are inline in module12.ts; the remaining 33 deepLessons stay out of initial shell
    expect(withoutDeep).toBe(33);
  });

  it('solveCameraLayout keeps car visible above pedals on short landscape phone (844x390)', () => {
    const cam = solveCameraLayout({
      width: 844,
      height: 250,
      halfRoadWidthMeters: 7,
      showTouchPedals: true,
    });
    expect(cam.egoScreenY).toBeGreaterThanOrEqual(110);
    expect(cam.egoScreenY).toBeLessThanOrEqual(168);
    expect(cam.scale).toBeGreaterThan(4.7);
  });
});
