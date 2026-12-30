import {
  DEFAULT_PPO_HYPERPARAMS,
  PpoTrainer,
  type PpoIterationMetrics,
  type PpoRewardWeights,
} from '../ai/ppoTrainer.ts';

interface PpoTrainRequest {
  type: 'train';
  seed: number;
  iterations: number;
  rolloutSteps: number;
  clipEps: number;
  rewards: PpoRewardWeights;
}

self.onmessage = (ev: MessageEvent<PpoTrainRequest>) => {
  const msg = ev.data;
  if (msg.type !== 'train') return;

  const iterations = Math.max(4, Math.min(80, msg.iterations));
  const rolloutSteps = Math.max(64, Math.min(256, msg.rolloutSteps));
  const trainer = new PpoTrainer(msg.seed);
  const history: PpoIterationMetrics[] = [];

  for (let i = 1; i <= iterations; i++) {
    const metrics = trainer.trainIteration(
      msg.rewards,
      { ...DEFAULT_PPO_HYPERPARAMS, clipEps: msg.clipEps },
      rolloutSteps
    );
    history.push(metrics);

    if (i === 1 || i % 2 === 0 || i === iterations) {
      self.postMessage({
        type: 'progress',
        iteration: i,
        totalIterations: iterations,
        metrics,
        history,
      });
    }
  }

  self.postMessage({
    type: 'done',
    checkpoint: trainer.serialize(msg.rewards),
    history,
  });
};
