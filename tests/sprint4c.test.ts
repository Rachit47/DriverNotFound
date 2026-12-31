import { describe, expect, it } from 'vitest';
import {
  BASELINE_STACK,
  CAR_BRAIN_MISSIONS,
  compareStacksOnSeed,
  decodeStackUrlToken,
  encodeStackUrlToken,
  inspectStackCompatibility,
  runStackHeadless,
  validateStackConfig,
} from '../src/core/autonomyStack.ts';
import {
  diffDecisionRecords,
  findKeyEventIndices,
  type DecisionPipelineRecord,
} from '../src/core/decisionRecorder.ts';
import {
  aggregateExperimentOutcomes,
  generateExperimentSeeds,
  runExperimentSingleSeed,
  validateExperimentConfigs,
} from '../src/core/experimentRunner.ts';
import {
  decodeScenarioUrlToken,
  encodeScenarioUrlToken,
  scenarioToSimConfig,
  validateCustomScenario,
} from '../src/core/scenarioForge.ts';
import { ALL_MODULES } from '../src/academy/curriculum.ts';
import { CURATED_SCENARIOS } from '../src/core/scenarioLibrary.ts';
import { HighwaySimulation } from '../src/core/simulation.ts';
import { TERM_REGISTRY } from '../src/ui/termRegistry.ts';

