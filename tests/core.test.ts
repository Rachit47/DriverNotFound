import { describe, expect, it } from 'vitest';
import { Float32Mlp, type CloneSample } from '../src/ai/behavioralCloning.ts';
import { classicalMathPolicy } from '../src/ai/classicalController.ts';
import {
  createInnovationCounter,
  createMinimalGenome,
  hasDirectedCycle,
  mutateAddConnection,
  mutateAddNode,
} from '../src/ai/neatEngine.ts';
import { makeNeatPolicy, STARTER_NEAT_CHAMPION } from '../src/ai/starterChampion.ts';
import { ppoActorPolicy } from '../src/ai/ppoPolicy.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { Quadtree, bruteForceRadius, bruteForceRaycast } from '../src/core/quadtree.ts';
import { Kalman1D } from '../src/core/sensorsKalman.ts';
import { HighwaySimulation } from '../src/core/simulation.ts';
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
});
