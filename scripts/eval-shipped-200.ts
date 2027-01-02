/**
 * Canonical 200-Road Held-Out Evaluation for DriverNotFound shipped drivers (Phase 1).
 * Evaluates Atlas (math), Darwin (neat), and Nova (rl) under updated Phase 1 physics/TTC
 * across 200 deterministic seeds strictly disjoint from all NEAT/PPO training seeds.
 *
 * Writes: src/ai/shippedEval200.json (SINGLE source of truth for shipped driver cards).
 * Usage:  node --experimental-strip-types scripts/eval-shipped-200.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classicalMathPolicy, createClassicalMathPolicy } from '../src/ai/classicalController.ts';
import { PPO_EVAL_SEEDS, PPO_TRAIN_SEEDS } from '../src/ai/ppoSimEnv.ts';
import { makeTrainedPpoPolicy } from '../src/ai/ppoTrainer.ts';
import { makeNeatPolicy } from '../src/ai/starterChampion.ts';
import { applySharedSafetySupervisor } from '../src/core/safetySupervisor.ts';
import { WEATHER_META } from '../src/core/scenarios.ts';
import { HighwaySimulation, type PolicyDecisionFn } from '../src/core/simulation.ts';
import { wilsonInterval95 } from '../src/core/stats.ts';
import type { CorridorId, PolicyId, WeatherId } from '../src/core/types.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const AI_DIR = join(HERE, '..', 'src', 'ai');

const SEED_COUNT = 200;
const DURATION_METERS = 340;
const START_S = 10;
const MIN_SPEED_KMH = 25;
const MAX_STEPS = Math.ceil(((DURATION_METERS - START_S) / (MIN_SPEED_KMH / 3.6)) * 60);

interface EvalSeedSpec {
  seed: number;
  corridorId: CorridorId;
  weather: WeatherId;
  chaosRate: number;
  trafficCount: number;
}

function generateHeldOut200Seeds(): EvalSeedSpec[] {
  const corridors: CorridorId[] = [
    'hyderabad-orr',
    'bengaluru-orr',
    'mumbai-sea-link',
    'indore-corridor',
    'agra-lucknow',
    'sector-09',
    'nh-909',
  ];
  const weathers: WeatherId[] = ['dry', 'wet', 'fog', 'monsoon'];
  const list: EvalSeedSpec[] = [];
  for (let i = 0; i < SEED_COUNT; i++) {
    list.push({
      seed: 505000 + i * 41,
      corridorId: corridors[i % corridors.length],
      weather: weathers[(i * 3) % weathers.length],
      chaosRate: Number((0.12 + (i % 6) * 0.08).toFixed(2)),
      trafficCount: 12 + (i % 12),
    });
  }
  return list;
}

function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? Number(s[mid].toFixed(2)) : Number(((s[mid - 1] + s[mid]) / 2).toFixed(2));
}

function wrapSupervised(baseFn: PolicyDecisionFn, counter: { interventions: number; frames: number }): PolicyDecisionFn {
  return (ego, feats, actors, cfg, t) => {
    const raw = baseFn(ego, feats, actors, cfg, t);
    const res = applySharedSafetySupervisor(ego, actors, {
      steer: raw.steer,
      throttle: raw.throttle,
      stateLabel: raw.stateLabel ?? 'RUN',
      shieldActive: false,
      mrmActive: raw.mrmActive,
      counterfactual: raw.counterfactual,
      saliency: raw.saliency,
    });
    counter.frames += 1;
    if (res.intervened) counter.interventions += 1;
    return res.command;
  };
}

function evaluateDriver(
  policyId: Exclude<PolicyId, 'manual' | 'clone'>,
  baseFn: PolicyDecisionFn,
  seeds: EvalSeedSpec[],
  commonSupervisor: boolean
) {
  let finished = 0;
  let crashed = 0;
  let timedOut = 0;
  let speedSum = 0;
  let totalJerkSum = 0;
  const normalJerks: number[] = [];
  const emergencyJerks: number[] = [];
  const conflictTtcs: number[] = [];
  let interventions = 0;
  let totalFrames = 0;

  for (const s of seeds) {
    const wm = WEATHER_META[s.weather];
    const counter = { interventions: 0, frames: 0 };
    const fn = commonSupervisor ? wrapSupervised(baseFn, counter) : baseFn;
    const sim = new HighwaySimulation(
      {
        seed: s.seed,
        corridorId: s.corridorId,
        weather: s.weather,
        mode: 'benchmark',
        targetSpeedKmh: 76,
        durationMeters: DURATION_METERS,
        trafficCount: s.trafficCount,
        laneCount: 4,
        laneWidth: 3.5,
        chaosRate: s.chaosRate,
        sensorNoiseStd: wm.noiseStd,
        sensorDropoutRate: wm.dropout,
        latencyTicks: s.weather === 'fog' ? 7 : 3,
        activePolicies: [policyId],
      },
      { [policyId]: fn }
    );
    for (let t = 0; t < MAX_STEPS && !sim.isFinished; t++) {
      sim.step();
    }
    const ego = sim.egos[0];
    if (ego.crashed) crashed += 1;
    else if (ego.finished) finished += 1;
    else timedOut += 1;

    const durSec = Math.max(0.1, ego.ticks / 60);
    speedSum += (ego.distance / durSec) * 3.6;

    const rmsJerk = Math.sqrt(ego.jerkSqSum / Math.max(1, ego.ticks));
    totalJerkSum += rmsJerk;
    if ((ego.normalJerkTicks ?? 0) > 0) {
      normalJerks.push(Math.sqrt((ego.normalJerkSqSum ?? 0) / Math.max(1, ego.normalJerkTicks ?? 1)));
    }
    if ((ego.emergencyJerkTicks ?? 0) > 0) {
      emergencyJerks.push(Math.sqrt((ego.emergencyJerkSqSum ?? 0) / Math.max(1, ego.emergencyJerkTicks ?? 1)));
    }
    if (Number.isFinite(ego.minTtc) && ego.minTtc < 90) {
      conflictTtcs.push(Number(Math.max(0, ego.minTtc).toFixed(2)));
    }
    interventions += counter.interventions;
    totalFrames += counter.frames || ego.ticks;
  }

  const n = seeds.length;
  const crashFree = n - crashed;
  const avg = (arr: number[]) => (arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null);

  return {
    totalSeeds: n,
    finishedCount: finished,
    crashedCount: crashed,
    timedOutCount: timedOut,
    completionRatePct: Number(((finished / n) * 100).toFixed(1)),
    crashRatePct: Number(((crashed / n) * 100).toFixed(1)),
    crashFreePct: Number(((crashFree / n) * 100).toFixed(1)),
    timeoutRatePct: Number(((timedOut / n) * 100).toFixed(1)),
    completionCi95: wilsonInterval95(finished, n),
    crashFreeCi95: wilsonInterval95(crashFree, n),
    timeoutCi95: wilsonInterval95(timedOut, n),
    medianMinTtc: medianOf(conflictTtcs),
    noConflictRuns: n - conflictTtcs.length,
    avgNormalRmsJerk: avg(normalJerks),
    avgEmergencyRmsJerk: avg(emergencyJerks),
    avgRmsJerk: Number((totalJerkSum / n).toFixed(2)),
    avgSpeedKmh: Number((speedSum / n).toFixed(1)),
    supervisorOverridePct: totalFrames > 0 ? Number(((interventions / totalFrames) * 100).toFixed(2)) : 0,
    supervisorInterventions: interventions,
    totalFrames,
  };
}

const neatJson = JSON.parse(readFileSync(join(AI_DIR, 'shippedNeatChampion.json'), 'utf8'));
const ppoJson = JSON.parse(readFileSync(join(AI_DIR, 'shippedPpoCheckpoint.json'), 'utf8'));

const seeds = generateHeldOut200Seeds();
const trainSeeds = new Set<number>([
  ...PPO_TRAIN_SEEDS.map((s) => s.seed),
  ...(Array.isArray(neatJson.trainSeeds) ? neatJson.trainSeeds : []),
  ...(Array.isArray(ppoJson.trainSeeds) ? ppoJson.trainSeeds : []),
]);
const prevSmallEvalSeeds = new Set<number>(PPO_EVAL_SEEDS.map((s) => s.seed));
const overlapTrain = seeds.filter((s) => trainSeeds.has(s.seed));
const overlapSmallEval = seeds.filter((s) => prevSmallEvalSeeds.has(s.seed));
if (overlapTrain.length > 0) {
  throw new Error(`Train/Eval seed leakage detected: ${overlapTrain.map((s) => s.seed).join(', ')}`);
}
if (overlapSmallEval.length > 0) {
  throw new Error(`Small-eval overlap detected: ${overlapSmallEval.map((s) => s.seed).join(', ')}`);
}

console.log(`Evaluating shipped drivers across ${seeds.length} disjoint held-out seeds (train ∩ eval = ∅)...`);

const mathNative = evaluateDriver('math', classicalMathPolicy, seeds, false);
console.log('math native:', mathNative);
const mathSup = evaluateDriver('math', createClassicalMathPolicy({ bypassInternalEmergencyBrake: true }), seeds, true);
console.log('math commonSupervisor:', mathSup);

const neatFn = makeNeatPolicy(neatJson.genome);
const neatNative = evaluateDriver('neat', neatFn, seeds, false);
console.log('neat native:', neatNative);
const neatSup = evaluateDriver('neat', neatFn, seeds, true);
console.log('neat commonSupervisor:', neatSup);

const rlShipped = Boolean(ppoJson.shipped && ppoJson.checkpoint);
const rlNative = rlShipped
  ? evaluateDriver('rl', makeTrainedPpoPolicy(ppoJson.checkpoint, { applyShield: false }), seeds, false)
  : null;
const rlSup = rlShipped
  ? evaluateDriver('rl', makeTrainedPpoPolicy(ppoJson.checkpoint, { applyShield: false }), seeds, true)
  : null;
if (rlNative) console.log('rl native:', rlNative);
if (rlSup) console.log('rl commonSupervisor:', rlSup);

const artifact = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  physicsModel: 'phase1-path-ttc-actuator-v1',
  durationMeters: DURATION_METERS,
  maxSteps: MAX_STEPS,
  seedCount: seeds.length,
  trainEvalOverlapCount: 0,
  seeds,
  drivers: {
    math: {
      checkpointId: 'atlas-classical-v1',
      shipped: true,
      native: mathNative,
      commonSupervisor: mathSup,
    },
    neat: {
      checkpointId: `neat-seed-${neatJson.seed}-gen-${neatJson.genome.generation ?? neatJson.generations}`,
      shipped: true,
      native: neatNative,
      commonSupervisor: neatSup,
    },
    rl: {
      checkpointId: rlShipped ? `ppo-seed-${ppoJson.seed}-iters-${ppoJson.rewardCurve?.length ?? 0}` : null,
      shipped: rlShipped,
      native: rlNative,
      commonSupervisor: rlSup,
    },
    clone: {
      checkpointId: null,
      shipped: false,
      lockedReason: 'Record your own drives and train Echo in Clone Lab — never ships a fake stand-in.',
      native: null,
      commonSupervisor: null,
    },
  },
};

const outPath = join(AI_DIR, 'shippedEval200.json');
writeFileSync(outPath, JSON.stringify(artifact, null, 2));
console.log(`\nWrote canonical 200-road evaluation artifact to ${outPath}`);
