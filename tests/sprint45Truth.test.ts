import { describe, expect, it } from 'vitest';
import { classicalMathPolicy, createClassicalMathPolicy } from '../src/ai/classicalController.ts';
import { DRIVER_DISPLAY, SHIPPED_NEAT_ARTIFACT, SHIPPED_PPO_ARTIFACT } from '../src/ai/shippedDrivers.ts';
import { resolveDriverProvenance } from '../src/components/DriverInfoCard.tsx';
import {
  UNTRAINED_GEN0_GENOME,
  computePpoStepRewardTerms,
  evaluateAllFourBrains,
} from '../src/components/BrainVisualStage.tsx';
import {
  AUTONOMOUS_DRIVER_IDS,
  DRIVER_REGISTRY,
  getDriverLabel,
} from '../src/core/driverRegistry.ts';
import { applySharedSafetySupervisor, type SupervisorCommand } from '../src/core/safetySupervisor.ts';
import { POLICY_META, type BenchmarkSeedResult, type SimConfig, type TrafficActor, type VehicleState } from '../src/core/types.ts';
import { computeGroupLeaders } from '../src/pages/ExamPage.tsx';
import {
  buildBenchmarkPolicyMap,
  normalizeCensoredMinTtc,
  summarizeBenchmarkResults,
  type SupervisorCounters,
} from '../src/workers/benchmark.worker.ts';

function makeEmergencyScenario(): {
  ego: VehicleState;
  features: Float32Array;
  actors: TrafficActor[];
  cfg: SimConfig;
} {
  const ego: VehicleState = {
    id: 'ego-test',
    policy: 'math',
    s: 10,
    d: 0,
    x: 0,
    y: 0,
    yaw: 0,
    v: 20, // 72 km/h
    delta: 0,
    aLong: 0,
    aLat: 0,
    jerk: 0,
    prevALong: 0,
    wheelbase: 2.7,
    width: 1.9,
    length: 4.5,
    mu: 0.85,
    slipping: false,
    crashed: false,
    finished: false,
    distance: 0,
    minTtc: 0.6,
    maxJerk: 0,
    jerkSqSum: 0,
    ticks: 10,
    throttle: 0.4,
    stateLabel: 'CRUISE',
    rayDists: [0.9, 0.9, 0.15, 0.9, 0.9],
    rayAngles: [-0.62, -0.38, -0.19, -0.08, 0],
    rayTtc: [99, 99, 0.6, 99, 99],
    frontTtc: 0.6,
    shieldActive: false,
    mrmActive: false,
    score: 0,
    saliency: [],
    counterfactual: '',
    latencyMs: { perception: 0, fusion: 0, planning: 0, control: 0 },
    skidTrail: [],
  };

  const actors: TrafficActor[] = [
    {
      id: 'lead-truck',
      kind: 'truck-stalled',
      s: 10 + 12, // tight gap < stopping distance, TTC < 1.35s
      d: 0,
      x: 0,
      y: 12,
      yaw: 0,
      v: 0,
      targetSpeed: 0,
      lane: 1,
      length: 4.5,
      width: 2.2,
      height: 3.0,
      vd: 0,
      solid: true,
      occludes: false,
      obsX: 0,
      obsY: 12,
      estX: 0,
      estY: 12,
      estVx: 0,
      estVy: 0,
      occluded: false,
      color: '#f59e0b',
    },
  ];

  const cfg: SimConfig = {
    seed: 101,
    corridorId: 'hyderabad-orr',
    weather: 'dry',
    mode: 'benchmark',
    targetSpeedKmh: 76,
    durationMeters: 340,
    trafficCount: 6,
    laneCount: 4,
    laneWidth: 3.5,
    chaosRate: 0.1,
    sensorNoiseStd: 0.02,
    sensorDropoutRate: 0,
    latencyTicks: 2,
    activePolicies: ['math'],
  };

  const features = new Float32Array([0.9, 0.9, 0.15, 0.9, 0.9, 0.62, 0, 0, 0.85]);
  return { ego, features, actors, cfg };
}

