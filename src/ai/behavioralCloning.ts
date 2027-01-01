import { clamp } from '../core/physics.ts';
import { Mulberry32 } from '../core/prng.ts';
import type { PolicyDecisionFn } from '../core/simulation.ts';
import { computePerturbationSaliency } from './saliency.ts';

export type CloneSampleSource = 'synthetic' | 'human' | 'dagger-expert' | 'dagger-human';

export interface CloneSample {
  features: number[]; // length 9
  steer: number; // [-1, 1]
  throttle: number; // [-1, 1]
  source?: CloneSampleSource;
}

export interface SerializedMlp {
  inputSize: number;
  hiddenSize: number;
  outputSize: number;
  w1: number[];
  b1: number[];
  w2: number[];
  b2: number[];
  samplesTrained: number;
  finalLoss: number;
}

/**
 * Pure Float32Array 2-layer MLP trained from scratch via exact Backprop + Adam + L2 decay.
 * Zero external ML libraries!
 */
export class Float32Mlp {
  readonly inN: number;
  readonly hidN: number;
  readonly outN: number;

  w1: Float32Array;
  b1: Float32Array;
  w2: Float32Array;
  b2: Float32Array;

  // Adam moments
  private mw1: Float32Array;
  private vw1: Float32Array;
  private mb1: Float32Array;
  private vb1: Float32Array;
  private mw2: Float32Array;
  private vw2: Float32Array;
  private mb2: Float32Array;
  private vb2: Float32Array;
  private stepT = 0;

  samplesTrained = 0;
  finalLoss = 0;

  constructor(inN: number, hidN: number, outN: number, rng?: Mulberry32) {
    this.inN = inN;
    this.hidN = hidN;
    this.outN = outN;

    this.w1 = new Float32Array(inN * hidN);
    this.b1 = new Float32Array(hidN);
    this.w2 = new Float32Array(hidN * outN);
    this.b2 = new Float32Array(outN);

    this.mw1 = new Float32Array(this.w1.length);
    this.vw1 = new Float32Array(this.w1.length);
    this.mb1 = new Float32Array(this.b1.length);
    this.vb1 = new Float32Array(this.b1.length);
    this.mw2 = new Float32Array(this.w2.length);
    this.vw2 = new Float32Array(this.w2.length);
    this.mb2 = new Float32Array(this.b2.length);
    this.vb2 = new Float32Array(this.b2.length);

    if (rng) {
      const s1 = Math.sqrt(2 / (inN + hidN));
      for (let i = 0; i < this.w1.length; i++) this.w1[i] = rng.gaussian(0, s1);
      const s2 = Math.sqrt(2 / (hidN + outN));
      for (let i = 0; i < this.w2.length; i++) this.w2[i] = rng.gaussian(0, s2);
    }
  }

  forward(x: ArrayLike<number>): { out: Float32Array; hidden: Float32Array } {
    const hidden = new Float32Array(this.hidN);
    for (let h = 0; h < this.hidN; h++) {
      let sum = this.b1[h];
      const base = h * this.inN;
      for (let i = 0; i < this.inN; i++) {
        sum += this.w1[base + i] * (x[i] ?? 0);
      }
      hidden[h] = Math.tanh(clamp(sum, -12, 12));
    }
    const out = new Float32Array(this.outN);
    for (let o = 0; o < this.outN; o++) {
      let sum = this.b2[o];
      const base = o * this.hidN;
      for (let h = 0; h < this.hidN; h++) {
        sum += this.w2[base + h] * hidden[h];
      }
      out[o] = Math.tanh(clamp(sum, -12, 12));
    }
    return { out, hidden };
  }

