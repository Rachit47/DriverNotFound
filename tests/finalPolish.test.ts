import { describe, expect, it } from 'vitest';
import { DRIVER_DISPLAY } from '../src/ai/shippedDrivers.ts';
import { computeStoppingDistance } from '../src/core/physics.ts';
import { CORRIDORS } from '../src/core/roadSpline.ts';
import { DEMO_REACTION_DELAY_SEC, DEMO_ROAD_GRIP, WEATHER_META } from '../src/core/scenarios.ts';
import { simulateFirstBrakeRun } from '../src/components/FirstBrakeChallenge.tsx';
import { TERM_REGISTRY } from '../src/ui/termRegistry.ts';

describe('Final Polish — Single Source of Truth & Visual Consistency', () => {
  it('DEMO_ROAD_GRIP derives directly from canonical corridor baseMu and WEATHER_META', () => {
    const base = CORRIDORS['bengaluru-orr'].baseMu;
    expect(DEMO_ROAD_GRIP.dry).toBeCloseTo(base * WEATHER_META.dry.muFactor, 2);
    expect(DEMO_ROAD_GRIP.monsoon).toBeCloseTo(base * WEATHER_META.monsoon.muFactor, 2);
    expect(DEMO_ROAD_GRIP.monsoon).toBeLessThan(DEMO_ROAD_GRIP.dry);
  });

  it('DEMO_REACTION_DELAY_SEC keeps AV stack faster than human reaction delay', () => {
    expect(DEMO_REACTION_DELAY_SEC.avStack).toBeGreaterThan(0);
    expect(DEMO_REACTION_DELAY_SEC.human).toBeGreaterThan(DEMO_REACTION_DELAY_SEC.avStack);
  });

  it('FirstBrakeChallenge uses the exact shared DEMO_ROAD_GRIP & computeStoppingDistance math', () => {
    const dry = simulateFirstBrakeRun({
      surface: 'dry',
      brakeDelaySec: DEMO_REACTION_DELAY_SEC.human,
      startSpeedKmh: 54,
    });
    const expectedDry = computeStoppingDistance(54 / 3.6, DEMO_ROAD_GRIP.dry, DEMO_REACTION_DELAY_SEC.human);
    expect(dry.outcome.reactionM).toBe(Number(expectedDry.reaction.toFixed(1)));
    expect(dry.outcome.brakingM).toBe(Number(expectedDry.braking.toFixed(1)));
    expect(dry.outcome.neededM).toBe(Number(expectedDry.total.toFixed(1)));

    const rain = simulateFirstBrakeRun({
      surface: 'rain',
      brakeDelaySec: DEMO_REACTION_DELAY_SEC.human,
      startSpeedKmh: 54,
    });
    const expectedRain = computeStoppingDistance(54 / 3.6, DEMO_ROAD_GRIP.monsoon, DEMO_REACTION_DELAY_SEC.human);
    expect(rain.outcome.brakingM).toBe(Number(expectedRain.braking.toFixed(1)));
    expect(rain.outcome.neededM).toBe(Number(expectedRain.total.toFixed(1)));
  });

  it('DRIVER_DISPLAY keeps unique shapeGlyph values strictly matched to shape', () => {
    const shapeToGlyph: Record<string, string> = {
      square: '■',
      diamond: '◆',
      triangle: '▲',
      circle: '●',
    };
    const seen = new Set<string>();
    for (const d of Object.values(DRIVER_DISPLAY)) {
      expect(d.shapeGlyph).toBe(shapeToGlyph[d.shape]);
      expect(seen.has(d.shapeGlyph)).toBe(false);
      seen.add(d.shapeGlyph);
    }
  });

  it('TERM_REGISTRY formal text contains zero raw ASCII equation strings (all formulas use KaTeX)', () => {
    const rawEquationPattern = /atan\(|da\/dt|de\/dt|P \/ \(P|p \/ \(1|TTC = d \/|√\(/;
    for (const entry of Object.values(TERM_REGISTRY)) {
      expect(entry.engineer, `Raw ASCII formula leaked in term "${entry.id}"`).not.toMatch(rawEquationPattern);
      if (entry.formulaLatex) {
        expect(entry.formulaNote, `Missing plain formulaNote for term "${entry.id}"`).toBeTruthy();
      }
    }
    expect(TERM_REGISTRY['pure-pursuit'].formulaLatex).toContain('\\arctan');
    expect(TERM_REGISTRY['pure-pursuit'].formulaNote).toContain('wheelbase');
  });
});
