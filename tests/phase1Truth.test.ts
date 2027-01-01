import { describe, expect, it } from 'vitest';
import { ALL_MODULES } from '../src/academy/curriculum.ts';
import { shuffleQuizOptions } from '../src/academy/quizShuffle.ts';
import { renderModule1Bench } from '../src/academy/benches/module1Bench.ts';
import { renderModule2Bench } from '../src/academy/benches/module2Bench.ts';
import { renderModule3Bench } from '../src/academy/benches/module3Bench.ts';
import { renderModule4Bench } from '../src/academy/benches/module4Bench.ts';
import { renderModule5Bench } from '../src/academy/benches/module5Bench.ts';
import type { BenchState } from '../src/academy/benches/drawHelpers.ts';
import { makeClonePolicy } from '../src/ai/behavioralCloning.ts';
import { ppoActorPolicy } from '../src/ai/ppoPolicy.ts';
import { STARTER_NEAT_CHAMPION, makeNeatPolicy } from '../src/ai/starterChampion.ts';
import { getDirectorMessage } from '../src/core/directorRules.ts';
import { buildCollisionEvent, buildOffRoadEvent } from '../src/core/events.ts';
import { getCurrentJourneyStep } from '../src/core/journeySpine.ts';
import { computeChaiJerk } from '../src/core/physics.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { Kalman1D, OccupancyGrid } from '../src/core/sensorsKalman.ts';
import { POLICY_META, type VehicleState } from '../src/core/types.ts';
import { classifyFailureFromEvents, computeBenchmarkMaxSteps } from '../src/workers/benchmark.worker.ts';

function makeInitialBenchState(): BenchState {
  const rng = new Mulberry32(4042026);
  return {
    pidState: { integral: 0, prevError: 0 },
    pidSpeed: 48,
    pidTrace: [],
    rng,
    kalman: new Kalman1D(0, 14),
    histBins: new Float32Array(28),
    ringPos: Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2),
    ringVel: Array.from({ length: 24 }, () => 13.5),
    particles: Array.from({ length: 140 }, () => ({
      x: rng.range(0.18, 0.42),
      y: rng.range(0.32, 0.68),
      w: 1 / 140,
    })),
    truePosX: 0.25,
    marbleX: -1.6,
    marbleV: 0,
    ppX: 0.08,
    ppY: 0.5,
    ppYaw: 0,
    ppTrail: [],
    grid: new OccupancyGrid(16, 8),
    walls: new Set(['7,2', '7,3', '7,4', '7,5', '10,1', '10,2', '10,3']),
    extraCars: [],
    cellTouchedCount: 0,
  };
}

