import { Float32Mlp, type CloneSample } from '../ai/behavioralCloning.ts';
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
  const baseSamples = msg.samples;
  const dataset: CloneSample[] = msg.mirrorAugment
    ? [...baseSamples, ...baseSamples.map(Float32Mlp.mirrorSample)]
    : [...baseSamples];

  const mlp = new Float32Mlp(9, Math.max(4, Math.min(32, msg.hiddenSize)), 2, rng);
  const curve: { epoch: number; loss: number }[] = [];

  for (let ep = 1; ep <= msg.epochs; ep++) {
    const loss = mlp.trainEpoch(dataset, msg.lr, msg.l2Decay);
    curve.push({ epoch: ep, loss });
    if (ep === 1 || ep % 5 === 0 || ep === msg.epochs) {
      self.postMessage({
        type: 'progress',
        epoch: ep,
        totalEpochs: msg.epochs,
        loss,
        curve,
      });
    }
  }

  self.postMessage({
    type: 'done',
    model: mlp.serialize(),
    curve,
    sampleCount: dataset.length,
  });
};
