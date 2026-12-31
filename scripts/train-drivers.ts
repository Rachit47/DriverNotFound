/**
 * Reproducible offline training script for DriverNotFound Phase 4 (§5).
 * Runs ONLY existing engine code (`src/core`, `src/ai`) with fixed seeds and
 * strictly disjoint training vs. unseen evaluation seed sets.
 *
 * Usage: npm run train:drivers
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cloneGenome,
  createInnovationCounter,
  createMinimalGenome,
  mutateWeights,
  NeatSpeciator,
  type NeatGenome,
} from '../src/ai/neatEngine.ts';
import {
  evaluatePolicyOnSeeds,
  HighwayPpoEnv,
  PPO_EVAL_SEEDS,
  PPO_TRAIN_SEEDS,
  type PpoScenarioSeed,
} from '../src/ai/ppoSimEnv.ts';
import {
  DEFAULT_PPO_HYPERPARAMS,
  DEFAULT_PPO_REWARDS,
  makeTrainedPpoPolicy,
  PpoTrainer,
} from '../src/ai/ppoTrainer.ts';
import { makeNeatPolicy } from '../src/ai/starterChampion.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { CORRIDORS } from '../src/core/roadSpline.ts';
import { HighwaySimulation } from '../src/core/simulation.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const AI_DIR = join(HERE, '..', 'src', 'ai');

const NEAT_SEED = 4042026;
const PPO_SEED = 4042119;

// Explicit honest pass bar for shipping the Reward Driver unlocked
const PPO_PASS_BAR = {
  minCompletionRatePct: 60,
  maxCrashRatePct: 25,
  maxShieldOverridePct: 35,
};

function evalNeatGenomeOnSeed(genome: NeatGenome, sc: PpoScenarioSeed): { fitness: number; finished: boolean; crashed: boolean; speedKmh: number } {
  const corridor = CORRIDORS[sc.corridorId];
  const sim = new HighwaySimulation(
    {
      seed: sc.seed,
      corridorId: sc.corridorId,
      weather: sc.weather,
      mode: 'benchmark',
      targetSpeedKmh: sc.targetSpeedKmh,
      durationMeters: sc.durationMeters,
      trafficCount: sc.trafficCount,
      laneCount: corridor.lanes,
      laneWidth: corridor.laneWidth,
      chaosRate: sc.chaosRate,
      sensorNoiseStd: sc.weather === 'fog' ? 0.55 : 0.14,
      sensorDropoutRate: sc.weather === 'fog' ? 0.1 : 0.02,
      latencyTicks: 3,
      activePolicies: ['neat'],
    },
    { neat: makeNeatPolicy(genome) }
  );
  const maxSteps = Math.max(900, Math.ceil((sc.durationMeters / (25 / 3.6)) * 60));
  for (let t = 0; t < maxSteps && !sim.isFinished; t++) {
    sim.step();
  }
  const ego = sim.egos[0];
  const avgSpeedKmh = sim.timeSec > 0 ? (ego.s / sim.timeSec) * 3.6 : 0;
  const fitness = Number((ego.s + ego.score * 0.25 + (ego.finished ? 120 : 0) - (ego.crashed ? 85 : 0)).toFixed(2));
  return { fitness, finished: ego.finished, crashed: ego.crashed, speedKmh: avgSpeedKmh };
}

function trainNeatOffline() {
  console.log(`\n=== NEAT Evolution (seed=${NEAT_SEED}, pop=20, gens=12) ===`);
  const rng = new Mulberry32(NEAT_SEED);
  const counter = createInnovationCounter();
  const speciator = new NeatSpeciator(1.05, 4, 8);
  const popSize = 20;
  const generations = 12;

  let pop: NeatGenome[] = [];
  for (let i = 0; i < popSize; i++) {
    const g = createMinimalGenome(9, 2, rng, counter, `g-0-${i}`);
    mutateWeights(g, rng, 0.9, 0.55);
    pop.push(g);
  }

  let bestEver = cloneGenome(pop[0]);
  const generationHistory: Array<{
    gen: number;
    bestFitness: number;
    meanFitness: number;
    speciesCount: number;
    nodes: number;
    enabledConnections: number;
  }> = [];

  for (let gen = 1; gen <= generations; gen++) {
    // Rotate through strictly training seeds only (never PPO_EVAL_SEEDS)
    const trainSc = PPO_TRAIN_SEEDS[(gen - 1) % PPO_TRAIN_SEEDS.length];
    let sumFit = 0;
    for (const g of pop) {
      const res = evalNeatGenomeOnSeed(g, trainSc);
      g.fitness = res.fitness;
      g.generation = gen;
      sumFit += res.fitness;
    }
    const species = speciator.speciate(pop);
    const sorted = [...pop].sort((a, b) => b.fitness - a.fitness);
    if (gen === 1 || sorted[0].fitness >= bestEver.fitness) {
      bestEver = cloneGenome(sorted[0]);
      bestEver.fitness = sorted[0].fitness;
      bestEver.generation = gen;
    }
    const meanFitness = Number((sumFit / pop.length).toFixed(2));
    generationHistory.push({
      gen,
      bestFitness: sorted[0].fitness,
      meanFitness,
      speciesCount: species.length,
      nodes: bestEver.nodes.length,
      enabledConnections: bestEver.connections.filter((c) => c.enabled).length,
    });
    console.log(
      `  gen ${String(gen).padStart(2, ' ')} | best=${sorted[0].fitness.toFixed(1)} mean=${meanFitness.toFixed(1)} species=${species.length} seed=${trainSc.seed}`
    );
    pop = speciator.reproduce(pop, popSize, gen, rng, counter);
  }

  // Evaluate final evolved genome on strictly UNSEEN evaluation seeds
  const evalResults = PPO_EVAL_SEEDS.map((sc) => ({
    seed: sc.seed,
    corridorId: sc.corridorId,
    weather: sc.weather,
    ...evalNeatGenomeOnSeed(bestEver, sc),
  }));
  const finished = evalResults.filter((r) => r.finished).length;
  const crashed = evalResults.filter((r) => r.crashed).length;
  const completionRatePct = Number(((finished / evalResults.length) * 100).toFixed(1));
  const crashRatePct = Number(((crashed / evalResults.length) * 100).toFixed(1));
  const avgSpeedKmh = Number((evalResults.reduce((a, b) => a + b.speedKmh, 0) / evalResults.length).toFixed(1));

  const payload = {
    schemaVersion: 1,
    seed: NEAT_SEED,
    popSize,
    generations,
    trainSeeds: PPO_TRAIN_SEEDS.map((s) => s.seed),
    evalSeeds: PPO_EVAL_SEEDS.map((s) => s.seed),
    genome: bestEver,
    generationHistory,
    evalSummary: {
      episodes: evalResults.length,
      finished,
      crashed,
      completionRatePct,
      crashRatePct,
      avgSpeedKmh,
      perSeed: evalResults,
    },
  };

  const outPath = join(AI_DIR, 'shippedNeatChampion.json');
  writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log(
    `Saved ${outPath}\n  Unseen eval (${evalResults.length} roads): finished=${finished} crashed=${crashed} (${completionRatePct}% completion, ${avgSpeedKmh} km/h avg)`
  );
}

function trainPpoOffline() {
  console.log(`\n=== PPO Training (seed=${PPO_SEED}, iters=160, rolloutSteps=224, full-sim, no shield) ===`);
  const rewards = { forwardPace: 1.0, crashPenalty: 16.0, smoothness: 0.3, laneCentering: 0.7 };
  const hp = {
    ...DEFAULT_PPO_HYPERPARAMS,
    lr: 0.003,
    entropyCoef: 0.001,
    clipEps: 0.15,
    epochsPerBatch: 4,
  };
  const trainer = new PpoTrainer(PPO_SEED);
  // Calmer initial exploration noise prevents immediate off-road veering early in training
  trainer.logStd.set([-1.25, -1.1]);
  const env = new HighwayPpoEnv(6, 380); // Allows safe >= 25 km/h driver to finish 260 m
  const iters = 160;
  const rewardCurve: Array<{
    iteration: number;
    avgReward: number;
    avgSpeedKmh: number;
    crashRatePct: number;
    shieldOverridePct: number;
    policyLoss: number;
    valueLoss: number;
  }> = [];

  for (let i = 1; i <= iters; i++) {
    const m = trainer.trainFullSimIteration(env, PPO_TRAIN_SEEDS, rewards, hp, 224, false);
    if (i === 1 || i % 4 === 0 || i === iters) {
      rewardCurve.push({
        iteration: m.iteration,
        avgReward: m.avgReward,
        avgSpeedKmh: m.avgSpeedKmh,
        crashRatePct: m.crashRatePct,
        shieldOverridePct: m.shieldOverridePct,
        policyLoss: m.policyLoss,
        valueLoss: m.valueLoss,
      });
    }
    if (i === 1 || i % 20 === 0 || i === iters) {
      console.log(
        `  iter ${String(i).padStart(3, ' ')} | reward=${m.avgReward.toFixed(1)} speed=${m.avgSpeedKmh.toFixed(1)} km/h crash=${m.crashRatePct.toFixed(1)}%`
      );
    }
  }

  // Evaluate raw PPO (NO safety shield masking) on strictly UNSEEN evaluation seeds
  const checkpointDraft = trainer.serialize(rewards, { trainingMode: 'full-sim' });
  const rawEval = evaluatePolicyOnSeeds(
    'Offline PPO (Raw, No Shield)',
    makeTrainedPpoPolicy(checkpointDraft, { applyShield: false }),
    PPO_EVAL_SEEDS,
    rewards,
    false,
    6,
    380
  );

  const passedBar =
    rawEval.completionRatePct >= PPO_PASS_BAR.minCompletionRatePct &&
    rawEval.crashRatePct <= PPO_PASS_BAR.maxCrashRatePct &&
    rawEval.shieldOverridePct <= PPO_PASS_BAR.maxShieldOverridePct &&
    rawEval.avgSpeedKmh >= 25;

  const checkpoint = trainer.serialize(rewards, {
    trainingMode: 'full-sim',
    evalAvgReward: rawEval.avgReward,
    shieldOverridePct: rawEval.shieldOverridePct,
    lastEvalSummary: rawEval,
  });

  const payload = {
    schemaVersion: 1,
    seed: PPO_SEED,
    shipped: passedBar,
    passBar: PPO_PASS_BAR,
    lockReason: passedBar
      ? null
      : `Unseen eval missed pass bar (completion ${rawEval.completionRatePct}% < ${PPO_PASS_BAR.minCompletionRatePct}% or crash ${rawEval.crashRatePct}% > ${PPO_PASS_BAR.maxCrashRatePct}%). Keeping Reward Driver LOCKED as "Train me" per PRODUCT_SPEC.md §5.`,
    trainSeeds: PPO_TRAIN_SEEDS.map((s) => s.seed),
    evalSeeds: PPO_EVAL_SEEDS.map((s) => s.seed),
    rewardCurve,
    evalSummary: rawEval,
    checkpoint: passedBar ? checkpoint : null,
  };

  const outPath = join(AI_DIR, 'shippedPpoCheckpoint.json');
  writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log(
    `Saved ${outPath}\n  Unseen eval (raw, no shield): completion=${rawEval.completionRatePct}% crash=${rawEval.crashRatePct}% avgReward=${rawEval.avgReward} => shipped=${passedBar}`
  );
}

trainNeatOffline();
trainPpoOffline();