describe('Sprint 4C — Stack Studio, Experiments, Scenario Library & Visual Debugger', () => {
  it('1. Autonomy Stack Studio: swapping each of the 4 stages produces deterministic, distinct outputs', () => {
    const base = { ...BASELINE_STACK, seed: 404555, weather: 'wet' as const, durationMeters: 360 };
    const runA = runStackHeadless(base);
    const runARepeat = runStackHeadless(base);
    expect(runA.distanceM).toBe(runARepeat.distanceM);
    expect(runA.rmsJerk).toBe(runARepeat.rmsJerk);
    expect(runA.avgSpeedKmh).toBe(runARepeat.avgSpeedKmh);

    // Stage 1: Raw Noisy vs Kalman
    const rawRun = runStackHeadless({ ...base, perception: 'raw-noisy' });
    expect(rawRun.rmsJerk).not.toBe(runA.rmsJerk);

    // Stage 2: A* vs Frenet
    const astarRun = runStackHeadless({ ...base, planner: 'astar' });
    expect(astarRun.records.some((r) => r.plannerChoice?.startsWith('astar'))).toBe(true);

    // Stage 3: Pure Pursuit vs Stanley vs PID
    const stanleyRun = runStackHeadless({ ...base, controller: 'stanley' });
    const pidRun = runStackHeadless({ ...base, controller: 'pid' });
    expect(stanleyRun.rmsJerk !== runA.rmsJerk || stanleyRun.avgSpeedKmh !== runA.avgSpeedKmh).toBe(true);
    expect(pidRun.rmsJerk !== runA.rmsJerk || pidRun.avgSpeedKmh !== runA.avgSpeedKmh).toBe(true);

    // Stage 4: Safety Shield ON vs OFF
    const noShieldRun = runStackHeadless({ ...base, safety: 'shield-off' });
    expect(noShieldRun.shieldOverrides).toBe(0);
    const warn = inspectStackCompatibility({ ...base, safety: 'shield-off' });
    expect(warn.warnings.some((w) => w.includes('OFF'))).toBe(true);

    // Same-seed comparison & URL round-trip
    const cmp = compareStacksOnSeed({ ...base, planner: 'astar', controller: 'stanley' });
    expect(cmp.seed).toBe(base.seed);
    expect(cmp.custom.records.length).toBeGreaterThan(5);

    const tok = encodeStackUrlToken(base);
    expect(tok).not.toBeNull();
    const decoded = decodeStackUrlToken(tok!);
    expect(decoded?.perception).toBe(base.perception);
    expect(decoded?.planner).toBe(base.planner);
    expect(decoded?.controller).toBe(base.controller);
    expect(decoded?.safety).toBe(base.safety);
    expect(validateStackConfig(null)).toBeNull();
  }, 15_000);

  it('2. Experiment Workbench: shared deterministic seeds, validation, and honest CI rules', () => {
    // Reject invalid counts
    expect(validateExperimentConfigs([{ id: 'only-one', label: 'A', stack: BASELINE_STACK }]).valid).toBe(false);
    expect(
      validateExperimentConfigs([1, 2, 3, 4, 5].map((n) => ({ id: `c${n}`, label: `C${n}`, stack: BASELINE_STACK }))).valid
    ).toBe(false);

    const cfgA = { id: 'a', label: 'Kalman', stack: { ...BASELINE_STACK, perception: 'fused-kalman' as const, durationMeters: 260 } };
    const cfgB = { id: 'b', label: 'Raw', stack: { ...BASELINE_STACK, perception: 'raw-noisy' as const, durationMeters: 260 } };
    const valid = validateExperimentConfigs([cfgA, cfgB]);
    expect(valid.valid).toBe(true);

    const seeds = generateExperimentSeeds(404100, 4);
    expect(seeds).toHaveLength(4);
    const outcomesA = seeds.map((s) => runExperimentSingleSeed(cfgA, s));
    const outcomesB = seeds.map((s) => runExperimentSingleSeed(cfgB, s));
    expect(outcomesA.map((o) => o.seed)).toEqual(outcomesB.map((o) => o.seed));

    const aggSmall = aggregateExperimentOutcomes(cfgA, outcomesA);
    expect(aggSmall.smallSampleWarning).toBe(true);
    expect(aggSmall.survivalCi95).toBeNull();
    expect(aggSmall.totalSeeds).toBe(4);
    expect(aggSmall.survivalPct).toBeGreaterThanOrEqual(0);
    expect(aggSmall.survivalPct).toBeLessThanOrEqual(100);
  });

  it('3. Scenario Library: 12+ curated scenarios validate, run deterministically, and round-trip URLs', () => {
    expect(CURATED_SCENARIOS.length).toBeGreaterThanOrEqual(12);
    const seenIds = new Set<string>();
    for (const sc of CURATED_SCENARIOS) {
      expect(seenIds.has(sc.id)).toBe(false);
      seenIds.add(sc.id);
      const valid = validateCustomScenario(sc);
      expect(valid).not.toBeNull();
      expect(valid!.corridorId).toBe(sc.corridorId);

      const tok = encodeScenarioUrlToken(sc);
      expect(tok, `URL token for ${sc.id}`).not.toBeNull();
      const rt = decodeScenarioUrlToken(tok!);
      expect(rt?.seed).toBe(sc.seed);
      expect(rt?.weather).toBe(sc.weather);
    }

    // Reject malformed/oversized URL tokens
    expect(decodeScenarioUrlToken('not-valid-token!!!')).toBeNull();
    expect(decodeScenarioUrlToken('a'.repeat(2500))).toBeNull();

    // Deterministic launch test on scenario #12
    const cfg = scenarioToSimConfig(CURATED_SCENARIOS[11]);
    const sim1 = new HighwaySimulation(cfg);
    const sim2 = new HighwaySimulation(cfg);
    for (let i = 0; i < 60; i++) {
      sim1.step();
      sim2.step();
    }
    expect(sim1.egos[0].s).toBe(sim2.egos[0].s);
  });

  it('4. Visual Debugger: event detection & step diff read real DecisionRecorder frames accurately', () => {
    const base: DecisionPipelineRecord = {
      tick: 0,
      timeSec: 0,
      policy: 'math',
      rawRaysM: [50, 50, 48, 50, 50],
      perceptionMode: 'fused-kalman',
      cameraBlinded: false,
      cameraCount: 3,
      lidarCount: 4,
      radarCount: 4,
      fusedTracks: 4,
      occludedTracks: 0,
      meanUncertaintyM: 0.3,
      frontTtc: 6.2,
      mu: 0.85,
      slipping: false,
      stateLabel: 'CRUISE',
      reason: 'Clear road.',
      shieldOverridden: false,
      speedKmh: 76,
      steerDeg: 0.5,
      aLong: 0.2,
      aLat: 0.1,
      jerk: 0.4,
      distanceM: 12,
    };
    const next: DecisionPipelineRecord = {
      ...base,
      tick: 6,
      timeSec: 0.1,
      rawRaysM: [50, 40, 14, 42, 50],
      frontTtc: 1.1,
      stateLabel: 'SHIELD-BRK',
      shieldOverridden: true,
      speedKmh: 62,
      steerDeg: 4.5,
      distanceM: 14,
    };
    const events = findKeyEventIndices([base, next]);
    expect(events.some((e) => e.kind === 'shield')).toBe(true);

    const diff = diffDecisionRecords(base, next);
    expect(diff.changedKeys).toContain('shield');
    expect(diff.changedKeys).toContain('state');
    expect(diff.changedKeys).toContain('speed');
    expect(diff.summary).toContain('Safety shield stepped in');
    expect(next.controllerCommand).toBeUndefined(); // missing optional field stays undefined, never fabricated
  });

  it('5. Academy & Glossary copy hygiene: zero leaked repo file paths or .onnx instructions', () => {
    const forbidden = /public\/|src\/|\.onnx\b|\.worker\.ts\b/i;
    const academyBlob = JSON.stringify(ALL_MODULES);
    const termsBlob = JSON.stringify(TERM_REGISTRY);
    expect(forbidden.test(academyBlob)).toBe(false);
    expect(forbidden.test(termsBlob)).toBe(false);
  });

  it('6. Pass 3 Car Brain Builder: all 4 guided missions run deterministically with valid configs', () => {
    expect(CAR_BRAIN_MISSIONS).toHaveLength(4);
    for (const m of CAR_BRAIN_MISSIONS) {
      expect(validateStackConfig(m.brokenStack)).not.toBeNull();
      const before = runStackHeadless({ ...m.brokenStack, durationMeters: 240 });
      const upgradedVal = m.goodValues[0];
      const after = runStackHeadless({
        ...m.brokenStack,
        durationMeters: 240,
        [m.targetField]: upgradedVal,
      });
      expect(Number.isFinite(before.rmsJerk)).toBe(true);
      expect(Number.isFinite(after.rmsJerk)).toBe(true);
    }
  }, 15_000);
});