function makeMockCtx(): CanvasRenderingContext2D {
  const noop = () => {};
  const proxy = new Proxy(
    {
      canvas: { width: 640, height: 360 },
      measureText: (txt: string) => ({ width: txt.length * 7 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
    },
    {
      get(target, prop) {
        if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
        return noop;
      },
      set() {
        return true;
      },
    }
  );
  return proxy as unknown as CanvasRenderingContext2D;
}

function makeDummyEgo(overrides?: Partial<VehicleState>): VehicleState {
  return {
    id: 'ego-test',
    policy: 'clone',
    s: 10,
    d: 0,
    x: 10,
    y: 0,
    yaw: 0,
    v: 15,
    delta: 0,
    aLong: 0,
    aLat: 0,
    jerk: 0,
    prevALong: 0,
    wheelbase: 2.7,
    width: 1.9,
    length: 4.5,
    mu: 0.9,
    slipping: false,
    crashed: false,
    finished: false,
    distance: 0,
    minTtc: 5,
    maxJerk: 0,
    jerkSqSum: 0,
    ticks: 0,
    throttle: 0,
    stateLabel: 'CRUISE',
    rayDists: [1, 1, 1, 1, 1, 1, 1, 1, 1],
    rayAngles: [-0.6, -0.4, -0.2, -0.1, 0, 0.1, 0.2, 0.4, 0.6],
    rayTtc: [99, 99, 99, 99, 99, 99, 99, 99, 99],
    frontTtc: 5,
    shieldActive: false,
    mrmActive: false,
    score: 0,
    saliency: [0.1, 0.1, 0.1, 0.1, 0.2, 0.1, 0.1, 0.1, 0.1],
    counterfactual: '',
    latencyMs: { perception: 1, fusion: 1, planning: 1, control: 1 },
    skidTrail: [],
    ...overrides,
  };
}

describe('Phase 1 — Truth & Trust Verification', () => {
  it('Bug 1: exam step budget allows a safe 25 km/h driver to finish a 340 m road', () => {
    const steps = computeBenchmarkMaxSteps(340, 25);
    const seconds = steps / 60;
    const distanceCoveredAt25Kmh = (25 / 3.6) * seconds;
    expect(steps).toBeGreaterThanOrEqual(2850);
    expect(distanceCoveredAt25Kmh).toBeGreaterThanOrEqual(330);
    expect(classifyFailureFromEvents([], { crashed: false, finished: false, slipping: false, mu: 0.9 })).toBe('timeout');
    expect(classifyFailureFromEvents([], { crashed: false, finished: true, slipping: false, mu: 0.9 })).toBe('none');
  });

  it('Bug 2: failure cause comes from recorded terminal event, never dry-road slip or weather guess', () => {
    const dryWrongWay = buildCollisionEvent({
      id: 'e1',
      tick: 200,
      timeSec: 3.3,
      policy: 'math',
      actorKind: 'wrong-way-scooter',
      speedKmh: 70,
      preImpactTtc: 0.4,
      mu: 0.92,
      weather: 'dry',
      slipping: true,
      shieldActive: true,
      throttle: -1,
      frontGapM: 0.2,
    });
    expect(classifyFailureFromEvents([dryWrongWay], { crashed: true, finished: false, slipping: true, mu: 0.92 })).toBe('wrong-way');

    const truckHit = buildCollisionEvent({
      id: 'e2',
      tick: 300,
      timeSec: 5.0,
      policy: 'neat',
      actorKind: 'truck-stalled',
      speedKmh: 55,
      preImpactTtc: 0.3,
      mu: 0.48,
      weather: 'monsoon',
      slipping: true,
      shieldActive: false,
      throttle: -1,
      frontGapM: 0,
    });
    expect(classifyFailureFromEvents([truckHit], { crashed: true, finished: false, slipping: true, mu: 0.48 })).toBe('stalled-truck');

    const offRoad = buildOffRoadEvent({
      id: 'e3',
      tick: 150,
      timeSec: 2.5,
      policy: 'rl',
      lateralOffsetM: 8.5,
      halfWidthM: 7.0,
      speedKmh: 60,
      mu: 0.6,
      slipping: false,
    });
    expect(classifyFailureFromEvents([offRoad], { crashed: true, finished: false, slipping: false, mu: 0.6 })).toBe('off-road');
  });

  it('Bug 3 & A13: untrained fallbacks are never labeled as AI', () => {
    const ego = makeDummyEgo();
    const feats = new Float32Array([1, 1, 1, 1, 1, 0.5, 0, 0, 0.8]);
    const cfg = {
      seed: 1,
      corridorId: 'hyderabad-orr' as const,
      weather: 'dry' as const,
      mode: 'battle' as const,
      targetSpeedKmh: 72,
      durationMeters: 340,
      trafficCount: 10,
      laneCount: 4,
      laneWidth: 3.5,
      chaosRate: 0.1,
      sensorNoiseStd: 0.1,
      sensorDropoutRate: 0,
      latencyTicks: 2,
      activePolicies: ['clone'] as const,
    };

    const lockedClone = makeClonePolicy(null)(ego, feats, [], { ...cfg, activePolicies: ['clone'] }, 0);
    expect(lockedClone.stateLabel).toBe('LOCKED-RULES');
    expect(lockedClone.counterfactual).toMatch(/LOCKED/i);

    expect(STARTER_NEAT_CHAMPION.generation).toBe(0);
    const starterNeat = makeNeatPolicy(STARTER_NEAT_CHAMPION)(ego, feats, [], { ...cfg, activePolicies: ['neat'] }, 0);
    expect(starterNeat.counterfactual).toMatch(/NOT evolved/i);

    const riskRes = ppoActorPolicy(ego, feats, [], { ...cfg, activePolicies: ['rl'] }, 0);
    expect(riskRes.counterfactual).toMatch(/NOT trained PPO/i);
    expect(POLICY_META.rl.label).not.toMatch(/PPO-Style/i);

    // A13: Unit 4.7 bench must show Copy Driver as LOCKED and never run a random untrained MLP
    const state47 = makeInitialBenchState();
    const res47 = renderModule4Bench({
      unitId: '4.7',
      ctx: makeMockCtx(),
      w: 640,
      h: 360,
      t: 0.1,
      p: { chaos: 40, shield: 1 },
      state: state47,
      onParamChange: () => {},
      drawCarTop: () => {},
    });
    expect(res47.items.find((it) => it.k === 'Echo · Cloning')?.v).toBe('LOCKED');
    expect(state47.fourSim?.egos.map((e) => e.policy)).not.toContain('clone');
  });

  it('Bug 5: all 69 quiz checks are deterministically shuffled, length-balanced, and have feedback', () => {
    let total = 0;
    let longestOrTied = 0;
    let strictlyLongest = 0;
    const idxDist = [0, 0, 0, 0];

    for (const mod of ALL_MODULES) {
      for (const unit of mod.units) {
        const checks = unit.deepLesson?.checks ?? [];
        checks.forEach((ch, ci) => {
          total++;
          const seedKey = `${unit.id}-${ci}`;
          const sh1 = shuffleQuizOptions(ch.options, seedKey);
          const sh2 = shuffleQuizOptions(ch.options, seedKey);
          expect(sh1.map((o) => o.label)).toEqual(sh2.map((o) => o.label));

          const cIdx = sh1.findIndex((o) => o.isCorrect);
          expect(cIdx).toBeGreaterThanOrEqual(0);
          idxDist[cIdx]++;

          for (const opt of ch.options) {
            expect(opt.feedback.trim().length).toBeGreaterThan(0);
          }

          const lens = ch.options.map((o) => o.label.length);
          const cLen = ch.options.find((o) => o.isCorrect)!.label.length;
          const maxLen = Math.max(...lens);
          if (cLen === maxLen) {
            longestOrTied++;
            if (lens.filter((l) => l === maxLen).length === 1) strictlyLongest++;
          }
        });
      }
    }

    expect(total).toBe(69);
    expect(idxDist[3]).toBeGreaterThanOrEqual(5);
    for (const cnt of idxDist) {
      expect(cnt / total).toBeLessThan(0.4);
    }
    expect(strictlyLongest / total).toBeLessThan(0.25);
    expect(longestOrTied / total).toBeLessThan(0.4);
  });

  it('Bug 6 & 7: Director hides AI hints in manual mode and avoids "your driver" when untrained', () => {
    const step = getCurrentJourneyStep({
      completedUnits: [],
      missionStars: {},
      hasCloneModel: false,
      hasNeatChampion: false,
      hasPpoModel: false,
    });

    const manualTip = getDirectorMessage({
      route: '/play',
      currentStep: step,
      isFirstPlayVisit: true,
      manualMode: true,
    });
    expect(manualTip.text.toLowerCase()).not.toContain('blue car');
    expect(manualTip.text.toLowerCase()).not.toContain('sensor ray');

    const examMsg = getDirectorMessage({
      route: '/exam',
      currentStep: step,
      examSurvivalPct: 80,
      hasTrainedDriver: false,
    });
    expect(examMsg.text.toLowerCase()).not.toContain('your driver');
    expect(examMsg.text.toLowerCase()).not.toContain('your trained');
  });

  it('§12.1: all 35 academy units start with 0 goals met at their default control values', () => {
    const renderers = [
      renderModule1Bench,
      renderModule2Bench,
      renderModule3Bench,
      renderModule4Bench,
      renderModule5Bench,
    ];
    const ctx = makeMockCtx();
    let unitCount = 0;

    for (const mod of ALL_MODULES) {
      const renderFn = renderers[mod.num - 1];
      for (const unit of mod.units) {
        unitCount++;
        const params: Record<string, number> = {};
        for (const c of unit.controls) params[c.id] = c.defaultValue;
        const state = makeInitialBenchState();
        const res = renderFn({
          unitId: unit.id,
          ctx,
          w: 640,
          h: 360,
          t: 0.1,
          p: params,
          state,
          onParamChange: () => {},
          drawCarTop: () => {},
        });
        expect(res.goalsHit, `Unit ${unit.id} hit goal on first open: ${res.goalsHit.join(',')}`).toEqual([]);
      }
    }

    expect(unitCount).toBe(35);
  });

  it('§12.2, A14 & §14: honest Unit 5.7 copy, Unit 3.7 example label, and shared Unit 1.2 formula', () => {
    const u57 = ALL_MODULES[4].units.find((u) => u.id === '5.7')!;
    expect(u57.incident.toLowerCase()).not.toContain('without spilling a single drop');
    expect(u57.deepLesson?.whyItMatters.toLowerCase()).not.toContain('mastered');

    const res37 = renderModule3Bench({
      unitId: '3.7',
      ctx: makeMockCtx(),
      w: 640,
      h: 360,
      t: 0.1,
      p: { boxIn: 0, shieldOn: 1 },
      state: makeInitialBenchState(),
      onParamChange: () => {},
      drawCarTop: () => {},
    });
    const budgetItem = res37.items.find((it) => it.v.includes('1.2'));
    expect(budgetItem?.k.toLowerCase()).toContain('example');

    const jerk = computeChaiJerk(85, 5);
    expect(jerk.rampTimeSec).toBeCloseTo(1.18, 2);
    expect(jerk.spilled).toBe(true);
    const smoothJerk = computeChaiJerk(85, 10);
    expect(smoothJerk.spilled).toBe(false);
  });
});
