import { Float32Mlp, splitCloneDataset, type CloneSample } from '../ai/behavioralCloning.ts';
import { Mulberry32 } from '../core/prng.ts';

interface TrainRequest {
  type: 'train';
  samples: CloneSample[];
  epochs: number;
  hiddenSize: number;
  lr: number;
  l2Decay: number;
  mirrorAugment: boolean;
  seed: number;
}

self.onmessage = (ev: MessageEvent<TrainRequest>) => {
  const msg = ev.data;
  if (msg.type !== 'train') return;

  const rng = new Mulberry32(msg.seed);
  // Strict deterministic 80/20 split BEFORE mirroring (never leak val mirrors into train!)
  const split = splitCloneDataset(msg.samples, msg.seed ^ 0x2026a1, 0.2, msg.mirrorAugment);

  const mlp = new Float32Mlp(9, Math.max(4, Math.min(32, msg.hiddenSize)), 2, rng);
  const curve: { epoch: number; trainLoss: number; valLoss: number; loss: number }[] = [];

  for (let ep = 1; ep <= msg.epochs; ep++) {
    const trainLoss = mlp.trainEpoch(split.trainAugmented, msg.lr, msg.l2Decay);
    const valLoss = mlp.evaluateLoss(split.valBase);
    curve.push({ epoch: ep, trainLoss, valLoss, loss: trainLoss });

    if (ep === 1 || ep % 4 === 0 || ep === msg.epochs) {
      self.postMessage({
        type: 'progress',
        epoch: ep,
        totalEpochs: msg.epochs,
        trainLoss,
        valLoss,
        loss: trainLoss,
        curve,
      });
    }
  }

  const finalTrainLoss = curve[curve.length - 1]?.trainLoss ?? mlp.finalLoss;
  const finalValLoss = curve[curve.length - 1]?.valLoss ?? 0;

  self.postMessage({
    type: 'done',
    model: mlp.serialize(),
    curve,
    sampleCount: split.trainAugmented.length,
    trainCount: split.trainBase.length,
    valCount: split.valBase.length,
    finalTrainLoss,
    finalValLoss,
  });
};