  /** Mirror-augment a 9-feature driving sample (Left ↔ Right swap + invert steer/offset/heading). */
  static mirrorSample(s: CloneSample): CloneSample {
    const f = [...s.features];
    if (f.length >= 9) {
      // swap left/right rays
      const f0 = f[0], f1 = f[1], f3 = f[3], f4 = f[4];
      f[0] = f4;
      f[1] = f3;
      f[3] = f1;
      f[4] = f0;
      f[6] = -f[6]; // lateral offset sign
      f[7] = -f[7]; // heading error sign
    }
    return { features: f, steer: -s.steer, throttle: s.throttle };
  }

  /** Train one epoch over a dataset with Adam + L2 decay; returns MSE loss. */
  trainEpoch(
    samples: readonly CloneSample[],
    lr = 0.015,
    l2Decay = 1e-4,
    beta1 = 0.9,
    beta2 = 0.999,
    eps = 1e-8
  ): number {
    if (samples.length === 0) return 0;
    const gw1 = new Float32Array(this.w1.length);
    const gb1 = new Float32Array(this.b1.length);
    const gw2 = new Float32Array(this.w2.length);
    const gb2 = new Float32Array(this.b2.length);

    let totalLoss = 0;
    const invN = 1 / samples.length;

    for (let sIdx = 0; sIdx < samples.length; sIdx++) {
      const sample = samples[sIdx];
      const { out, hidden } = this.forward(sample.features);
      const target = [sample.steer, sample.throttle];

      const dOut = new Float32Array(this.outN);
      for (let o = 0; o < this.outN; o++) {
        const diff = out[o] - target[o];
        totalLoss += diff * diff;
        // d(0.5 * (y-t)^2)/dz = (y-t) * (1 - y^2)
        dOut[o] = diff * (1 - out[o] * out[o]);
        gb2[o] += dOut[o];
        const base = o * this.hidN;
        for (let h = 0; h < this.hidN; h++) {
          gw2[base + h] += dOut[o] * hidden[h];
        }
      }

      for (let h = 0; h < this.hidN; h++) {
        let back = 0;
        for (let o = 0; o < this.outN; o++) {
          back += dOut[o] * this.w2[o * this.hidN + h];
        }
        const dH = back * (1 - hidden[h] * hidden[h]);
        gb1[h] += dH;
        const base = h * this.inN;
        for (let i = 0; i < this.inN; i++) {
          gw1[base + i] += dH * (sample.features[i] ?? 0);
        }
      }
    }

    // Apply Adam update
    this.stepT++;
    const b1Corr = 1 - Math.pow(beta1, this.stepT);
    const b2Corr = 1 - Math.pow(beta2, this.stepT);

    const applyAdam = (p: Float32Array, g: Float32Array, m: Float32Array, v: Float32Array, decay: number) => {
      for (let i = 0; i < p.length; i++) {
        const grad = g[i] * invN + decay * p[i];
        m[i] = beta1 * m[i] + (1 - beta1) * grad;
        v[i] = beta2 * v[i] + (1 - beta2) * grad * grad;
        const mHat = m[i] / b1Corr;
        const vHat = v[i] / b2Corr;
        p[i] -= (lr * mHat) / (Math.sqrt(vHat) + eps);
      }
    };

    applyAdam(this.w1, gw1, this.mw1, this.vw1, l2Decay);
    applyAdam(this.b1, gb1, this.mb1, this.vb1, 0);
    applyAdam(this.w2, gw2, this.mw2, this.vw2, l2Decay);
    applyAdam(this.b2, gb2, this.mb2, this.vb2, 0);

    this.samplesTrained = samples.length;
    this.finalLoss = totalLoss / (samples.length * this.outN);
    return this.finalLoss;
  }

