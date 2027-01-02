import { describe, expect, it } from 'vitest';
import {
  FIXED_DT,
  computePathTtc,
  computeStoppingDistance,
  computeTtc,
  stepBicycleVehicle,
} from '../src/core/physics.ts';
import { describeRuleDecision } from '../src/ai/classicalController.ts';
import { SHIPPED_EVAL_200, SHIPPED_NEAT_ARTIFACT, SHIPPED_PPO_ARTIFACT } from '../src/ai/shippedDrivers.ts';
import { PPO_EVAL_SEEDS, PPO_TRAIN_SEEDS } from '../src/ai/ppoSimEnv.ts';
import { ATLAS_CIRCUIT_STEPS } from '../src/components/BrainVisualStage.tsx';
import type { TrafficActor, VehicleState } from '../src/core/types.ts';

function makeEgo(overrides?: Partial<VehicleState>): VehicleState {
  return {
    id: 'ego-test',
    policy: 'math',
    s: 50,
    d: -1.75,
    x: 50,
    y: -1.75,
    yaw: 0,
    v: 15, // 54 km/h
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
    minTtc: 99,
    maxJerk: 0,
    jerkSqSum: 0,
    ticks: 0,
    throttle: 0,
    stateLabel: 'CRUISE',
    rayDists: [],
    rayAngles: [],
    rayTtc: [],
    frontTtc: 99,
    shieldActive: false,
    mrmActive: false,
    score: 0,
    saliency: [],
    counterfactual: '',
    latencyMs: { perception: 0, fusion: 0, planning: 0, control: 0 },
    skidTrail: [],
    ...overrides,
  };
}

function makeActor(overrides?: Partial<TrafficActor>): TrafficActor {
  return {
    id: 'actor-test',
    kind: 'sedan',
    s: 80,
    d: -1.75,
    x: 80,
    y: -1.75,
    yaw: 0,
    v: 0,
    width: 1.9,
    length: 4.5,
    height: 1.5,
    targetSpeed: 0,
    lane: 0,
    vd: 0,
    solid: true,
    occludes: false,
    occluded: false,
    color: '#94a3b8',
    obsX: 80,
    obsY: -1.75,
    estX: 80,
    estY: -1.75,
    estVx: 0,
    estVy: 0,
    ...overrides,
  };
}

