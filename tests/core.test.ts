import { describe, expect, it } from 'vitest';
import { Float32Mlp, makeClonePolicy, splitCloneDataset, type CloneSample } from '../src/ai/behavioralCloning.ts';
import { classicalMathPolicy } from '../src/ai/classicalController.ts';
import {
  cloneGenome,
  compatibilityDistance,
  createInnovationCounter,
  createMinimalGenome,
  crossoverGenomes,
  hasDirectedCycle,
  mutateAddConnection,
  mutateAddNode,
  mutateWeights,
  NeatSpeciator,
} from '../src/ai/neatEngine.ts';
import {
  HighwayPpoEnv,
  PPO_EVAL_SEEDS,
  PPO_TRAIN_SEEDS,
  evaluatePolicyOnSeeds,
} from '../src/ai/ppoSimEnv.ts';
import {
  computeClippedSurrogate,
  computeGae,
  DEFAULT_PPO_HYPERPARAMS,
  DEFAULT_PPO_REWARDS,
  gaussianLogProb,
  makeTrainedPpoPolicy,
  PpoTrainer,
  squashedGaussianLogProb,
} from '../src/ai/ppoTrainer.ts';
import { IMPLEMENTED_DIAGRAM_IDS } from '../src/academy/ConceptDiagrams.tsx';
import { ALL_MODULES } from '../src/academy/curriculum.ts';
import { getBenchLayout } from '../src/academy/benches/drawHelpers.ts';
import {
  createAdamVsGdState,
  ravineLoss,
  runLiveSaliencyAttribution,
  runMiniMlpOverfitExperiment,
  stepAdamVsGd,
} from '../src/academy/benches/realLabEngines.ts';
import { solveCameraLayout } from '../src/game/cameraLayout.ts';
import { buildBackupPayload, MAX_BACKUP_BYTES, parseAndValidateBackup, serializeBackup } from '../src/storage/backupCodec.ts';
import { decodePassport, encodePassport, saveVault, validateRecordedSession } from '../src/storage/localVault.ts';
import { ACRONYM_REGISTRY } from '../src/ui/acronymRegistry.ts';
import { POLICY_META } from '../src/core/types.ts';
import { makeNeatPolicy, STARTER_NEAT_CHAMPION } from '../src/ai/starterChampion.ts';
import { ppoActorPolicy } from '../src/ai/ppoPolicy.ts';
import { runCounterfactualComparison } from '../src/core/counterfactual.ts';
import { DECISION_BUFFER_CAPACITY, DecisionRecorder } from '../src/core/decisionRecorder.ts';
import {
  decodeScenarioUrlToken,
  encodeScenarioUrlToken,
  makeDefaultScenario,
  MAX_SCENARIO_URL_BYTES,
  validateCustomScenario,
} from '../src/core/scenarioForge.ts';
import { PerceptionFusionTracker } from '../src/core/perception/fusionTracker.ts';
import { buildObservationV1 } from '../src/core/perception/observationAdapter.ts';
import { sampleSensorSuite, type PerceptionQualityMode } from '../src/core/perception/sensors.ts';
import { buildWorldModelSnapshot } from '../src/core/perception/worldModel.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { Quadtree, bruteForceRadius, bruteForceRaycast } from '../src/core/quadtree.ts';
import { Kalman1D } from '../src/core/sensorsKalman.ts';
import { HighwaySimulation } from '../src/core/simulation.ts';
import { nextDynamicSeed } from '../src/core/scenarios.ts';
import { wilsonInterval95 } from '../src/core/stats.ts';
import { buildRevisionQueue, computeSkillMastery, SKILL_DEFINITIONS } from '../src/storage/masteryTracker.ts';
import { buildSafetyCaseReportHtml } from '../src/utils/safetyCaseReport.ts';
import { parseTelemetryCsv, serializeTelemetryCsv, type TelemetryRow } from '../src/utils/csvCodec.ts';
import { decodeReplayParams, encodeReplayParams } from '../src/utils/urlCodec.ts';