  /** Evaluate MSE loss without modifying weights (used for unseen validation sets). */
  evaluateLoss(samples: readonly CloneSample[]): number {
    if (samples.length === 0) return 0;
    let totalLoss = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const { out } = this.forward(s.features);
      const d0 = out[0] - s.steer;
      const d1 = out[1] - s.throttle;
      totalLoss += d0 * d0 + d1 * d1;
    }
    return totalLoss / (samples.length * this.outN);
  }

  serialize(): SerializedMlp {
    return {
      inputSize: this.inN,
      hiddenSize: this.hidN,
      outputSize: this.outN,
      w1: Array.from(this.w1),
      b1: Array.from(this.b1),
      w2: Array.from(this.w2),
      b2: Array.from(this.b2),
      samplesTrained: this.samplesTrained,
      finalLoss: this.finalLoss,
    };
  }

  static deserialize(data: SerializedMlp): Float32Mlp {
    const net = new Float32Mlp(data.inputSize, data.hiddenSize, data.outputSize);
    net.w1.set(data.w1);
    net.b1.set(data.b1);
    net.w2.set(data.w2);
    net.b2.set(data.b2);
    net.samplesTrained = data.samplesTrained;
    net.finalLoss = data.finalLoss;
    return net;
  }
}

export interface CloneSplitResult {
  trainBase: CloneSample[];
  valBase: CloneSample[];
  trainAugmented: CloneSample[];
  trainIndices: number[];
  valIndices: number[];
}

/**
 * Deterministic 80/20 Train/Validation split (via Mulberry32).
 * Applies Left<->Right mirroring strictly to the training split so
 * mirrored validation copies NEVER leak into training.
 */
export function splitCloneDataset(
  samples: readonly CloneSample[],
  seed: number,
  valRatio = 0.2,
  mirrorTrain = true
): CloneSplitResult {
  const rng = new Mulberry32(seed);
  const indices = samples.map((_, i) => i);
  // Deterministic Fisher-Yates shuffle
  for (let i = indices.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const valCount = samples.length >= 5 ? Math.max(1, Math.round(samples.length * valRatio)) : 0;
  const valIndices = indices.slice(0, valCount);
  const trainIndices = indices.slice(valCount);

  const valBase = valIndices.map((idx) => samples[idx]);
  const trainBase = trainIndices.map((idx) => samples[idx]);
  const trainAugmented = mirrorTrain
    ? [...trainBase, ...trainBase.map(Float32Mlp.mirrorSample)]
    : [...trainBase];

  return { trainBase, valBase, trainAugmented, trainIndices, valIndices };
}

export function makeClonePolicy(mlp: Float32Mlp | null): PolicyDecisionFn {
  return (ego, features) => {
    if (!mlp) {
      // Honest locked state: NEVER disguise hand-coded fallback rules as a trained Clone.
      const baseEval = (x: Float32Array): [number, number] => [
        clamp(-x[6] * 0.25 - x[7] * 0.55, -0.35, 0.35),
        x[2] < 0.25 ? -0.9 : 0.35,
      ];
      const [steer] = baseEval(features);
      return {
        steer,
        throttle: ego.frontTtc < 1.6 ? -0.9 : 0.35,
        stateLabel: 'LOCKED-RULES',
        saliency: computePerturbationSaliency(features, baseEval),
        counterfactual: 'Echo · Behaviour Cloning is LOCKED (not AI). Record a drive and train it in Clone Lab to unlock.',
      };
    }
    const { out } = mlp.forward(features);
    const steer = clamp(out[0] * 0.44, -0.44, 0.44);
    let throttle = clamp(out[1], -1, 1);
    let shieldActive = false;
    let stateLabel = 'AI-TWIN';
    if (ego.frontTtc < 1.1) {
      throttle = -1;
      shieldActive = true;
      stateLabel = 'SHIELD-BRK';
    }
    const saliency = computePerturbationSaliency(features, (x) => {
      const res = mlp.forward(x).out;
      return [clamp(res[0] * 0.44, -0.44, 0.44), clamp(res[1], -1, 1)];
    });
    return {
      steer,
      throttle,
      stateLabel,
      shieldActive,
      saliency,
      counterfactual: shieldActive
        ? `Safety shield saved your Clone (TTC ${ego.frontTtc.toFixed(2)} s).`
        : `Imitating ${mlp.samplesTrained} training frames (loss ${mlp.finalLoss.toFixed(4)}).`,
    };
  };
}
