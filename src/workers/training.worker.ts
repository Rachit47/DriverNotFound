import {
  Float32Mlp,
  makeClonePolicy,
  splitCloneDataset,
  type CloneSample,
  type SerializedMlp,
} from '../ai/behavioralCloning.ts';
import { classicalMathPolicy } from '../ai/classicalController.ts';
import { clamp } from '../core/physics.ts';
import { Mulberry32 } from '../core/prng.ts';
import { CORRIDORS } from '../core/roadSpline.ts';
import { HighwaySimulation } from '../core/simulation.ts';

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

interface DaggerRolloutRequest {
  type: 'dagger-rollout';
  model: SerializedMlp;
  seeds: number[];
  maxSamples?: number;
}

type WorkerRequest = TrainRequest | DaggerRolloutRequest;

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;

  if (msg.type === 'dagger-rollout') {
    const net = Float32Mlp.deserialize(msg.model);
    const studentPolicy = makeClonePolicy(net);
    const collected: CloneSample[] = [];
    const maxSamples = Math.max(12, Math.min(80, msg.maxSamples ?? 36));
    let survivedCount = 0;
    let totalDistance = 0;

    for (const seed of msg.seeds) {
      const corridor = CORRIDORS['hyderabad-orr'];
      const sim = new HighwaySimulation(
        {
          seed,
          corridorId: 'hyderabad-orr',
          weather: 'wet',
          mode: 'battle',
          targetSpeedKmh: 76,
          durationMeters: 380,
          trafficCount: 12,
          laneCount: corridor.lanes,
          laneWidth: corridor.laneWidth,
          chaosRate: 0.3,
          sensorNoiseStd: 0.14,
          sensorDropoutRate: 0.02,
          latencyTicks: 3,
          activePolicies: ['clone'],
        },
        { clone: studentPolicy }
      );

      for (let t = 0; t < 780 && !sim.isFinished; t++) {
        sim.step();
        const ego = sim.egos[0];
        if (!ego || ego.crashed) break;
        // Sample visited states every 18 ticks OR immediately when drifting/low TTC
        const risky = Math.abs(ego.d) > 2.2 || ego.frontTtc < 2.4;
        if ((t % 18 === 0 || (risky && t % 6 === 0)) && collected.length < maxSamples) {
          const feats = sim.extractFeatures(ego);
          const expert = classicalMathPolicy(ego, feats, sim.actors, sim.config, sim.timeSec);
          collected.push({
            features: Array.from(feats),
            steer: clamp(expert.steer / 0.44, -1, 1),
            throttle: clamp(expert.throttle, -1, 1),
            source: 'dagger-expert',
          });
        }
      }
      const ego = sim.egos[0];
      if (ego) {
        totalDistance += ego.s;
        if (!ego.crashed) survivedCount += 1;
      }
    }

    self.postMessage({
      type: 'dagger-done',
      samples: collected,
      seedsTested: msg.seeds.length,
      survivedCount,
      avgDistanceM: Math.round(totalDistance / Math.max(1, msg.seeds.length)),
    });
    return;
  }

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