describe('Sprint 4.5 Truth: Option A Registry, Provenance, Shared Supervisor & Honest Exam', () => {
  it('1. Canonical Option-A registry maps all 4 autonomous personas and keeps Manual separate', () => {
    expect(AUTONOMOUS_DRIVER_IDS).toEqual(['math', 'clone', 'neat', 'rl']);
    expect(DRIVER_REGISTRY.math.shortLabel).toBe('Atlas');
    expect(DRIVER_REGISTRY.math.pairedLabel).toBe('Atlas · Rule-Based');
    expect(DRIVER_REGISTRY.math.fullLabel).toBe('Atlas — Rule-Based Driver');

    expect(DRIVER_REGISTRY.clone.shortLabel).toBe('Echo');
    expect(DRIVER_REGISTRY.clone.pairedLabel).toBe('Echo · Behaviour Cloning');
    expect(DRIVER_REGISTRY.clone.fullLabel).toBe('Echo — Behaviour Cloning Driver');

    expect(DRIVER_REGISTRY.neat.shortLabel).toBe('Darwin');
    expect(DRIVER_REGISTRY.neat.pairedLabel).toBe('Darwin · NEAT');
    expect(DRIVER_REGISTRY.neat.fullLabel).toBe('Darwin — NEAT-Evolved Driver');

    expect(DRIVER_REGISTRY.rl.shortLabel).toBe('Nova');
    expect(DRIVER_REGISTRY.rl.pairedLabel).toBe('Nova · PPO');
    expect(DRIVER_REGISTRY.rl.fullLabel).toBe('Nova — PPO Reinforcement Learning Driver');

    expect(POLICY_META.math.shortLabel).toBe('Atlas');
    expect(POLICY_META.clone.shortLabel).toBe('Echo');
    expect(POLICY_META.neat.shortLabel).toBe('Darwin');
    expect(POLICY_META.rl.shortLabel).toBe('Nova');
    expect(getDriverLabel('manual', 'paired')).toBe('Manual Control');
    expect(Object.keys(DRIVER_REGISTRY)).not.toContain('manual');
  });

  it('2. Canonical display registries contain zero legacy driver labels', () => {
    const legacyRe =
      /Physics Pilot|MATH RULES|Rule Driver|Human Clone|AI TWIN|Copy Driver|Evolved AI|(?<!NEAT-)Evolved Driver|Reward AI|Reward Driver|Reward \(PPO\)/;
    for (const id of AUTONOMOUS_DRIVER_IDS) {
      expect(DRIVER_REGISTRY[id].shortLabel).not.toMatch(legacyRe);
      expect(DRIVER_REGISTRY[id].pairedLabel).not.toMatch(legacyRe);
      expect(DRIVER_REGISTRY[id].fullLabel).not.toMatch(legacyRe);
      expect(DRIVER_DISPLAY[id].name).not.toMatch(legacyRe);
      expect(POLICY_META[id].shortLabel).not.toMatch(legacyRe);
      expect(POLICY_META[id].label).not.toMatch(legacyRe);
    }
  });

  it('3. Custom NEAT & PPO models never leak shippedDrivers.ts metadata', () => {
    const neatProv = resolveDriverProvenance({
      driverId: 'neat',
      activeSource: 'custom',
      activeNeatModel: {
        id: 'user-neat',
        inputCount: 9,
        outputCount: 2,
        nodes: [],
        connections: [],
        fitness: 142.5,
        generation: 7,
      },
    });
    expect(neatProv.sourceLabel).toBe('Your Trained Model');
    expect(neatProv.badgeLine).toContain('Gen 7');
    expect(neatProv.badgeLine).toContain('Not recorded for this saved model');
    expect(neatProv.badgeLine).not.toContain(String(SHIPPED_NEAT_ARTIFACT.seed));
    expect(neatProv.badgeLine).not.toContain(`${SHIPPED_NEAT_ARTIFACT.generations} gens`);
    expect(neatProv.badgeLine).not.toContain(`${SHIPPED_NEAT_ARTIFACT.evalSummary.completionRatePct}%`);

    const ppoProv = resolveDriverProvenance({
      driverId: 'rl',
      activeSource: 'custom',
      activePpoModel: {
        schemaVersion: 2,
        inN: 9,
        hidN: 16,
        actorW1: [],
        actorB1: [],
        actorW2: [],
        actorB2: [],
        logStd: [0, 0],
        criticW1: [],
        criticB1: [],
        criticW2: [],
        criticB2: [],
        iterationsTrained: 24,
        lastAvgReward: 18.4,
        lastAvgSpeedKmh: 52,
        rewardsUsed: { forwardPace: 1, crashPenalty: 8, smoothness: 0.35, laneCentering: 0.45 },
      },
    });
    expect(ppoProv.sourceLabel).toBe('Your Trained Model');
    expect(ppoProv.badgeLine).toContain('24 rounds');
    expect(ppoProv.badgeLine).toContain('Not recorded for this saved model');
    expect(ppoProv.badgeLine).not.toContain(String(SHIPPED_PPO_ARTIFACT.seed));
    expect(ppoProv.badgeLine).not.toContain(`${SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct}%`);
  });

  it('4. Common Safety Supervisor wraps ALL 4 policies identically (including Atlas with bypassed internal brake)', () => {
    const { ego, features, actors, cfg } = makeEmergencyScenario();

    // Default classicalMathPolicy still brakes internally (zero breaking change)
    const defaultAtlas = classicalMathPolicy(ego, features, actors, cfg, 0);
    expect(defaultAtlas.shieldActive).toBe(true);
    expect(defaultAtlas.throttle).toBe(-1.0);

    // With bypassInternalEmergencyBrake: true, internal shield is skipped
    const bypassedCore = createClassicalMathPolicy({ bypassInternalEmergencyBrake: true })(
      ego,
      features,
      actors,
      cfg,
      0
    );
    expect(bypassedCore.shieldActive).toBe(false);

    // External SharedSafetySupervisor catches the exact same emergency and logs reason
    const supRes = applySharedSafetySupervisor<SupervisorCommand>(ego, actors, {
      steer: bypassedCore.steer,
      throttle: bypassedCore.throttle,
      stateLabel: bypassedCore.stateLabel ?? 'RUN',
    });
    expect(supRes.intervened).toBe(true);
    expect(supRes.command.throttle).toBe(-1.0);
    expect(supRes.command.shieldActive).toBe(true);
    expect(supRes.reason).toBeTruthy();

    // Common supervisor map logs interventions identically across all 4 policies
    const counters: Record<'math' | 'neat' | 'clone' | 'rl', SupervisorCounters> = {
      math: { interventions: 0, frames: 0 },
      neat: { interventions: 0, frames: 0 },
      clone: { interventions: 0, frames: 0 },
      rl: { interventions: 0, frames: 0 },
    };
    const map = buildBenchmarkPolicyMap({ shieldParity: true, counters });
    for (const id of ['math', 'neat', 'clone', 'rl'] as const) {
      const dec = map[id](ego, features, actors, cfg, 0);
      expect(dec.shieldActive).toBe(true);
      expect(dec.throttle).toBe(-1.0);
      expect(counters[id].frames).toBe(1);
      expect(counters[id].interventions).toBe(1);
    }
  });

  it('5. Exam stats separate crashes, completions, timeouts, keep conflict-free TTC null, and compute per-group leaders', () => {
    expect(normalizeCensoredMinTtc(99)).toBeNull();
    expect(normalizeCensoredMinTtc(1.42)).toBe(1.42);

    const atlasRows: BenchmarkSeedResult[] = [
      {
        seed: 1,
        corridorId: 'hyderabad-orr',
        weather: 'dry',
        policy: 'math',
        crashed: false,
        finished: true,
        timedOut: false,
        minTtc: null, // no conflict — must stay null, never fake 8.0s
        avgSpeedKmh: 70,
        rmsJerk: 3.0,
        slipTicks: 0,
        durationSec: 17,
        failureCause: 'none',
        supervisorInterventions: 0,
        totalFrames: 100,
      },
      {
        seed: 2,
        corridorId: 'mumbai-sea-link',
        weather: 'monsoon',
        policy: 'math',
        crashed: false,
        finished: false,
        timedOut: true, // timeout must NEVER count as completed
        minTtc: 1.2,
        avgSpeedKmh: 15,
        rmsJerk: 4.0,
        slipTicks: 10,
        durationSec: 48,
        failureCause: 'timeout',
        supervisorInterventions: 12,
        totalFrames: 100,
      },
      {
        seed: 3,
        corridorId: 'mumbai-sea-link',
        weather: 'monsoon',
        policy: 'math',
        crashed: true,
        finished: false,
        timedOut: false,
        minTtc: 0.4,
        avgSpeedKmh: 40,
        rmsJerk: 8.0,
        slipTicks: 4,
        durationSec: 9,
        failureCause: 'stalled-truck',
        supervisorInterventions: 5,
        totalFrames: 100,
      },
    ];

    const neatRows: BenchmarkSeedResult[] = [
      {
        seed: 1,
        corridorId: 'hyderabad-orr',
        weather: 'dry',
        policy: 'neat',
        crashed: true,
        finished: false,
        timedOut: false,
        minTtc: 0.5,
        avgSpeedKmh: 50,
        rmsJerk: 5.0,
        slipTicks: 0,
        durationSec: 8,
        failureCause: 'sedan',
        supervisorInterventions: 2,
        totalFrames: 100,
      },
      {
        seed: 2,
        corridorId: 'mumbai-sea-link',
        weather: 'monsoon',
        policy: 'neat',
        crashed: false,
        finished: true,
        timedOut: false,
        minTtc: 2.4,
        avgSpeedKmh: 62,
        rmsJerk: 2.5,
        slipTicks: 2,
        durationSec: 19,
        failureCause: 'none',
        supervisorInterventions: 1,
        totalFrames: 100,
      },
      {
        seed: 3,
        corridorId: 'mumbai-sea-link',
        weather: 'monsoon',
        policy: 'neat',
        crashed: false,
        finished: true,
        timedOut: false,
        minTtc: null,
        avgSpeedKmh: 64,
        rmsJerk: 2.1,
        slipTicks: 0,
        durationSec: 18,
        failureCause: 'none',
        supervisorInterventions: 0,
        totalFrames: 100,
      },
    ];

    const atlasSum = summarizeBenchmarkResults('math', atlasRows, 10, 2852, 'common-supervisor');
    expect(atlasSum.survivalRatePct).toBe(66.7); // 2 of 3 not crashed
    expect(atlasSum.completionRatePct).toBe(33.3); // only 1 finished (timeout excluded!)
    expect(atlasSum.timeoutRatePct).toBe(33.3); // 1 timed out
    expect(atlasSum.noConflictRuns).toBe(1);
    expect(atlasSum.medianMinTtc).toBe(0.8); // median of [0.4, 1.2] ONLY (null excluded)
    expect(atlasSum.nearCrashUnder10Pct).toBe(33.3);
    expect(atlasSum.nearCrashUnder15Pct).toBe(66.7);
    expect(atlasSum.supervisorOverridePct).toBe(5.67); // 17 / 300

    const neatSum = summarizeBenchmarkResults('neat', neatRows, 10, 2852, 'common-supervisor');

    // Weather leaders differ cleanly: Atlas wins dry, Darwin wins monsoon!
    const weatherLeaders = computeGroupLeaders([atlasSum, neatSum], 'weatherBreakdown');
    expect(weatherLeaders.find((r) => r.groupKey === 'dry')?.leaderPolicy).toBe('math');
    expect(weatherLeaders.find((r) => r.groupKey === 'monsoon')?.leaderPolicy).toBe('neat');
  });

  it('6. BrainVisualStage evaluates all 4 real policies with finite outputs and exact ppoSimEnv reward terms', () => {
    const res = evaluateAllFourBrains({
      speedKmh: 72,
      gapM: 17,
      rainNoisePct: 20,
      laneOffset: 0.1,
      cloneModel: null,
      neatGenome: SHIPPED_NEAT_ARTIFACT.genome,
      ppoModel: null,
      daggerRescued: false,
    });

    for (const dec of [res.atlas, res.echo, res.darwin, res.nova]) {
      expect(Number.isFinite(dec.steer)).toBe(true);
      expect(Number.isFinite(dec.throttle)).toBe(true);
    }
    expect(res.darwin.enabledConnections).toBeGreaterThan(0);

    // Compare Gen 0 untrained genome cleanly
    const gen0Res = evaluateAllFourBrains({
      speedKmh: 72,
      gapM: 17,
      rainNoisePct: 20,
      cloneModel: null,
      neatGenome: UNTRAINED_GEN0_GENOME,
      ppoModel: null,
    });
    expect(Number.isFinite(gen0Res.darwin.steer)).toBe(true);
    expect(gen0Res.darwin.genome.generation).toBe(0);

    // Exact ppoSimEnv reward formula check
    const r = computePpoStepRewardTerms({
      speedMs: 20,
      targetSpeedMs: 20,
      deltaSMeters: 2,
      avgStepJerk: 1.25,
      laneOffsetNorm: 0.5,
      crashed: true,
      completed: false,
      rewardsCfg: { forwardPace: 1.0, smoothness: 0.35, laneCentering: 0.45, crashPenalty: 8.0 },
    });
    expect(r.paceTerm).toBeCloseTo(1.0 * (2 * 0.14 + 1.0 * 0.08), 5);
    expect(r.smoothnessTerm).toBeCloseTo(-0.35 * (1.25 * 0.08), 5);
    expect(r.laneCenterTerm).toBeCloseTo(-0.45 * 0.5 * 0.12, 5);
    expect(r.crashTerm).toBe(-8.0);
    expect(r.totalReward).toBeCloseTo(
      r.paceTerm + r.smoothnessTerm + r.laneCenterTerm + r.crashTerm + r.completionTerm,
      5
    );
  });
});