describe('DriverNotFound Core & AI Invariants', () => {
  it('1. Determinism: identical Mulberry32 seeds yield bit-identical (x, y, yaw, v) after 600 steps', () => {
    const cfg = {
      seed: 4042026,
      corridorId: 'hyderabad-orr' as const,
      weather: 'wet' as const,
      mode: 'battle' as const,
      targetSpeedKmh: 82,
      durationMeters: 800,
      trafficCount: 16,
      laneCount: 4,
      laneWidth: 3.6,
      chaosRate: 0.35,
      sensorNoiseStd: 0.22,
      sensorDropoutRate: 0.05,
      latencyTicks: 4,
      activePolicies: ['math' as const, 'neat' as const, 'rl' as const],
    };
    const policies = {
      math: classicalMathPolicy,
      neat: makeNeatPolicy(STARTER_NEAT_CHAMPION),
      rl: ppoActorPolicy,
    };
    const simA = new HighwaySimulation(cfg, policies);
    const simB = new HighwaySimulation(cfg, policies);

    for (let i = 0; i < 600; i++) {
      simA.step();
      simB.step();
    }

    for (let idx = 0; idx < simA.egos.length; idx++) {
      expect(simA.egos[idx].x).toBe(simB.egos[idx].x);
      expect(simA.egos[idx].y).toBe(simB.egos[idx].y);
      expect(simA.egos[idx].yaw).toBe(simB.egos[idx].yaw);
      expect(simA.egos[idx].v).toBe(simB.egos[idx].v);
    }
  });

  it('2. Quadtree Parity: radius and raycast queries match brute-force O(N²) identically', () => {
    const rng = new Mulberry32(9911);
    const items = Array.from({ length: 180 }, (_, i) => ({
      id: `item-${i}`,
      x: rng.range(-180, 180),
      y: rng.range(-180, 180),
      radius: rng.range(1, 4.5),
    }));
    const qt = new Quadtree({ x: 0, y: 0, halfW: 200, halfH: 200 }, 5, 8);
    for (const it of items) qt.insert(it);

    for (let q = 0; q < 25; q++) {
      const cx = rng.range(-120, 120);
      const cy = rng.range(-120, 120);
      const rad = rng.range(15, 55);
      const qtIds = qt.queryRadius(cx, cy, rad).map((x) => x.id).sort();
      const bfIds = bruteForceRadius(items, cx, cy, rad).map((x) => x.id).sort();
      expect(qtIds).toEqual(bfIds);

      const ang = rng.range(-Math.PI, Math.PI);
      const maxD = 120;
      const qr = qt.raycast(cx, cy, ang, maxD);
      const br = bruteForceRaycast(items, cx, cy, ang, maxD);
      expect(qr.hit?.id ?? null).toBe(br.hit?.id ?? null);
      expect(qr.dist).toBeCloseTo(br.dist, 6);
    }
  });

  it('3. NEAT Acyclicity: 500 consecutive add-node/add-edge mutations never create a directed cycle', () => {
    const rng = new Mulberry32(77331);
    const counter = createInnovationCounter();
    const g = createMinimalGenome(9, 2, rng, counter, 'acyclic-test');
    expect(hasDirectedCycle(g)).toBe(false);

    for (let i = 0; i < 500; i++) {
      if (i % 2 === 0) mutateAddConnection(g, rng, counter);
      else mutateAddNode(g, rng, counter);
      expect(hasDirectedCycle(g)).toBe(false);
    }
    expect(hasDirectedCycle(STARTER_NEAT_CHAMPION)).toBe(false);
  });

  it('4. Kalman Filter Verification: filtered obstacle MSE is strictly lower than raw noisy observation MSE', () => {
    const rng = new Mulberry32(202612);
    const kf = new Kalman1D(0, 18);
    const dt = 1 / 60;
    const noiseStd = 1.8;
    let rawSe = 0;
    let kfSe = 0;
    let pos = 0;
    const vTrue = 18;

    for (let i = 0; i < 400; i++) {
      pos += vTrue * dt;
      const meas = pos + rng.gaussian(0, noiseStd);
      kf.predict(dt, 0.4);
      kf.update(meas, noiseStd * noiseStd);
      if (i >= 20) {
        rawSe += (meas - pos) ** 2;
        kfSe += (kf.x - pos) ** 2;
      }
    }
    const rawMse = rawSe / 380;
    const kfMse = kfSe / 380;
    expect(kfMse).toBeLessThan(rawMse);
    expect(kfMse).toBeLessThan(rawMse * 0.5);
  });

  it('5. Backprop & Adam Convergence: Float32Array MLP substantially lowers MSE loss on driving dataset', () => {
    const rng = new Mulberry32(5150);
    const data: CloneSample[] = [];
    for (let i = 0; i < 48; i++) {
      const f = [
        rng.range(0.2, 1),
        rng.range(0.2, 1),
        rng.range(0.2, 1),
        rng.range(0.2, 1),
        rng.range(0.2, 1),
        rng.range(0.2, 0.9),
        rng.range(-0.8, 0.8),
        rng.range(-0.5, 0.5),
        rng.range(0.4, 1.0),
      ];
      data.push({
        features: f,
        steer: Math.max(-1, Math.min(1, -f[6] * 0.65 + (f[3] - f[1]) * 0.45)),
        throttle: Math.max(-1, Math.min(1, f[2] < 0.4 ? -0.7 : 0.45)),
      });
    }
    const mlp = new Float32Mlp(9, 12, 2, rng);
    const lossStart = mlp.trainEpoch(data, 0.025, 1e-4);
    let lossEnd = lossStart;
    for (let ep = 0; ep < 60; ep++) {
      lossEnd = mlp.trainEpoch(data, 0.025, 1e-4);
    }
    expect(lossEnd).toBeLessThan(lossStart * 0.25);
  });

  it('6. CSV & URL Codec Round-Trip: exported CSV and shareable URL params round-trip cleanly', () => {
    const rows: TelemetryRow[] = [
      { timeSec: 0.1, policy: 'math', x: 12.5, y: -1.2, speedKmh: 72.4, steerDeg: 3.1, aLong: 0.4, aLat: 0.2, jerk: 1.5, ttc: 4.2, mu: 0.92, state: 'CRUISE' },
      { timeSec: 0.2, policy: 'neat', x: 14.2, y: 0.8, speedKmh: 68.0, steerDeg: -4.5, aLong: -2.1, aLat: 0.6, jerk: 3.4, ttc: 1.9, mu: 0.38, state: 'DODGE,L' },
    ];
    const csv = serializeTelemetryCsv(rows);
    const parsed = parseTelemetryCsv(csv);
    expect(parsed).toEqual(rows);

    const qs = encodeReplayParams({
      seed: 404999,
      mode: 'battle',
      preset: 'mumbai-sea-link',
      weather: 'monsoon',
      focus: 'neat',
      lens: 'engineer',
    });
    const decoded = decodeReplayParams(qs);
    expect(decoded).toEqual({
      seed: 404999,
      mode: 'battle',
      preset: 'mumbai-sea-link',
      weather: 'monsoon',
      focus: 'neat',
      lens: 'engineer',
    });
  });

  it('7. Physics & Indian Chaos Stability: 1,000 high-chaos steps (μ=0.38) produce zero NaN or Infinity', () => {
    const sim = new HighwaySimulation(
      {
        seed: 909909,
        corridorId: 'nh-909',
        weather: 'monsoon',
        mode: 'battle',
        targetSpeedKmh: 92,
        durationMeters: 1600,
        trafficCount: 28,
        laneCount: 4,
        laneWidth: 3.5,
        chaosRate: 0.95,
        sensorNoiseStd: 0.85,
        sensorDropoutRate: 0.2,
        latencyTicks: 8,
        activePolicies: ['math', 'neat', 'rl'],
      },
      {
        math: classicalMathPolicy,
        neat: makeNeatPolicy(STARTER_NEAT_CHAMPION),
        rl: ppoActorPolicy,
      }
    );

    for (let i = 0; i < 1000; i++) {
      if (i % 120 === 0) sim.injectChaos('stalled-car');
      if (i % 150 === 0) sim.injectChaos('auto-cutin');
      if (i % 180 === 0) sim.injectChaos('wrong-way');
      if (i % 200 === 0) sim.injectChaos('puddle');
      sim.step();
      for (const e of sim.egos) {
        expect(Number.isFinite(e.x)).toBe(true);
        expect(Number.isFinite(e.y)).toBe(true);
        expect(Number.isFinite(e.yaw)).toBe(true);
        expect(Number.isFinite(e.v)).toBe(true);
        expect(Number.isFinite(e.jerk)).toBe(true);
        expect(Number.isFinite(e.aLong)).toBe(true);
        expect(Number.isFinite(e.aLat)).toBe(true);
      }
    }
  });

  it('8. Causal Events: emits real collision and off-road events with non-NaN telemetry', () => {
    // Collision scenario: inject a stalled truck straight ahead of a manual vehicle holding gas
    const colSim = new HighwaySimulation({
      seed: 12345,
      corridorId: 'hyderabad-orr',
      weather: 'wet',
      mode: 'manual',
      targetSpeedKmh: 80,
      durationMeters: 600,
      trafficCount: 4,
      laneCount: 4,
      laneWidth: 3.6,
      chaosRate: 0,
      sensorNoiseStd: 0.1,
      sensorDropoutRate: 0,
      latencyTicks: 2,
      activePolicies: ['manual'],
    });
    const ego = colSim.egos[0];
    colSim.injectChaos('stalled-car', ego.s + 14, 2);
    // Align truck directly in ego lane for guaranteed deterministic contact
    const truck = colSim.actors[colSim.actors.length - 1];
    truck.d = ego.d;
    truck.x = ego.x + 14 * Math.cos(ego.yaw);
    truck.y = ego.y + 14 * Math.sin(ego.yaw);

    for (let i = 0; i < 240; i++) {
      colSim.step({ steer: 0, throttle: 0.8 });
      if (colSim.egos[0].crashed) break;
    }
    const colEvt = colSim.events.find((e) => e.kind === 'collision');
    expect(colEvt).toBeDefined();
    expect(colEvt!.severity).toBe('critical');
    expect(colEvt!.whatHappened.length).toBeGreaterThan(10);
    expect(colEvt!.whyItHappened.length).toBeGreaterThan(10);
    expect(colEvt!.linkedUnitPath).toContain('/academy/');
    expect(Number.isFinite(colEvt!.timeSec)).toBe(true);

    // Off-road scenario: steer sharply right until crossing kerb
    const offSim = new HighwaySimulation({
      seed: 54321,
      corridorId: 'indore-corridor',
      weather: 'dry',
      mode: 'manual',
      targetSpeedKmh: 70,
      durationMeters: 600,
      trafficCount: 2,
      laneCount: 3,
      laneWidth: 3.6,
      chaosRate: 0,
      sensorNoiseStd: 0.1,
      sensorDropoutRate: 0,
      latencyTicks: 2,
      activePolicies: ['manual'],
    });
    for (let i = 0; i < 300; i++) {
      offSim.step({ steer: 1.0, throttle: 0.5 });
      if (offSim.egos[0].crashed) break;
    }
    const offEvt = offSim.events.find((e) => e.kind === 'off-road');
    expect(offEvt).toBeDefined();
    expect(offEvt!.kind).toBe('off-road');
    expect(offEvt!.keyMetricLabel).toBe('Lateral Offset');
    expect(Number.isFinite(offEvt!.timeSec)).toBe(true);
  });

  it('9. Dynamic Traffic Variety: distinct deterministic seeds produce genuinely different actor layouts', () => {
    const seedA = 10401;
    const seedB = nextDynamicSeed(seedA, 2);
    expect(seedB).not.toBe(seedA);

    const make = (seed: number) =>
      new HighwaySimulation({
        seed,
        corridorId: 'bengaluru-orr',
        weather: 'dry',
        mode: 'campaign',
        targetSpeedKmh: 72,
        durationMeters: 700,
        trafficCount: 18,
        laneCount: 4,
        laneWidth: 3.4,
        chaosRate: 0.3,
        sensorNoiseStd: 0.12,
        sensorDropoutRate: 0.01,
        latencyTicks: 4,
        activePolicies: ['math'],
      });

    const simA1 = make(seedA);
    const simA2 = make(seedA);
    const simB = make(seedB);

    // Same seed is bit-identical
    expect(simA1.actors.map((a) => [a.kind, a.s, a.lane])).toEqual(
      simA2.actors.map((a) => [a.kind, a.s, a.lane])
    );

    // Different dynamic seed differs meaningfully
    const diffCount = simA1.actors.filter(
      (a, idx) => a.kind !== simB.actors[idx]?.kind || Math.abs(a.s - (simB.actors[idx]?.s ?? 0)) > 1
    ).length;
    expect(diffCount).toBeGreaterThan(5);
  });

  it('10. Endless Corridor Mode: continues past durationMeters and recycles traffic cleanly', () => {
    const sim = new HighwaySimulation(
      {
        seed: 778899,
        corridorId: 'hyderabad-orr',
        weather: 'dry',
        mode: 'battle',
        targetSpeedKmh: 95,
        durationMeters: 300,
        trafficCount: 12,
        laneCount: 4,
        laneWidth: 3.6,
        chaosRate: 0.05,
        sensorNoiseStd: 0.1,
        sensorDropoutRate: 0,
        latencyTicks: 2,
        activePolicies: ['math'],
        endless: true,
      },
      { math: classicalMathPolicy }
    );

    // Drive ~22 seconds at ~20+ m/s to cross 300 m durationMeters easily
    for (let i = 0; i < 1320; i++) {
      sim.step();
      if (sim.egos[0].crashed) break;
    }

    const ego = sim.egos[0];
    expect(ego.crashed).toBe(false);
    expect(ego.finished).toBe(false);
    expect(sim.isFinished).toBe(false);
    expect(ego.s).toBeGreaterThan(300);
    // All actors recycled ahead of far rear window
    const farBehind = sim.actors.filter((a) => a.s < ego.s - 120).length;
    expect(farBehind).toBe(0);
    expect(Number.isFinite(ego.x)).toBe(true);
    expect(Number.isFinite(ego.y)).toBe(true);
  });

  it('11. Clone Lab 80/20 Split: disjoint train/val sets with zero mirror leakage and lower finite loss', () => {
    const rng = new Mulberry32(40477);
    const data: CloneSample[] = Array.from({ length: 64 }, () => {
      const f0 = rng.range(0.35, 1.0);
      const f1 = rng.range(0.25, 1.0);
      const f2 = rng.range(0.18, 1.0);
      const f3 = rng.range(0.25, 1.0);
      const f4 = rng.range(0.35, 1.0);
      const v = rng.range(0.25, 0.9);
      const lat = rng.range(-0.65, 0.65);
      const head = rng.range(-0.35, 0.35);
      const mu = rng.range(0.45, 0.95);
      const dodge = f2 < 0.65 ? (f3 + f4 - f0 - f1) * 0.45 : 0;
      const steer = Math.max(-1, Math.min(1, dodge - lat * 0.45 - head * 0.7));
      const throttle = Math.max(-1, Math.min(1, f2 < 0.32 ? -0.85 : (0.72 - v) * 1.4));
      return { features: [f0, f1, f2, f3, f4, v, lat, head, mu], steer, throttle };
    });

    const split = splitCloneDataset(data, 404123, 0.2, true);
    expect(split.trainBase.length + split.valBase.length).toBe(64);
    expect(split.valBase.length).toBe(13);
    expect(split.trainAugmented.length).toBe(split.trainBase.length * 2);

    // Ensure train/val index sets are completely disjoint
    const valIdxSet = new Set(split.valIndices);
    for (const ti of split.trainIndices) {
      expect(valIdxSet.has(ti)).toBe(false);
    }

    // Ensure mirrored copies of validation samples never appear inside trainAugmented
    const trainKeySet = new Set(split.trainAugmented.map((s) => s.features.join(',')));
    for (const vs of split.valBase) {
      expect(trainKeySet.has(vs.features.join(','))).toBe(false);
      expect(trainKeySet.has(Float32Mlp.mirrorSample(vs).features.join(','))).toBe(false);
    }

    const mlp = new Float32Mlp(9, 12, 2, new Mulberry32(404123));
    const initTrain = mlp.trainEpoch(split.trainAugmented, 0.025, 1e-4);
    const initVal = mlp.evaluateLoss(split.valBase);
    let endTrain = initTrain;
    let endVal = initVal;
    for (let ep = 0; ep < 39; ep++) {
      endTrain = mlp.trainEpoch(split.trainAugmented, 0.025, 1e-4);
      endVal = mlp.evaluateLoss(split.valBase);
    }
    expect(Number.isFinite(endTrain)).toBe(true);
    expect(Number.isFinite(endVal)).toBe(true);
    expect(endTrain).toBeLessThan(initTrain);
    expect(endVal).toBeLessThan(initVal);
  });

  it('12. NEAT Multi-Generation Evolution: stays strictly acyclic with finite fitness scores', () => {
    const rng = new Mulberry32(99001);
    const counter = createInnovationCounter();
    let pop = Array.from({ length: 8 }, (_, i) => {
      const g = createMinimalGenome(9, 2, rng, counter, `e-0-${i}`);
      mutateWeights(g, rng, 0.85, 0.45);
      return g;
    });

    for (let gen = 1; gen <= 3; gen++) {
      for (const g of pop) {
        const sim = new HighwaySimulation(
          {
            seed: 5500 + gen * 11,
            corridorId: 'sector-09',
            weather: 'dry',
            mode: 'benchmark',
            targetSpeedKmh: 70,
            durationMeters: 220,
            trafficCount: 6,
            laneCount: 3,
            laneWidth: 3.5,
            chaosRate: 0.15,
            sensorNoiseStd: 0.1,
            sensorDropoutRate: 0,
            latencyTicks: 2,
            activePolicies: ['neat'],
          },
          { neat: makeNeatPolicy(g) }
        );
        for (let t = 0; t < 180 && !sim.isFinished; t++) sim.step();
        const ego = sim.egos[0];
        g.fitness = ego.s + ego.score * 0.25 - (ego.crashed ? 85 : 0);
        expect(Number.isFinite(g.fitness)).toBe(true);
        expect(hasDirectedCycle(g)).toBe(false);
      }
      pop.sort((a, b) => b.fitness - a.fitness);
      expect(compatibilityDistance(pop[0], pop[0])).toBe(0);
      const nextPop = [cloneGenome(pop[0]), cloneGenome(pop[1])];
      while (nextPop.length < pop.length) {
        const child = crossoverGenomes(pop[0], pop[1], rng, `e-${gen}-${nextPop.length}`);
        mutateWeights(child, rng, 0.8, 0.3);
        mutateAddConnection(child, rng, counter);
        mutateAddNode(child, rng, counter);
        expect(hasDirectedCycle(child)).toBe(false);
        nextPop.push(child);
      }
      pop = nextPop;
    }
  });

  it('13. Honest Policy Metadata & Real Perturbation Saliency: normalized finite arrays across all AI brains', () => {
    // Verify canonical Option A RL labelling (no legacy Reward (PPO) string)
    expect(POLICY_META.rl.shortLabel).toBe('Nova');
    expect(POLICY_META.rl.label).toContain('PPO Reinforcement Learning');

    const sim = new HighwaySimulation(
      {
        seed: 202699,
        corridorId: 'hyderabad-orr',
        weather: 'wet',
        mode: 'battle',
        targetSpeedKmh: 80,
        durationMeters: 500,
        trafficCount: 12,
        laneCount: 4,
        laneWidth: 3.6,
        chaosRate: 0.25,
        sensorNoiseStd: 0.15,
        sensorDropoutRate: 0.02,
        latencyTicks: 3,
        activePolicies: ['math', 'neat', 'clone', 'rl'],
      },
      {
        math: classicalMathPolicy,
        neat: makeNeatPolicy(STARTER_NEAT_CHAMPION),
        clone: makeClonePolicy(new Float32Mlp(9, 8, 2, new Mulberry32(77))),
        rl: ppoActorPolicy,
      }
    );

    for (let i = 0; i < 40; i++) sim.step();

    for (const ego of sim.egos) {
      expect(ego.saliency.length).toBe(9);
      let sum = 0;
      for (const w of ego.saliency) {
        expect(Number.isFinite(w)).toBe(true);
        expect(w).toBeGreaterThanOrEqual(0);
        sum += w;
      }
      expect(sum).toBeGreaterThan(0.95);
      expect(sum).toBeLessThan(1.05);
    }
  });

  it('14. Complete 35/35 Curriculum Integrity: all units have clean KaTeX formulas and full deepLesson pedagogy', () => {
    const allUnits = ALL_MODULES.flatMap((m) => m.units);
    expect(allUnits.length).toBe(35);

    for (const u of allUnits) {
      expect(u.mathFormula.trim().length).toBeGreaterThan(4);
      // Zero raw JS/computer operators leaked into math formulas
      expect(u.mathFormula).not.toContain('&&');
      expect(u.mathFormula).not.toContain('!=');
      expect(u.mathFormula).not.toContain('<=');
      expect(u.mathFormula).not.toContain('>=');
      expect(u.mathFormula).not.toMatch(/\?.*:/);

      // ALL 35 units carry complete beginner-to-advanced deepLesson pedagogy
      expect(u.deepLesson, `Missing deepLesson on Unit ${u.id}`).toBeDefined();
      const dl = u.deepLesson!;
      expect(dl.workedExamples.length).toBeGreaterThanOrEqual(1);
      expect(dl.formula.symbols.length).toBeGreaterThanOrEqual(2);
      expect(dl.checks.length).toBeGreaterThanOrEqual(1);
      for (const ch of dl.checks) {
        expect(ch.options.length).toBeGreaterThanOrEqual(2);
        for (const opt of ch.options) {
          expect(opt.feedback.trim().length).toBeGreaterThan(8);
        }
      }
    }
  });

  it('15. Bench Fidelity Coverage: all 35 units declare an explicit valid benchFidelity classification', () => {
    const valid = new Set(['real-algorithm', 'simplified-model', 'illustration']);
    const allUnits = ALL_MODULES.flatMap((m) => m.units);
    expect(allUnits.length).toBe(35);
    for (const u of allUnits) {
      expect(valid.has(u.benchFidelity ?? ''), `Invalid benchFidelity on Unit ${u.id}: ${u.benchFidelity}`).toBe(true);
    }
  });

  it('16. Sprint 4 Real Lab Engines: bias-corrected Adam, live 80/20 mini-MLP, and shortcut saliency attribution', () => {
    // 4.2 True bias-corrected Adam strictly reduces ravine loss with zero NaN
    const st = createAdamVsGdState();
    const startLoss = ravineLoss(st.adamX, st.adamY);
    for (let i = 0; i < 60; i++) stepAdamVsGd(st, 0.14, 0.9, 0.999, 1e-8);
    const endLoss = ravineLoss(st.adamX, st.adamY);
    expect(Number.isFinite(endLoss)).toBe(true);
    expect(endLoss).toBeLessThan(startLoss * 0.2);

    // 4.3 Live mini-MLP overfitting experiment produces finite disjoint curves
    const ov = runMiniMlpOverfitExperiment(35, 6, 12);
    expect(ov.trainCount + ov.valCount).toBe(42);
    expect(ov.trainCurve.length).toBe(35);
    expect(ov.valCurve.length).toBe(35);
    expect(Number.isFinite(ov.trainFinal)).toBe(true);
    expect(Number.isFinite(ov.valFinal)).toBe(true);

    // 5.1 Live perturbation saliency exposes flawed curvature shortcut bot
    const honest = runLiveSaliencyAttribution(-0.5, false, 0.22);
    const shortcut = runLiveSaliencyAttribution(-0.5, true, 0.22);
    const sumH = honest.weights.reduce((a, b) => a + b, 0);
    const sumS = shortcut.weights.reduce((a, b) => a + b, 0);
    expect(sumH).toBeCloseTo(1.0, 2);
    expect(sumS).toBeCloseTo(1.0, 2);
    expect(shortcut.topLabel).toBe('Road Bend');
    expect(shortcut.topPct).toBeGreaterThanOrEqual(75);
    expect(honest.topLabel).not.toBe('Road Bend');
  });

  it('17. Progress Passport Round-Trip: encodes and decodes all 35 units and mission stars cleanly', () => {
    const allIds = ALL_MODULES.flatMap((m) => m.units.map((u) => u.id));
    expect(allIds.length).toBe(35);
    const stars = { m1: 3, m2: 2, m10: 3 };
    const token = encodePassport({
      completedUnits: allIds,
      missionStars: stars,
      learnerName: 'Test Pilot',
      cloneModel: null,
      neatChampion: null,
      ppoModel: null,
      recordedSessions: [],
      customScenarios: [],
      notebookEntries: [],
      dailyBestScore: 420,
      dailyBestDate: '2026-12-30',
      lens: 'plain',
      muted: false,
      updatedAt: '2026-12-30T00:00:00.000Z',
    });
    expect(token.startsWith('DNF1:')).toBe(true);
    const decoded = decodePassport(token);
    expect(decoded).not.toBeNull();
    expect(decoded!.completedUnits).toEqual(allIds);
    expect(decoded!.missionStars).toEqual(stars);
    expect(decoded!.dailyBestScore).toBe(420);
    expect(decoded!.learnerName).toBe('Test Pilot');
  });

  it('18. Zero Fallback Diagrams: every referenced animatedDiagramId is explicitly implemented in ConceptDiagrams.tsx', () => {
    const implemented = new Set<string>(IMPLEMENTED_DIAGRAM_IDS);
    const allUnits = ALL_MODULES.flatMap((m) => m.units);
    const referenced = new Set(
      allUnits.map((u) => u.deepLesson?.animatedDiagramId).filter((id): id is string => Boolean(id))
    );
    expect(referenced.size).toBeGreaterThanOrEqual(20);
    for (const id of referenced) {
      expect(implemented.has(id), `Missing diagram case '${id}' in ConceptDiagrams.tsx`).toBe(true);
    }
  });

  it('19. Complete Formula Symbols & Acronym Registry: all 35 units declare >= 3 symbols with units and TTC!=TTL', () => {
    const allUnits = ALL_MODULES.flatMap((m) => m.units);
    for (const u of allUnits) {
      const syms = u.deepLesson?.formula.symbols ?? [];
      expect(syms.length, `Unit ${u.id} should document at least 3 symbols`).toBeGreaterThanOrEqual(3);
      for (const s of syms) {
        expect(s.symbolLatex.trim().length).toBeGreaterThan(0);
        expect(s.unit.trim().length).toBeGreaterThan(0);
      }
    }
    expect(ACRONYM_REGISTRY.TTC.fullName).toBe('Time-to-Collision');
    expect(ACRONYM_REGISTRY.TTC.confusion).toContain('TTL');
    expect(ACRONYM_REGISTRY.LHT.fullName).toBe('Left-Hand Traffic');
    for (const key of ['PID', 'ICR', 'EKF', 'ESS', 'IDM', 'MOBIL', 'FSM', 'BFS', 'DFS', 'DAG', 'MLP', 'MSE', 'RMSE', 'DAgger', 'NEAT', 'PPO', 'RL', 'XAI', 'ODD', 'SOTIF', 'MRM', 'IMU', 'GNSS', 'CDF', 'CSV', 'URL']) {
      expect(ACRONYM_REGISTRY[key], `Missing acronym ${key}`).toBeDefined();
    }
  });

  it('20. Unit 4.3 Independent Controls: hiddenSize, L2, and mirroring vary independently', () => {
    const base = runMiniMlpOverfitExperiment(30, 0, 8, false);
    const withL2 = runMiniMlpOverfitExperiment(30, 8, 8, false);
    const withMirror = runMiniMlpOverfitExperiment(30, 0, 8, true);
    const withBiggerNet = runMiniMlpOverfitExperiment(30, 0, 20, false);

    expect(base.mirrorOn).toBe(false);
    expect(base.l2Decay).toBe(0);
    expect(withL2.mirrorOn).toBe(false);
    expect(withL2.l2Decay).toBeGreaterThan(0);
    expect(withMirror.mirrorOn).toBe(true);
    expect(withMirror.l2Decay).toBe(0);
    expect(withBiggerNet.key).not.toBe(base.key);
    expect(withMirror.trainFinal).not.toBe(base.trainFinal);
    expect(withL2.trainFinal).not.toBe(base.trainFinal);
  });

  it('21. Full .dnf Backup Codec: validates round-trips and safely rejects malformed/oversized payloads', () => {
    const payload = buildBackupPayload({
      completedUnits: ['1.1', '1.2', '4.3'],
      missionStars: { m1: 3, m4: 2 },
      learnerName: 'Ananya',
      cloneModel: new Float32Mlp(9, 8, 2, new Mulberry32(123)).serialize(),
      neatChampion: STARTER_NEAT_CHAMPION,
      ppoModel: null,
      recordedSessions: [],
      customScenarios: [],
      notebookEntries: [],
      dailyBestScore: 512,
      dailyBestDate: '2026-12-30',
      lens: 'engineer',
      muted: true,
      updatedAt: '2026-12-30T00:00:00.000Z',
    });
    const ok = parseAndValidateBackup(serializeBackup(payload));
    expect(ok.valid).toBe(true);
    if (ok.valid) {
      expect(ok.summary.unitsCount).toBe(3);
      expect(ok.summary.starsTotal).toBe(5);
      expect(ok.summary.hasClone).toBe(true);
      expect(ok.summary.hasNeat).toBe(true);
    }

    expect(parseAndValidateBackup('{not json').valid).toBe(false);
    expect(parseAndValidateBackup(JSON.stringify({ format: 'wrong', schemaVersion: 2 })).valid).toBe(false);
    expect(parseAndValidateBackup(JSON.stringify({ ...payload, schemaVersion: 99 })).valid).toBe(false);

    const corrupt = JSON.parse(serializeBackup(payload));
    corrupt.progress.cloneModel.w1[0] = 'NaN-hack';
    expect(parseAndValidateBackup(JSON.stringify(corrupt)).valid).toBe(false);

    const oversized = ' '.repeat(MAX_BACKUP_BYTES + 16);
    expect(parseAndValidateBackup(oversized).valid).toBe(false);
  });

  it('22. Responsive Canvas & Camera Solver: road fits cleanly across 320px to 2560px with zero NaN', () => {
    const viewports = [
      { w: 320, h: 568, expectStack: true },
      { w: 375, h: 812, expectStack: true },
      { w: 844, h: 390, expectStack: false },
      { w: 768, h: 1024, expectStack: false },
      { w: 1440, h: 900, expectStack: false },
      { w: 2560, h: 1440, expectStack: false },
    ];
    for (const vp of viewports) {
      const bl = getBenchLayout(vp.w, vp.h);
      expect(bl.stackVertically).toBe(vp.expectStack);
      expect(bl.pad).toBeGreaterThan(0);
      expect(bl.fontScale).toBeGreaterThan(0);

      const cam = solveCameraLayout({
        width: vp.w,
        height: vp.h,
        halfRoadWidthMeters: 7.2, // 4-lane Indian highway
        showTouchPedals: vp.w < 600,
      });
      expect(Number.isFinite(cam.scale)).toBe(true);
      expect(cam.scale).toBeGreaterThan(0);
      expect(Number.isFinite(cam.egoScreenY)).toBe(true);
      expect(cam.egoScreenY).toBeGreaterThan(0);
      expect(cam.egoScreenY).toBeLessThan(vp.h);
      // Road + shoulders fit inside viewport width on all standard widths
      const roadPx = 7.2 * 2 * cam.scale;
      expect(roadPx).toBeLessThanOrEqual(vp.w);
    }
  });

  it('23. Phase B Sensor Fusion RMSE: Kalman2D fusion beats raw noisy sensors in monsoon conditions', () => {
    const rng = new Mulberry32(314159);
    const tracker = new PerceptionFusionTracker();
    const ego = new HighwaySimulation({
      seed: 1001,
      corridorId: 'hyderabad-orr',
      weather: 'monsoon',
      mode: 'battle',
      targetSpeedKmh: 72,
      durationMeters: 400,
      trafficCount: 1,
      laneCount: 4,
      laneWidth: 3.6,
      chaosRate: 0,
      sensorNoiseStd: 0.75,
      sensorDropoutRate: 0.04,
      latencyTicks: 2,
      activePolicies: ['math'],
    }).egos[0];

    let rawSqErr = 0;
    let fusedSqErr = 0;
    let velSqErr = 0;
    let samples = 0;
    let actorX = ego.x + 28;
    let actorY = ego.y + 1.8;
    const trueVx = 16;

    for (let i = 0; i < 180; i++) {
      actorX += trueVx / 60;
      const suite = sampleSensorSuite(
        ego,
        [{
          id: 'target-1',
          kind: 'sedan',
          s: actorX,
          d: 1.8,
          x: actorX,
          y: actorY,
          yaw: 0,
          v: trueVx,
          targetSpeed: trueVx,
          lane: 2,
          width: 1.9,
          length: 4.5,
          height: 1.5,
          vd: 0,
          occludes: false,
          solid: true,
          obsX: actorX,
          obsY: actorY,
          estX: actorX,
          estY: actorY,
          estVx: trueVx,
          estVy: 0,
          occluded: false,
          color: '#64748b',
        }],
        'monsoon',
        0.95,
        0.04,
        rng,
        'fused-kalman'
      );
      const tracks = tracker.step(suite, 1 / 60);
      const tr = tracks.find((t) => t.trackId === 'target-1');
      if (tr && i >= 30) {
        rawSqErr += (tr.rawX - actorX) ** 2 + (tr.rawY - actorY) ** 2;
        fusedSqErr += (tr.estX - actorX) ** 2 + (tr.estY - actorY) ** 2;
        velSqErr += (tr.estVx - trueVx) ** 2;
        samples++;
      }
    }

    expect(samples).toBeGreaterThan(80);
    const rawRmse = Math.sqrt(rawSqErr / samples);
    const fusedRmse = Math.sqrt(fusedSqErr / samples);
    const velRmse = Math.sqrt(velSqErr / samples);
    expect(fusedRmse).toBeLessThan(rawRmse);
    expect(Number.isFinite(velRmse)).toBe(true);
    expect(velRmse).toBeLessThan(6);
  });

  it('24. Phase B ObservationV1 Adapter: all 9-input policies run with zero NaN across all 4 perception modes', () => {
    const modes: PerceptionQualityMode[] = ['ground-truth', 'raw-noisy', 'fused-kalman', 'degraded'];
    const cloneNet = new Float32Mlp(9, 8, 2, new Mulberry32(808));
    for (const mode of modes) {
      const sim = new HighwaySimulation(
        {
          seed: 424242,
          corridorId: 'mumbai-sea-link',
          weather: mode === 'degraded' ? 'fog' : 'wet',
          mode: 'battle',
          targetSpeedKmh: 76,
          durationMeters: 500,
          trafficCount: 14,
          laneCount: 4,
          laneWidth: 3.5,
          chaosRate: 0.25,
          sensorNoiseStd: 0.35,
          sensorDropoutRate: 0.08,
          latencyTicks: 3,
          activePolicies: ['math', 'neat', 'clone', 'rl'],
          perceptionMode: mode,
        },
        {
          math: classicalMathPolicy,
          neat: makeNeatPolicy(STARTER_NEAT_CHAMPION),
          clone: makeClonePolicy(cloneNet),
          rl: ppoActorPolicy,
        }
      );

      for (let t = 0; t < 180; t++) sim.step();
      const snap = sim.snapshot();
      expect(snap.worldModel).toBeDefined();
      expect(snap.worldModel!.mode).toBe(mode);
      if (mode === 'degraded') {
        expect(snap.worldModel!.stats.cameraBlinded).toBe(true);
      }

      const obs = buildObservationV1({
        ego: sim.egos[0],
        roadYaw: 0,
        halfRoadWidth: 7.0,
        worldModel: snap.worldModel,
      });
      expect(obs.length).toBe(9);
      for (const v of obs) expect(Number.isFinite(v)).toBe(true);
      for (const e of sim.egos) {
        expect(Number.isFinite(e.x)).toBe(true);
        expect(Number.isFinite(e.v)).toBe(true);
      }
    }
  });

  it('25. Phase B MOBIL Traffic: executes deterministic LHT lane changes with reason telemetry', () => {
    const makeCfg = () => ({
      seed: 909123,
      corridorId: 'hyderabad-orr' as const,
      weather: 'dry' as const,
      mode: 'battle' as const,
      targetSpeedKmh: 80,
      durationMeters: 700,
      trafficCount: 24,
      laneCount: 4,
      laneWidth: 3.6,
      chaosRate: 0.15,
      sensorNoiseStd: 0.15,
      sensorDropoutRate: 0.02,
      latencyTicks: 2,
      activePolicies: ['math' as const],
      perceptionMode: 'fused-kalman' as const,
    });
    const simA = new HighwaySimulation(makeCfg(), { math: classicalMathPolicy });
    const simB = new HighwaySimulation(makeCfg(), { math: classicalMathPolicy });

    let sawMobilChange = false;
    for (let i = 0; i < 480; i++) {
      simA.step();
      simB.step();
      if (simA.actors.some((a) => Boolean(a.laneChangeReason))) {
        sawMobilChange = true;
      }
    }

    expect(sawMobilChange).toBe(true);
    // Bit-identical determinism across both simulations
    expect(simA.actors.map((a) => [a.s, a.d, a.lane])).toEqual(
      simB.actors.map((a) => [a.s, a.d, a.lane])
    );
    expect(simA.egos[0].x).toBe(simB.egos[0].x);
    expect(simA.egos[0].y).toBe(simB.egos[0].y);
    // Sanity check buildWorldModelSnapshot shape
    const wm = buildWorldModelSnapshot(
      simA.egos[0],
      simA.actors,
      sampleSensorSuite(simA.egos[0], simA.actors, 'dry', 0.15, 0.02, new Mulberry32(7), 'fused-kalman'),
      []
    );
    expect(wm.mode).toBe('fused-kalman');
  });

  it('26. Phase C Drive Recorder & DAgger Leakage: validates recorded frames and isolates DAgger val splits', () => {
    const valid = validateRecordedSession({
      id: 'rec-test-1',
      label: 'Hyderabad Test',
      corridorId: 'hyderabad-orr',
      weather: 'wet',
      seed: 404123,
      createdAt: '2026-12-30T00:00:00.000Z',
      frames: [
        { features: [0.9, 0.8, 0.7, 0.8, 0.9, 0.5, 0.1, 0.0, 0.6], steer: -0.2, throttle: 0.4, speedKmh: 58, mu: 0.6, weather: 'wet', seed: 404123, timestampMs: 100 },
        { features: [0.9, 0.8, 0.6, 0.8, 0.9, 0.52, 0.15, 0.05, 0.6], steer: -0.35, throttle: 0.1, speedKmh: 55, mu: 0.6, weather: 'wet', seed: 404123, timestampMs: 200 },
        // Invalid frame (wrong length) should be safely filtered out
        { features: [1, 2], steer: 0, throttle: 0 },
      ],
    });
    expect(valid).not.toBeNull();
    expect(valid!.frames.length).toBe(2);
    expect(validateRecordedSession({ id: 'bad', label: 'bad', frames: [] })).toBeNull();

    // Verify DAgger-tagged combined dataset preserves strict zero mirror leakage
    const rng = new Mulberry32(70707);
    const combined: CloneSample[] = Array.from({ length: 30 }, (_, i) => ({
      features: Array.from({ length: 9 }, () => rng.range(0.1, 0.95)),
      steer: rng.range(-0.8, 0.8),
      throttle: rng.range(-0.8, 0.8),
      source: i < 15 ? 'human' : 'dagger-expert',
    }));
    const split = splitCloneDataset(combined, 99123, 0.2, true);
    const trainSet = new Set(split.trainAugmented.map((s) => s.features.join(',')));
    for (const valSample of split.valBase) {
      expect(trainSet.has(valSample.features.join(','))).toBe(false);
      expect(trainSet.has(Float32Mlp.mirrorSample(valSample).features.join(','))).toBe(false);
    }
  });

  it('27. Phase C NEAT Speciation: assigns species, preserves population size, and maintains strict DAG acyclicity', () => {
    const rng = new Mulberry32(80808);
    const counter = createInnovationCounter();
    const speciator = new NeatSpeciator(0.85, 3, 6);
    const popSize = 16;
    let pop = Array.from({ length: popSize }, (_, i) => {
      const g = createMinimalGenome(9, 2, rng, counter, `sp-0-${i}`);
      mutateWeights(g, rng, 0.95, 0.65);
      if (i % 3 === 0) mutateAddNode(g, rng, counter);
      return g;
    });

    for (let gen = 1; gen <= 4; gen++) {
      for (const g of pop) {
        g.fitness = rng.range(10, 220);
        g.generation = gen;
        expect(hasDirectedCycle(g)).toBe(false);
      }
      const summary = speciator.speciate(pop);
      expect(summary.length).toBeGreaterThanOrEqual(1);
      const totalMembers = summary.reduce((a, s) => a + s.size, 0);
      expect(totalMembers).toBe(popSize);
      for (const s of summary) {
        expect(Number.isFinite(s.bestFitness)).toBe(true);
        expect(Number.isFinite(s.avgAdjustedFitness)).toBe(true);
      }
      pop = speciator.reproduce(pop, popSize, gen, rng, counter);
      expect(pop.length).toBe(popSize);
    }
  });

  it('28. Phase C Real Browser PPO: exact GAE, clipped surrogate math, determinism, and checkpoint round-trip', () => {
    // 1. GAE exact math & finite normalization
    const { advantages, returns } = computeGae([1, 1, 1, 0], [0.5, 0.5, 0.5, 0.5], [false, false, false, true], 0, 0.98, 0.95);
    expect(advantages.length).toBe(4);
    expect(returns.length).toBe(4);
    for (let i = 0; i < 4; i++) {
      expect(Number.isFinite(advantages[i])).toBe(true);
      expect(Number.isFinite(returns[i])).toBe(true);
    }

    // 2. Clipped surrogate objective math
    const clipPos = computeClippedSurrogate(1.6, 2.0, 0.2);
    expect(clipPos.clipped).toBe(true);
    expect(clipPos.objective).toBeCloseTo(2.4, 6);
    const clipNeg = computeClippedSurrogate(0.5, -2.0, 0.2);
    expect(clipNeg.clipped).toBe(true);
    expect(clipNeg.objective).toBeCloseTo(-1.6, 6);
    const unclip = computeClippedSurrogate(1.05, 2.0, 0.2);
    expect(unclip.clipped).toBe(false);
    expect(unclip.objective).toBeCloseTo(2.1, 6);

    // 3. Deterministic seeded training updates + checkpoint save/load
    const tA = new PpoTrainer(404999);
    const tB = new PpoTrainer(404999);
    const mA1 = tA.trainIteration(DEFAULT_PPO_REWARDS, DEFAULT_PPO_HYPERPARAMS, 64);
    const mB1 = tB.trainIteration(DEFAULT_PPO_REWARDS, DEFAULT_PPO_HYPERPARAMS, 64);
    expect(mA1).toEqual(mB1);
    expect(Number.isFinite(mA1.policyLoss)).toBe(true);
    expect(Number.isFinite(mA1.valueLoss)).toBe(true);
    expect(Number.isFinite(mA1.entropy)).toBe(true);

    const cp = tA.serialize(DEFAULT_PPO_REWARDS);
    const restored = PpoTrainer.deserialize(cp);
    expect(restored.iterationsTrained).toBe(1);
    expect(restored.forwardActor(new Float32Array(9).fill(0.5)).mean).toEqual(
      tA.forwardActor(new Float32Array(9).fill(0.5)).mean
    );

    // 4. Honest untrained vs trained policy wrapper
    const untrainedFn = makeTrainedPpoPolicy(null);
    const dummySim = new HighwaySimulation({
      seed: 123,
      corridorId: 'hyderabad-orr',
      weather: 'dry',
      mode: 'battle',
      targetSpeedKmh: 72,
      durationMeters: 300,
      trafficCount: 4,
      laneCount: 4,
      laneWidth: 3.6,
      chaosRate: 0,
      sensorNoiseStd: 0.1,
      sensorDropoutRate: 0,
      latencyTicks: 2,
      activePolicies: ['rl'],
    });
    const uDec = untrainedFn(dummySim.egos[0], new Float32Array(9).fill(0.5), dummySim.actors, dummySim.config, 0);
    expect(uDec.stateLabel).toBe('PPO UNTRAINED');
    const tDec = makeTrainedPpoPolicy(cp)(dummySim.egos[0], new Float32Array(9).fill(0.5), dummySim.actors, dummySim.config, 0);
    expect(Number.isFinite(tDec.steer)).toBe(true);
    expect(Number.isFinite(tDec.throttle)).toBe(true);
    expect(tDec.stateLabel).toBe('TRAINED-PPO');
  });

  it('29. Phase D Decision Recorder: bounds ring buffer at 300 ticks and captures real 7-stage pipeline traces', () => {
    const sim = new HighwaySimulation(
      {
        seed: 515151,
        corridorId: 'hyderabad-orr',
        weather: 'wet',
        mode: 'battle',
        targetSpeedKmh: 76,
        durationMeters: 500,
        trafficCount: 10,
        laneCount: 4,
        laneWidth: 3.6,
        chaosRate: 0.2,
        sensorNoiseStd: 0.2,
        sensorDropoutRate: 0.03,
        latencyTicks: 3,
        activePolicies: ['math'],
        perceptionMode: 'fused-kalman',
      },
      { math: classicalMathPolicy }
    );
    const rec = new DecisionRecorder();
    for (let i = 0; i < 360; i++) {
      sim.step();
      rec.recordSnapshot(sim.snapshot(), 'math');
    }
    expect(rec.size).toBe(DECISION_BUFFER_CAPACITY);
    const latest = rec.latest();
    expect(latest).not.toBeNull();
    expect(latest!.rawRaysM.length).toBe(9);
    expect(latest!.perceptionMode).toBe('fused-kalman');
    expect(Number.isFinite(latest!.frontTtc)).toBe(true);
    expect(Number.isFinite(latest!.jerk)).toBe(true);
    expect(latest!.tick).toBe(360);
  });

  it('30. Phase D Counterfactual Replay: deterministically re-runs same seed with one variable flipped', () => {
    const baseConfig = {
      seed: 404777,
      corridorId: 'mumbai-sea-link' as const,
      weather: 'wet' as const,
      mode: 'battle' as const,
      targetSpeedKmh: 84,
      durationMeters: 300,
      trafficCount: 12,
      laneCount: 4,
      laneWidth: 3.5,
      chaosRate: 0.25,
      sensorNoiseStd: 0.2,
      sensorDropoutRate: 0.04,
      latencyTicks: 3,
      activePolicies: ['math' as const],
      perceptionMode: 'raw-noisy' as const,
    };
    const policyMap = {
      math: classicalMathPolicy,
      neat: makeNeatPolicy(STARTER_NEAT_CHAMPION),
      rl: ppoActorPolicy,
    };

    const spdCmpA = runCounterfactualComparison({ kind: 'speed-minus-20', baseConfig, focusPolicy: 'math', policyMap });
    const spdCmpB = runCounterfactualComparison({ kind: 'speed-minus-20', baseConfig, focusPolicy: 'math', policyMap });
    expect(spdCmpA.original).toEqual(spdCmpB.original);
    expect(spdCmpA.counterfactual).toEqual(spdCmpB.counterfactual);
    expect(spdCmpA.counterfactual.targetSpeedKmh).toBe(64);

    const kalCmp = runCounterfactualComparison({ kind: 'kalman-vs-noisy', baseConfig, focusPolicy: 'math', policyMap });
    expect(kalCmp.original.perceptionMode).toBe('raw-noisy');
    expect(kalCmp.counterfactual.perceptionMode).toBe('fused-kalman');

    const shieldCmp = runCounterfactualComparison({ kind: 'shield-toggle', baseConfig, focusPolicy: 'math', policyMap });
    expect(shieldCmp.original.shieldEnabled).toBe(true);
    expect(shieldCmp.counterfactual.shieldEnabled).toBe(false);
  });

  it('31. Phase D Scenario Forge & Notebook Backup: URL token < 1.8 KB, strict validation, and .dnf persistence', () => {
    const sc = makeDefaultScenario();
    const token = encodeScenarioUrlToken(sc);
    expect(token).not.toBeNull();
    expect(token!.length).toBeLessThanOrEqual(MAX_SCENARIO_URL_BYTES);

    const decoded = decodeScenarioUrlToken(token!);
    expect(decoded).not.toBeNull();
    expect(decoded!.corridorId).toBe(sc.corridorId);
    expect(decoded!.weather).toBe(sc.weather);
    expect(decoded!.hazards.length).toBe(sc.hazards.length);

    expect(decodeScenarioUrlToken('not-valid-base64!!!')).toBeNull();
    expect(validateCustomScenario({ corridorId: 'invalid-city' })).toBeNull();

    // Verify custom scenarios + notebook entries survive full .dnf backup round-trip
    const payload = buildBackupPayload({
      completedUnits: ['1.1'],
      missionStars: { m1: 3 },
      learnerName: 'Maya',
      cloneModel: null,
      neatChampion: null,
      ppoModel: null,
      recordedSessions: [],
      customScenarios: [sc],
      notebookEntries: [{
        id: 'nb-1',
        title: 'Monsoon Kalman Test',
        topic: 'Perception',
        linkedUnitId: '2.4',
        hypothesis: 'Kalman reduces wobble',
        seed: 404777,
        policy: 'math',
        settingsSummary: 'Mumbai monsoon',
        observation: 'Min TTC improved from 1.1s to 1.9s',
        conclusion: 'Fuse Radar + LiDAR',
        createdAt: '2026-12-30T00:00:00.000Z',
      }],
      dailyBestScore: 100,
      dailyBestDate: '2026-12-30',
      lens: 'plain',
      muted: false,
      updatedAt: '2026-12-30T00:00:00.000Z',
    });
    const parsed = parseAndValidateBackup(serializeBackup(payload));
    expect(parsed.valid).toBe(true);
    if (parsed.valid) {
      expect(parsed.summary.customScenarios).toBe(1);
      expect(parsed.summary.notebookEntries).toBe(1);
    }
  });

  it('32. Phase E Wilson 95% CI: exact score interval bounds and edge cases', () => {
    expect(wilsonInterval95(0, 0)).toEqual({ lowPct: 0, highPct: 0 });

    const zero = wilsonInterval95(0, 25);
    expect(zero.lowPct).toBe(0);
    expect(zero.highPct).toBeGreaterThan(10);
    expect(zero.highPct).toBeLessThan(15);

    const full = wilsonInterval95(25, 25);
    expect(full.highPct).toBe(100);
    expect(full.lowPct).toBeGreaterThan(85);
    expect(full.lowPct).toBeLessThan(90);

    const mid = wilsonInterval95(82, 100);
    expect(mid.lowPct).toBeGreaterThan(72);
    expect(mid.lowPct).toBeLessThan(75);
    expect(mid.highPct).toBeGreaterThan(87);
    expect(mid.highPct).toBeLessThan(90);
    expect(mid.lowPct).toBeLessThanOrEqual(82);
    expect(mid.highPct).toBeGreaterThanOrEqual(82);
  });

  it('33. Phase E Mastery Tracker: covers all 35 unique units and requires multi-evidence mastery', () => {
    const mapped = SKILL_DEFINITIONS.flatMap((s) => s.unitIds);
    const uniqueMapped = new Set(mapped);
    const curriculumUnits = ALL_MODULES.flatMap((m) => m.units.map((u) => u.id));
    expect(mapped.length).toBe(35);
    expect(uniqueMapped.size).toBe(35);
    expect(curriculumUnits.every((id) => uniqueMapped.has(id))).toBe(true);

    // One unit click alone must never unlock Mastered
    const single = computeSkillMastery({
      completedUnits: ['1.1'],
      missionStars: {},
      hasCloneModel: false,
      hasNeatChampion: false,
      hasPpoModel: false,
      recordedSessionsCount: 0,
      notebookCount: 0,
    });
    expect(single.every((s) => s.level !== 'Mastered')).toBe(true);

    // Completing all units + practical evidence reaches Mastered for motion-control
    const strong = computeSkillMastery({
      completedUnits: ['1.1', '1.2', '1.6', '1.7'],
      missionStars: { m1: 3, m2: 3 },
      hasCloneModel: false,
      hasNeatChampion: false,
      hasPpoModel: false,
      recordedSessionsCount: 0,
      notebookCount: 0,
    });
    const motion = strong.find((s) => s.skill.id === 'motion-control')!;
    expect(motion.level).toBe('Mastered');

    // Calm revision queue returns weakest non-mastered skills first
    const queue = buildRevisionQueue(strong, 3);
    expect(queue.length).toBe(3);
    expect(queue.every((s) => s.level !== 'Mastered')).toBe(true);
    expect(queue[0].pct).toBeLessThanOrEqual(queue[1].pct);
  });

  it('34. Phase E Safety Case Report: escapes HTML, stays honest, and includes Wilson CI + excessiveStopPct', () => {
    const html = buildSafetyCaseReportHtml({
      learnerName: '<script>alert("xss")</script>Asha',
      completedUnitsCount: 18,
      missionStarsTotal: 12,
      hasCloneModel: true,
      hasNeatChampion: false,
      hasPpoModel: false,
      recordedSessionsCount: 2,
      summaries: [{
        policy: 'math',
        totalSeeds: 50,
        survivalRatePct: 84,
        completionRatePct: 78,
        avgSpeedKmh: 58.2,
        avgRmsJerk: 3.4,
        medianMinTtc: 1.9,
        elapsedMs: 420,
        ttcCdf: [{ ttc: 1, pct: 16 }],
        failureBreakdown: { occlusion: 5 },
        survivalCi95: wilsonInterval95(42, 50),
        completionCi95: wilsonInterval95(39, 50),
        excessiveStopPct: 4.0,
        weatherBreakdown: { monsoon: { total: 12, survived: 8, survivalPct: 66.7 } },
      }],
      notebookEntries: [{
        id: 'nb-xss',
        title: '<img src=x onerror=alert(1)> Rain Check',
        topic: 'Perception',
        linkedUnitId: '2.4',
        hypothesis: 'Test Kalman',
        seed: 404,
        policy: 'math',
        settingsSummary: 'Monsoon',
        observation: 'Safer tracking',
        conclusion: 'Fuse radar',
        createdAt: '2026-12-30T00:00:00.000Z',
      }],
      generatedAtIso: '2026-12-30T00:00:00.000Z',
    });

    expect(html).not.toContain('<script>alert("xss")</script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;Asha');
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('Not certified for real-world roads.');
    expect(html).toContain('Passed 42 of 50 simulated scenarios');
    expect(html).toContain('4.0%');
    expect(html).toContain('Risk-Aware Heuristic baseline');
    expect(html).toContain('95% Wilson CI');
  });

  it('35. Sprint 4A PPO Maths Audit: squashed log-prob Jacobian consistency, entropy update, and v1/v2 checkpoints', () => {
    const z: [number, number] = [0.65, -0.4];
    const mean: [number, number] = [0.1, -0.1];
    const ls: [number, number] = [-0.5, -0.3];
    const baseLp = gaussianLogProb(z, mean, ls);
    const squashedLp = squashedGaussianLogProb(z, mean, ls);
    const expectedJac =
      Math.log(Math.max(1e-6, 1 - Math.tanh(z[0]) ** 2)) +
      Math.log(Math.max(1e-6, 1 - Math.tanh(z[1]) ** 2));
    expect(squashedLp).toBeCloseTo(baseLp - expectedJac, 6);

    const trainer = new PpoTrainer(771122);
    const obs = new Float32Array(9).fill(0.5);
    const sample = trainer.sampleAction(obs);
    // Exact bounded action u = tanh(z) strictly inside (-1, 1)
    expect(sample.action[0]).toBeCloseTo(Math.tanh(sample.preTanhAction[0]), 6);
    expect(sample.action[1]).toBeCloseTo(Math.tanh(sample.preTanhAction[1]), 6);
    expect(Math.abs(sample.action[0])).toBeLessThan(1);
    expect(Math.abs(sample.action[1])).toBeLessThan(1);
    expect(Number.isFinite(sample.logProb)).toBe(true);

    const env = new HighwayPpoEnv(6, 40);
    const tA = new PpoTrainer(551100);
    const tB = new PpoTrainer(551100);
    const mA = tA.trainFullSimIteration(env, PPO_TRAIN_SEEDS.slice(0, 2), DEFAULT_PPO_REWARDS, DEFAULT_PPO_HYPERPARAMS, 32, false);
    const mB = tB.trainFullSimIteration(env, PPO_TRAIN_SEEDS.slice(0, 2), DEFAULT_PPO_REWARDS, DEFAULT_PPO_HYPERPARAMS, 32, false);
    expect(mA).toEqual(mB);
    expect(mA.trainingMode).toBe('full-sim');
    expect(Number.isFinite(mA.policyLoss)).toBe(true);
    expect(Number.isFinite(mA.valueLoss)).toBe(true);

    // v2 checkpoint save/restore + legacy v1 compatibility
    const cpV2 = tA.serialize(DEFAULT_PPO_REWARDS, { trainingMode: 'full-sim', evalAvgReward: 1.5, shieldOverridePct: 4.2 });
    expect(cpV2.schemaVersion).toBe(2);
    const cpV1 = { ...cpV2, schemaVersion: 1 as const };
    const rV2 = PpoTrainer.deserialize(cpV2);
    const rV1 = PpoTrainer.deserialize(cpV1);
    expect(rV2.forwardActor(obs).mean).toEqual(rV1.forwardActor(obs).mean);

    // Shield toggle separates raw learned action from safety shield
    const rawPol = makeTrainedPpoPolicy(cpV2, { applyShield: false });
    const shieldPol = makeTrainedPpoPolicy(cpV2, { applyShield: true });
    const dummySim = new HighwaySimulation({
      seed: 10,
      corridorId: 'hyderabad-orr',
      weather: 'dry',
      mode: 'battle',
      targetSpeedKmh: 72,
      durationMeters: 200,
      trafficCount: 4,
      laneCount: 4,
      laneWidth: 3.6,
      chaosRate: 0,
      sensorNoiseStd: 0.1,
      sensorDropoutRate: 0,
      latencyTicks: 2,
      activePolicies: ['rl'],
    });
    dummySim.egos[0].frontTtc = 0.5;
    expect(rawPol(dummySim.egos[0], obs, dummySim.actors, dummySim.config, 0).shieldActive).toBe(false);
    const sDec = shieldPol(dummySim.egos[0], obs, dummySim.actors, dummySim.config, 0);
    expect(sDec.shieldActive).toBe(true);
    expect(sDec.throttle).toBe(-1);
  });

  it('36. Sprint 4A Full-Sim PPO Env: disjoint train/eval seeds, determinism, and evaluation breakdown', () => {
    const trainSet = new Set(PPO_TRAIN_SEEDS.map((s) => s.seed));
    for (const ev of PPO_EVAL_SEEDS) {
      expect(trainSet.has(ev.seed)).toBe(false);
    }

    const envA = new HighwayPpoEnv(6, 30);
    const envB = new HighwayPpoEnv(6, 30);
    const obsA = envA.reset(PPO_EVAL_SEEDS[0]);
    const obsB = envB.reset(PPO_EVAL_SEEDS[0]);
    expect(Array.from(obsA)).toEqual(Array.from(obsB));

    const rA = envA.step(0.05, 0.5, DEFAULT_PPO_REWARDS, false);
    const rB = envB.step(0.05, 0.5, DEFAULT_PPO_REWARDS, false);
    expect(rA.reward).toBe(rB.reward);
    expect(rA.done).toBe(rB.done);
    expect(Array.from(rA.obs)).toEqual(Array.from(rB.obs));

    const evalRes = evaluatePolicyOnSeeds(
      'Risk-Aware Heuristic',
      ppoActorPolicy,
      PPO_EVAL_SEEDS.slice(0, 2),
      DEFAULT_PPO_REWARDS,
      false,
      6,
      40
    );
    expect(evalRes.episodes).toBe(2);
    expect(Number.isFinite(evalRes.avgReward)).toBe(true);
    expect(Object.keys(evalRes.weatherBreakdown).length).toBeGreaterThanOrEqual(1);
  });

  it('37. Sprint 4A Storage & .dnf Hardening: structured save error, v1->v2 migration, PPO validation, and rejection', async () => {
    const emptyVault = {
      completedUnits: ['1.1'],
      missionStars: { m1: 2 },
      learnerName: 'Ravi',
      cloneModel: null,
      neatChampion: null,
      ppoModel: null,
      recordedSessions: [],
      customScenarios: [],
      notebookEntries: [],
      dailyBestScore: 40,
      dailyBestDate: '2026-12-30',
      lens: 'plain' as const,
      muted: false,
      updatedAt: '2026-12-30T00:00:00.000Z',
    };

    // In Node (no indexedDB or localStorage), saveVault MUST report storage-unavailable instead of faking ok!
    const saveRes = await saveVault(emptyVault);
    expect(saveRes.ok).toBe(false);
    expect(saveRes.status).toBe('storage-unavailable');
    expect(typeof saveRes.errorMessage).toBe('string');

    // Valid v2 full round-trip including PPO checkpoint
    const trainer = new PpoTrainer(3311);
    const ppoCp = trainer.serialize(DEFAULT_PPO_REWARDS, { trainingMode: 'full-sim' });
    const payload = buildBackupPayload({ ...emptyVault, ppoModel: ppoCp });
    expect(payload.backupVersion).toBe(2);
    expect(payload.appVersion).toBe('4.0.0-4a');
    const parsed = parseAndValidateBackup(serializeBackup(payload));
    expect(parsed.valid).toBe(true);
    if (parsed.valid) {
      expect(parsed.summary.hasPpo).toBe(true);
      expect(parsed.summary.migratedFromV1).toBe(false);
    }

    // Legacy v1 migration succeeds cleanly
    const legacyV1 = JSON.stringify({
      format: 'drivernotfound-backup',
      schemaVersion: 1,
      progress: {
        learnerName: 'Legacy Learner',
        completedUnits: ['1.1', '1.2'],
        missionStars: { m1: 3 },
      },
    });
    const migrated = parseAndValidateBackup(legacyV1);
    expect(migrated.valid).toBe(true);
    if (migrated.valid) {
      expect(migrated.summary.migratedFromV1).toBe(true);
      expect(migrated.summary.unitsCount).toBe(2);
      expect(migrated.payload.customScenarios).toEqual([]);
    }

    // Reject malformed, wrong-version, NaN PPO weight, and oversized payloads
    expect(parseAndValidateBackup('{broken-json').valid).toBe(false);
    expect(parseAndValidateBackup(JSON.stringify({ ...payload, schemaVersion: 99 })).valid).toBe(false);
    const badPpo = { ...payload, ppoCheckpoint: { ...ppoCp, actorW1: ['not-a-number'] } };
    expect(parseAndValidateBackup(JSON.stringify(badPpo)).valid).toBe(false);
    const oversized = ' '.repeat(MAX_BACKUP_BYTES + 16);
    expect(parseAndValidateBackup(oversized).valid).toBe(false);
  });
});
