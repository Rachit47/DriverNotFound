import { ppoActorPolicy } from '../ai/ppoPolicy.ts';
import {
  HighwayPpoEnv,
  PPO_EVAL_SEEDS,
  PPO_TRAIN_SEEDS,
  evaluatePolicyOnSeeds,
  type PpoEvalSummary,
} from '../ai/ppoSimEnv.ts';
import {
  DEFAULT_PPO_HYPERPARAMS,
  PpoTrainer,
  makeTrainedPpoPolicy,
  type PpoIterationMetrics,
  type PpoRewardWeights,
  type PpoTrainingMode,
} from '../ai/ppoTrainer.ts';

interface PpoTrainRequest {
  type: 'train' | 'cancel';
  seed?: number;
  iterations?: number;
  rolloutSteps?: number;
  clipEps?: number;
  rewards?: PpoRewardWeights;
  trainingMode?: PpoTrainingMode;
}

let cancelled = false;

self.onmessage = (ev: MessageEvent<PpoTrainRequest>) => {
  const msg = ev.data;
  if (msg.type === 'cancel') {
    cancelled = true;
    return;
  }
  if (msg.type !== 'train' || !msg.rewards) return;

  cancelled = false;
  const trainingMode: PpoTrainingMode = msg.trainingMode === 'quick-practice' ? 'quick-practice' : 'full-sim';
  const iterations = Math.max(2, Math.min(80, msg.iterations ?? 12));
  const rolloutSteps =
    trainingMode === 'full-sim'
      ? Math.max(32, Math.min(160, msg.rolloutSteps ?? 64))
      : Math.max(64, Math.min(256, msg.rolloutSteps ?? 128));
  const hp = { ...DEFAULT_PPO_HYPERPARAMS, clipEps: msg.clipEps ?? 0.2 };
  const rewards = msg.rewards;
  const seed = msg.seed ?? 404600;

  const trainer = new PpoTrainer(seed);
  const env = new HighwayPpoEnv(6, 95);
  const history: PpoIterationMetrics[] = [];

  // Snapshot untrained baseline weights before training so final 4-way comparison is strictly apples-to-apples
  const evalSeeds = PPO_EVAL_SEEDS;
  const untrainedCheckpoint = trainer.serialize(rewards, { trainingMode });

  // Use cooperative chunk loop so 'cancel' interrupts training promptly
  let i = 0;
  const runNext = () => {
    if (cancelled) {
      self.postMessage({ type: 'cancelled', history });
      return;
    }
    i += 1;
    const metrics =
      trainingMode === 'full-sim'
        ? trainer.trainFullSimIteration(env, PPO_TRAIN_SEEDS, rewards, hp, rolloutSteps, false)
        : trainer.trainIteration(rewards, hp, rolloutSteps);

    // Run lightweight unseen eval periodically to keep progress honest & smooth
    if (i === 1 || i % Math.max(2, Math.floor(iterations / 4)) === 0 || i === iterations) {
      const quickEval = evaluatePolicyOnSeeds(
        'Trained PPO (No Shield)',
        makeTrainedPpoPolicy(trainer.serialize(rewards, { trainingMode }), { applyShield: false }),
        evalSeeds.slice(0, 4),
        rewards,
        false,
        6,
        80
      );
      metrics.evalAvgReward = quickEval.avgReward;
    }

    history.push(metrics);

    self.postMessage({
      type: 'progress',
      trainingMode,
      iteration: i,
      totalIterations: iterations,
      metrics,
      history,
    });

    if (i < iterations) {
      setTimeout(runNext, 0);
      return;
    }

    // Final full apples-to-apples comparison on strictly disjoint unseen evaluation seeds
    const heuristicEval = evaluatePolicyOnSeeds(
      'Risk-Aware Heuristic',
      ppoActorPolicy,
      evalSeeds,
      rewards,
      false,
      6,
      95
    );
    const untrainedEval = evaluatePolicyOnSeeds(
      'Untrained PPO',
      makeTrainedPpoPolicy(untrainedCheckpoint, { applyShield: false }),
      evalSeeds,
      rewards,
      false,
      6,
      95
    );
    const trainedRawEval = evaluatePolicyOnSeeds(
      'Trained PPO',
      makeTrainedPpoPolicy(trainer.serialize(rewards, { trainingMode }), { applyShield: false }),
      evalSeeds,
      rewards,
      false,
      6,
      95
    );
    const trainedShieldEval = evaluatePolicyOnSeeds(
      'Trained PPO + Safety Shield',
      makeTrainedPpoPolicy(trainer.serialize(rewards, { trainingMode }), { applyShield: true }),
      evalSeeds,
      rewards,
      true,
      6,
      95
    );
    const comparisons: PpoEvalSummary[] = [heuristicEval, untrainedEval, trainedRawEval, trainedShieldEval];

    const checkpoint = trainer.serialize(rewards, {
      trainingMode,
      evalAvgReward: trainedRawEval.avgReward,
      shieldOverridePct: trainedShieldEval.shieldOverridePct,
      lastEvalSummary: trainedRawEval,
    });

    self.postMessage({
      type: 'done',
      trainingMode,
      checkpoint,
      history,
      comparisons,
    });
  };

  setTimeout(runNext, 0);
};
