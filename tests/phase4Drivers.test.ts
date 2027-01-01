import { describe, expect, it } from 'vitest';
import { makeClonePolicy } from '../src/ai/behavioralCloning.ts';
import { hasDirectedCycle } from '../src/ai/neatEngine.ts';
import {
  DRIVER_DISPLAY,
  isDriverLocked,
  SHIPPED_NEAT_ARTIFACT,
  SHIPPED_NEAT_CHAMPION,
  SHIPPED_PPO_ARTIFACT,
} from '../src/ai/shippedDrivers.ts';
import { HighwaySimulation } from '../src/core/simulation.ts';

describe('Phase 4 — Honest Four Drivers, Train/Test Disjointness & Race Modes (§5, §15, §16)', () => {
  it('ships a real offline-evolved NEAT DAG with disjoint train vs unseen eval seeds', () => {
    expect(SHIPPED_NEAT_ARTIFACT.seed).toBe(4042026);
    expect(SHIPPED_NEAT_CHAMPION.generation).toBeGreaterThan(0);
    expect(hasDirectedCycle(SHIPPED_NEAT_CHAMPION)).toBe(false);
    expect(SHIPPED_NEAT_ARTIFACT.generationHistory.length).toBe(SHIPPED_NEAT_ARTIFACT.generations);

    const trainSet = new Set(SHIPPED_NEAT_ARTIFACT.trainSeeds);
    for (const s of SHIPPED_NEAT_ARTIFACT.evalSeeds) {
      expect(trainSet.has(s)).toBe(false);
    }
    expect(SHIPPED_NEAT_ARTIFACT.evalSummary.episodes).toBe(SHIPPED_NEAT_ARTIFACT.evalSeeds.length);
  });

  it('enforces honest PPO lock bar (never ships a failing PPO model as unlocked)', () => {
    const trainSet = new Set(SHIPPED_PPO_ARTIFACT.trainSeeds);
    for (const s of SHIPPED_PPO_ARTIFACT.evalSeeds) {
      expect(trainSet.has(s)).toBe(false);
    }
    if (!SHIPPED_PPO_ARTIFACT.shipped) {
      expect(SHIPPED_PPO_ARTIFACT.checkpoint).toBeNull();
      expect(SHIPPED_PPO_ARTIFACT.lockReason).toBeTruthy();
      expect(isDriverLocked('rl', { hasCloneModel: false, hasPpoModel: false })).toBe(true);
    } else {
      expect(SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct).toBeGreaterThanOrEqual(
        SHIPPED_PPO_ARTIFACT.passBar.minCompletionRatePct
      );
    }
    // Copy Driver is always locked with null model
    expect(isDriverLocked('clone', { hasCloneModel: false, hasPpoModel: false })).toBe(true);
    const lockedCfg = {
      seed: 1,
      corridorId: 'hyderabad-orr' as const,
      weather: 'dry' as const,
      mode: 'benchmark' as const,
      targetSpeedKmh: 60,
      durationMeters: 200,
      trafficCount: 0,
      laneCount: 4,
      laneWidth: 3.5,
      chaosRate: 0,
      sensorNoiseStd: 0,
      sensorDropoutRate: 0,
      latencyTicks: 0,
      activePolicies: ['clone' as const],
    };
    const lockedSim = new HighwaySimulation(lockedCfg);
    const locked = makeClonePolicy(null);
    const dummyRes = locked(lockedSim.egos[0], new Float32Array(9), [], lockedCfg, 0);
    expect(dummyRes.stateLabel).toBe('LOCKED-RULES');
  });

  it('never claims neural nets explain reasons ("decided because")', () => {
    for (const id of ['clone', 'neat', 'rl'] as const) {
      const spec = DRIVER_DISPLAY[id];
      const text = `${spec.whatIsIt} ${spec.whyItExists} ${spec.howItDecides} ${spec.goodAt} ${spec.failsAt} ${spec.howMade}`.toLowerCase();
      expect(text).not.toContain('decided because');
      expect(text).toContain('changed its output most');
    }
  });

  it('Ghost compare passes egos through; Shared road detects solid ego-to-ego collisions; 4-Brain has zero spawn overlap', () => {
    // 4-Brain spawn non-overlap check
    const spawnSim = new HighwaySimulation({
      seed: 42,
      corridorId: 'hyderabad-orr',
      weather: 'dry',
      mode: 'battle',
      targetSpeedKmh: 70,
      durationMeters: 300,
      trafficCount: 0,
      laneCount: 4,
      laneWidth: 3.5,
      chaosRate: 0,
      sensorNoiseStd: 0,
      sensorDropoutRate: 0,
      latencyTicks: 0,
      activePolicies: ['math', 'neat', 'clone', 'rl'],
      raceMode: 'ghost',
    });
    for (let i = 0; i < spawnSim.egos.length; i++) {
      for (let j = i + 1; j < spawnSim.egos.length; j++) {
        const dist = Math.hypot(
          spawnSim.egos[i].x - spawnSim.egos[j].x,
          spawnSim.egos[i].y - spawnSim.egos[j].y
        );
        expect(dist).toBeGreaterThan(2.5);
      }
    }

    // Place two egos on exact same spot: ghost does NOT collide, shared DOES collide
    const ghostSim = new HighwaySimulation({
      seed: 99,
      corridorId: 'hyderabad-orr',
      weather: 'dry',
      mode: 'battle',
      targetSpeedKmh: 70,
      durationMeters: 300,
      trafficCount: 0,
      laneCount: 4,
      laneWidth: 3.5,
      chaosRate: 0,
      sensorNoiseStd: 0,
      sensorDropoutRate: 0,
      latencyTicks: 0,
      activePolicies: ['math', 'neat'],
      raceMode: 'ghost',
    });
    ghostSim.egos[1].x = ghostSim.egos[0].x;
    ghostSim.egos[1].y = ghostSim.egos[0].y;
    ghostSim.egos[1].s = ghostSim.egos[0].s;
    ghostSim.egos[1].d = ghostSim.egos[0].d;
    ghostSim.step();
    expect(ghostSim.egos[0].crashed).toBe(false);
    expect(ghostSim.egos[1].crashed).toBe(false);

    const sharedSim = new HighwaySimulation({
      seed: 99,
      corridorId: 'hyderabad-orr',
      weather: 'dry',
      mode: 'battle',
      targetSpeedKmh: 70,
      durationMeters: 300,
      trafficCount: 0,
      laneCount: 4,
      laneWidth: 3.5,
      chaosRate: 0,
      sensorNoiseStd: 0,
      sensorDropoutRate: 0,
      latencyTicks: 0,
      activePolicies: ['math', 'neat'],
      raceMode: 'shared',
    });
    sharedSim.egos[1].x = sharedSim.egos[0].x;
    sharedSim.egos[1].y = sharedSim.egos[0].y;
    sharedSim.egos[1].s = sharedSim.egos[0].s;
    sharedSim.egos[1].d = sharedSim.egos[0].d;
    sharedSim.step();
    expect(sharedSim.egos[0].crashed).toBe(true);
    expect(sharedSim.egos[1].crashed).toBe(true);
    const colEvt = sharedSim.events.find((e) => e.kind === 'collision');
    expect(colEvt).toBeDefined();
    // Regression: shared-road ego contact must NOT falsely report "Collision with sedan"
    expect(colEvt!.title.toLowerCase()).not.toContain('sedan');
    expect(colEvt!.title).toContain('Darwin · NEAT');

    // Regression: shared-road multi-ego spawn staggers longitudinally to prevent immediate side-swipes
    const gridSim = new HighwaySimulation({
      seed: 998779,
      corridorId: 'nh-909',
      weather: 'wet',
      mode: 'battle',
      targetSpeedKmh: 84,
      durationMeters: 860,
      trafficCount: 22,
      laneCount: 4,
      laneWidth: 3.5,
      chaosRate: 0.44,
      sensorNoiseStd: 0.25,
      sensorDropoutRate: 0.04,
      latencyTicks: 4,
      activePolicies: ['math', 'neat', 'rl'],
      raceMode: 'shared',
    });
    expect(gridSim.egos[1].s - gridSim.egos[0].s).toBeGreaterThanOrEqual(12);
    expect(gridSim.egos[2].s - gridSim.egos[1].s).toBeGreaterThanOrEqual(12);
  });
});
