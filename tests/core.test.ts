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
} from '../src/ai/neatEngine.ts';
import { ALL_MODULES } from '../src/academy/curriculum.ts';
import {
  createAdamVsGdState,
  ravineLoss,
  runLiveSaliencyAttribution,
  runMiniMlpOverfitExperiment,
  stepAdamVsGd,
} from '../src/academy/benches/realLabEngines.ts';
import { decodePassport, encodePassport } from '../src/storage/localVault.ts';
import { POLICY_META } from '../src/core/types.ts';
import { makeNeatPolicy, STARTER_NEAT_CHAMPION } from '../src/ai/starterChampion.ts';
import { ppoActorPolicy } from '../src/ai/ppoPolicy.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { Quadtree, bruteForceRadius, bruteForceRaycast } from '../src/core/quadtree.ts';
import { Kalman1D } from '../src/core/sensorsKalman.ts';
import { HighwaySimulation } from '../src/core/simulation.ts';
import { nextDynamicSeed } from '../src/core/scenarios.ts';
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
    // Verify honest RL/heuristic labelling
    expect(POLICY_META.rl.shortLabel).toBe('Risk Heuristic');
    expect(POLICY_META.rl.label).toContain('No ONNX');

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
});
