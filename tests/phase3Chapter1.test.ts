import { describe, expect, it } from 'vitest';
import { describeRuleDecision } from '../src/ai/classicalController.ts';
import { simulateFirstBrakeRun } from '../src/components/FirstBrakeChallenge.tsx';
import { computeClosingSpeed, computeStoppingDistance, computeTtc } from '../src/core/physics.ts';

describe('Phase 3 — Chapter 1 Slice & Direction A Rules', () => {
  it('shared computeClosingSpeed matches Unit 1.1 formula and bench identically', () => {
    expect(computeClosingSpeed(90, 90, 0)).toBeCloseTo(0, 6);
    expect(computeClosingSpeed(60, -30, 0)).toBeCloseTo(90, 6);
    expect(computeClosingSpeed(80, 60, 0)).toBeCloseTo(20, 6);
    expect(computeClosingSpeed(80, 60, 60)).toBeCloseTo(50, 6);
  });

  it('First 60s physics: rain always needs strictly more stopping distance than dry', () => {
    const dry = simulateFirstBrakeRun({ surface: 'dry', brakeDelaySec: 0.6, startSpeedKmh: 54 });
    const rain = simulateFirstBrakeRun({ surface: 'rain', brakeDelaySec: 0.6, startSpeedKmh: 54 });

    expect(dry.frames.length).toBeGreaterThan(5);
    expect(rain.outcome.brakingM).toBeGreaterThan(dry.outcome.brakingM * 1.7);
    expect(rain.outcome.neededM).toBeGreaterThan(dry.outcome.neededM);
    expect(rain.outcome.reactionM).toBeCloseTo(dry.outcome.reactionM, 4);

    // Regression: default 0.75s reaction stops safely on dry road and slides in monsoon rain (not forced crash!)
    const defDry = simulateFirstBrakeRun({ surface: 'dry', brakeDelaySec: 0.75, startSpeedKmh: 54 });
    const defRain = simulateFirstBrakeRun({ surface: 'rain', brakeDelaySec: 0.75, startSpeedKmh: 54 });
    expect(defDry.outcome.stopped).toBe(true);
    expect(defRain.outcome.crashed).toBe(true);
  });

  it('Rule Driver fired rule uses real stopping distance math and emits plain English', () => {
    const stop = computeStoppingDistance(54 / 3.6, 0.85, 0.14);
    const ttc = computeTtc(12, 54 / 3.6);
    const rule = describeRuleDecision({
      gapM: 12,
      stopDistM: stop.total,
      ttcSec: ttc,
      closingMs: 54 / 3.6,
      laneShift: false,
      chosenLane: 0,
      hasOcclusion: false,
      lowGrip: false,
    });
    expect(rule.action).toBe('BRAKE');
    expect(rule.label).toContain('brake');

    const safeRule = describeRuleDecision({
      gapM: 80,
      stopDistM: stop.total,
      ttcSec: computeTtc(80, 54 / 3.6),
      closingMs: 54 / 3.6,
      laneShift: false,
      chosenLane: 0,
      hasOcclusion: false,
      lowGrip: false,
    });
    expect(safeRule.action).toBe('CRUISE');
    expect(safeRule.label).toContain('cruise');
  });
});