describe('Phase 1 — Canonical TTC, Realistic Jerk & Atlas Rule Sync', () => {
  it('1. Canonical computeTtc: never returns 0 when not closing; exact gap/v when closing', () => {
    // Non-closing at zero gap MUST be Infinity/no threat, NEVER 0!
    expect(Number.isFinite(computeTtc(0, 0))).toBe(false);
    expect(Number.isFinite(computeTtc(0, -4))).toBe(false);
    // Closing at zero gap = impact (0)
    expect(computeTtc(0, 10)).toBe(0);
    // Stopped car 30 m ahead at 15 m/s = exact 2.0 s
    expect(computeTtc(30, 15)).toBeCloseTo(2.0, 5);
  });

  it('2. Canonical computePathTtc covers all 5 path-geometry cases', () => {
    const ego = makeEgo({ s: 50, d: -1.75, v: 15, length: 4.5, width: 1.9 });

    // (a) Car directly alongside in adjacent lane -> null (no TTC threat)
    const alongside = makeActor({ s: 50, d: 1.75, v: 14 });
    expect(computePathTtc(ego, alongside)).toBeNull();

    // (a2) Slower car ahead in adjacent lane -> null (not in ego's path!)
    const adjAhead = makeActor({ s: 70, d: 1.75, v: 0 });
    expect(computePathTtc(ego, adjAhead)).toBeNull();

    // (b) Car ahead in ego lane moving away faster -> null
    const movingAway = makeActor({ s: 75, d: -1.75, v: 22 });
    expect(computePathTtc(ego, movingAway)).toBeNull();

    // (c) Stopped car directly ahead in path -> exact gap / v_ego
    const stopped = makeActor({ s: 84.5, d: -1.75, v: 0 });
    const expectedGap = 84.5 - 50 - (4.5 + 4.5) * 0.5; // 30.0 m
    expect(computePathTtc(ego, stopped)).toBeCloseTo(expectedGap / 15, 4);

    // (d) Sudden lane cut-in entering ego's path while closing -> valid finite TTC
    const cutIn = makeActor({ s: 69.5, d: -0.35, v: 5 });
    const cutInTtc = computePathTtc(ego, cutIn);
    expect(cutInTtc).not.toBeNull();
    expect(cutInTtc!).toBeCloseTo(15 / 10, 4);

    // (e) Actual impact / zero-gap closing crash -> 0
    const impact = makeActor({ s: 53.0, d: -1.75, v: 0 });
    expect(computePathTtc(ego, impact)).toBe(0);

    // (e2) Overlapping / zero-gap NOT closing -> null
    const overlapAway = makeActor({ s: 53.0, d: -1.75, v: 20 });
    expect(computePathTtc(ego, overlapAway)).toBeNull();
  });

  it('3. Realistic hydraulic actuator build-up keeps normal jerk bounded while emergency braking still stops fast', () => {
    // Match steady-state initial longitudinal acceleration (including aero drag) at v=18, th=0.4
    const initA = 0.4 * 5.5 - 0.0028 * 18 * 18;
    const gentleCar = makeEgo({ v: 18, throttle: 0.4, aLong: initA, prevALong: initA });
    let maxNormalJerk = 0;
    for (let i = 0; i < 90; i++) {
      stepBicycleVehicle(gentleCar, 0, -0.35, 0.85, FIXED_DT, 36);
      maxNormalJerk = Math.max(maxNormalJerk, Math.abs(gentleCar.jerk));
      expect(Number.isFinite(gentleCar.jerk)).toBe(true);
    }
    // Normal pedal transition stays physically realistic (far below instant 80 m/s³ spike)
    expect(maxNormalJerk).toBeLessThan(8.5);
    const gentleRmsJerk = Math.sqrt((gentleCar.normalJerkSqSum ?? 0) / Math.max(1, gentleCar.normalJerkTicks ?? 1));
    expect(gentleRmsJerk).toBeLessThan(6.5);

    // Emergency brake must still build full deceleration quickly and stop near theoretical distance
    const emerInitA = 0.3 * 5.5 - 0.0028 * 20 * 20;
    const emerCar = makeEgo({ v: 20, throttle: 0.3, aLong: emerInitA, prevALong: emerInitA });
    const theoretical = computeStoppingDistance(20, 0.85, 0.14).total;
    for (let i = 0; i < 240 && emerCar.v > 0.1; i++) {
      stepBicycleVehicle(emerCar, 0, -1.0, 0.85, FIXED_DT, 36, { emergencyBrake: true });
      expect(Number.isFinite(emerCar.jerk)).toBe(true);
    }
    expect(emerCar.v).toBeLessThanOrEqual(0.2);
    expect(emerCar.distance).toBeLessThan(theoretical * 1.28);

    // Normal vs emergency jerk buckets must be tracked separately
    expect(gentleCar.normalJerkTicks ?? 0).toBeGreaterThan(0);
    expect(emerCar.emergencyJerkTicks ?? 0).toBeGreaterThan(0);
  });

  it('4. Atlas decision object is unified with 2-decimal TTC boundary accuracy (1.34 / 1.35 / 1.36 s)', () => {
    const r134 = describeRuleDecision({
      gapM: 40,
      stopDistM: 25,
      ttcSec: 1.34,
      closingMs: 12,
      laneShift: false,
      chosenLane: 0,
      hasOcclusion: false,
      lowGrip: false,
    });
    expect(r134.action).toBe('BRAKE');
    expect(r134.label).toContain('1.34 s');
    expect(r134.label).toContain('1.35 s');
    expect(r134.label).not.toContain('1.4 s');
    expect(r134.activeRuleId).toBe('BRAKE');
    expect(r134.conditionText).toContain('1.35 s');
    expect(r134.explanationText).toBe(r134.label);

    const r135 = describeRuleDecision({
      gapM: 40,
      stopDistM: 25,
      ttcSec: 1.35,
      closingMs: 12,
      laneShift: false,
      chosenLane: 0,
      hasOcclusion: false,
      lowGrip: false,
    });
    expect(r135.action).toBe('YIELD');
    expect(r135.label).toContain('1.35 s');
    expect(r135.activeRuleId).toBe('YIELD');
    expect(r135.explanationText).toBe(r135.label);

    const r136 = describeRuleDecision({
      gapM: 40,
      stopDistM: 25,
      ttcSec: 1.36,
      closingMs: 12,
      laneShift: false,
      chosenLane: 0,
      hasOcclusion: false,
      lowGrip: false,
    });
    expect(r136.action).toBe('YIELD');
    expect(r136.label).toContain('1.36 s');
    expect(r136.activeRuleId).toBe('YIELD');

    // When TTC triggers BRAKE but closingMs <= 1.5, MUST NOT falsely blame gap!
    const ttcOnly = describeRuleDecision({
      gapM: 5,
      stopDistM: 30,
      ttcSec: 1.2,
      closingMs: 1.0,
      laneShift: false,
      chosenLane: 0,
      hasOcclusion: false,
      lowGrip: false,
    });
    expect(ttcOnly.action).toBe('BRAKE');
    expect(ttcOnly.label).toContain('1.20 s');
    expect(ttcOnly.label).not.toContain('Gap 5 m');

    // Circuit step numbering MUST be strictly sequential 1, 2, 3, 4 (no skipped step 3!)
    expect(ATLAS_CIRCUIT_STEPS.map((s) => s.num)).toEqual([1, 2, 3, 4]);
    expect(ATLAS_CIRCUIT_STEPS[0].label).toMatch(/^1\./);
    expect(ATLAS_CIRCUIT_STEPS[1].label).toMatch(/^2\./);
    expect(ATLAS_CIRCUIT_STEPS[2].label).toMatch(/^3\./);
    expect(ATLAS_CIRCUIT_STEPS[3].label).toMatch(/^4\./);
  });

  it('5. Canonical 200-road evaluation artifact is strictly disjoint from all training seeds', () => {
    expect(SHIPPED_EVAL_200.seedCount).toBe(200);
    expect(SHIPPED_EVAL_200.seeds.length).toBe(200);
    expect(SHIPPED_EVAL_200.trainEvalOverlapCount).toBe(0);

    const trainSet = new Set<number>([
      ...PPO_TRAIN_SEEDS.map((s) => s.seed),
      ...SHIPPED_NEAT_ARTIFACT.trainSeeds,
      ...SHIPPED_PPO_ARTIFACT.trainSeeds,
    ]);
    const smallEvalSet = new Set<number>(PPO_EVAL_SEEDS.map((s) => s.seed));
    for (const s of SHIPPED_EVAL_200.seeds) {
      expect(trainSet.has(s.seed)).toBe(false);
      expect(smallEvalSet.has(s.seed)).toBe(false);
    }

    // Atlas median min TTC must be physically realistic (not fake ~0.05 s) and normal jerk calm
    const mathNative = SHIPPED_EVAL_200.drivers.math.native!;
    expect(mathNative.medianMinTtc).not.toBeNull();
    expect(mathNative.medianMinTtc!).toBeGreaterThan(1.0);
    expect(mathNative.avgNormalRmsJerk!).toBeLessThan(3.5);
    expect(mathNative.avgEmergencyRmsJerk!).toBeGreaterThan(mathNative.avgNormalRmsJerk!);
    // Echo ships honestly locked (never a fake stand-in)
    expect(SHIPPED_EVAL_200.drivers.clone.shipped).toBe(false);
    expect(SHIPPED_EVAL_200.drivers.clone.native).toBeNull();
  });
});
