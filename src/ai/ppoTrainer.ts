import { clamp } from '../core/physics.ts';
import { Mulberry32 } from '../core/prng.ts';
import type { PolicyDecisionFn } from '../core/simulation.ts';
import { HighwayPpoEnv, PPO_TRAIN_SEEDS, type PpoEvalSummary, type PpoScenarioSeed } from './ppoSimEnv.ts';
import { computePerturbationSaliency } from './saliency.ts';

export type PpoTrainingMode = 'full-sim' | 'quick-practice';

export interface PpoRewardWeights {
  forwardPace: number; // default 1.0 (set 0 to induce Timid Parker reward hack!)
  crashPenalty: number; // default 8.0
  smoothness: number; // default 0.35
  laneCentering: number; // default 0.45
}

export const DEFAULT_PPO_REWARDS: PpoRewardWeights = {
  forwardPace: 1.0,
  crashPenalty: 8.0,
  smoothness: 0.35,
  laneCentering: 0.45,
};

export interface PpoHyperparams {
  gamma: number;
  gaeLambda: number;
  clipEps: number;
  lr: number;
  epochsPerBatch: number;
  miniBatchSize: number;
  entropyCoef: number;
  valueCoef: number;
  maxGradNorm: number;
}

export const DEFAULT_PPO_HYPERPARAMS: PpoHyperparams = {
  gamma: 0.98,
  gaeLambda: 0.95,
  clipEps: 0.2,
  lr: 0.008,
  epochsPerBatch: 3,
  miniBatchSize: 32,
  entropyCoef: 0.01,
  valueCoef: 0.5,
  maxGradNorm: 1.0,
};

export interface SerializedPpoCheckpoint {
  schemaVersion: 1 | 2;
  inN: number;
  hidN: number;
  actorW1: number[];
  actorB1: number[];
  actorW2: number[];
  actorB2: number[];
  logStd: [number, number];
  criticW1: number[];
  criticB1: number[];
  criticW2: number[];
  criticB2: number[];
  iterationsTrained: number;
  lastAvgReward: number;
  lastAvgSpeedKmh: number;
  rewardsUsed: PpoRewardWeights;
  trainingMode?: PpoTrainingMode;
  evalAvgReward?: number;
  shieldOverridePct?: number;
  lastEvalSummary?: PpoEvalSummary;
}

export interface PpoRolloutTransition {
  state: Float32Array;
  preTanhAction: [number, number]; // latent z before tanh(z)
  execAction: [number, number]; // exact executed action u = tanh(z) in (-1, 1)
  logProbOld: number;
  reward: number;
  value: number;
  done: boolean;
}

export interface PpoIterationMetrics {
  iteration: number;
  trainingMode: PpoTrainingMode;
  avgReward: number;
  avgSpeedKmh: number;
  crashRatePct: number;
  policyLoss: number;
  valueLoss: number;
  entropy: number;
  shieldOverridePct: number;
  timidParkerDetected: boolean;
  evalAvgReward?: number;
}

/** Log probability density of a diagonal Gaussian sample. */
export function gaussianLogProb(
  action: ArrayLike<number>,
  mean: ArrayLike<number>,
  logStd: ArrayLike<number>
): number {
  let lp = 0;
  for (let i = 0; i < action.length; i++) {
    const ls = clamp(logStd[i], -2.2, 0.5);
    const std = Math.exp(ls);
    const diff = action[i] - mean[i];
    lp += -0.5 * ((diff * diff) / (std * std) + 2 * ls + Math.log(2 * Math.PI));
  }
  return lp;
}

/**
 * Exact tanh-squashed diagonal Gaussian log-probability:
 *   u = tanh(z)  =>  log pi(u|s) = log N(z; mean, std) - sum(log(1 - u^2 + eps))
 * Ensures the log-prob matches the exact bounded action executed in the environment.
 */
export function squashedGaussianLogProb(
  preTanhZ: ArrayLike<number>,
  mean: ArrayLike<number>,
  logStd: ArrayLike<number>
): number {
  let lp = gaussianLogProb(preTanhZ, mean, logStd);
  for (let i = 0; i < preTanhZ.length; i++) {
    const u = Math.tanh(clamp(preTanhZ[i], -12, 12));
    lp -= Math.log(Math.max(1e-6, 1 - u * u));
  }
  return lp;
}

/** Exact Generalized Advantage Estimation (GAE) with normalization. */
export function computeGae(
  rewards: readonly number[],
  values: readonly number[],
  dones: readonly boolean[],
  lastValue: number,
  gamma = 0.98,
  lambda = 0.95
): { advantages: Float32Array; returns: Float32Array } {
  const n = rewards.length;
  const advantages = new Float32Array(n);
  const returns = new Float32Array(n);
  let gae = 0;
  for (let t = n - 1; t >= 0; t--) {
    const mask = dones[t] ? 0 : 1;
    const nextVal = t === n - 1 ? lastValue : values[t + 1];
    const delta = rewards[t] + gamma * nextVal * mask - values[t];
    gae = delta + gamma * lambda * mask * gae;
    advantages[t] = gae;
    returns[t] = gae + values[t];
  }
  // Normalize advantages for stable clipped updates
  let mean = 0;
  for (let i = 0; i < n; i++) mean += advantages[i];
  mean /= Math.max(1, n);
  let variance = 0;
  for (let i = 0; i < n; i++) variance += (advantages[i] - mean) ** 2;
  const std = Math.sqrt(variance / Math.max(1, n)) + 1e-6;
  for (let i = 0; i < n; i++) {
    advantages[i] = clamp((advantages[i] - mean) / std, -5, 5);
  }
  return { advantages, returns };
}

/** Exact PPO Clipped Surrogate Objective value. */
export function computeClippedSurrogate(
  ratio: number,
  advantage: number,
  clipEps = 0.2
): { objective: number; clipped: boolean } {
  const clippedRatio = clamp(ratio, 1 - clipEps, 1 + clipEps);
  const unclipped = ratio * advantage;
  const clippedObj = clippedRatio * advantage;
  return {
    objective: Math.min(unclipped, clippedObj),
    clipped: Math.abs(ratio - clippedRatio) > 1e-9,
  };
}

class AdamBuffer {
  m: Float32Array;
  v: Float32Array;
  t = 0;
  constructor(size: number) {
    this.m = new Float32Array(size);
    this.v = new Float32Array(size);
  }
  step(params: Float32Array, grads: Float32Array, lr: number, maxNorm = 1.0): void {
    this.t += 1;
    let normSq = 0;
    for (let i = 0; i < grads.length; i++) normSq += grads[i] * grads[i];
    const norm = Math.sqrt(normSq);
    const scale = norm > maxNorm ? maxNorm / norm : 1;
    const b1 = 0.9;
    const b2 = 0.999;
    const bc1 = 1 - Math.pow(b1, this.t);
    const bc2 = 1 - Math.pow(b2, this.t);
    for (let i = 0; i < params.length; i++) {
      const g = grads[i] * scale;
      this.m[i] = b1 * this.m[i] + (1 - b1) * g;
      this.v[i] = b2 * this.v[i] + (1 - b2) * g * g;
      const mHat = this.m[i] / bc1;
      const vHat = this.v[i] / bc2;
      params[i] -= (lr * mHat) / (Math.sqrt(vHat) + 1e-8);
    }
  }
}

interface MicroEnvState {
  lat: number; // [-1, 1] lane offset normalized
  heading: number;
  v: number; // m/s
  obsS: number; // distance to next obstacle ahead
  obsLat: number; // obstacle lateral center [-0.7, 0.7]
  obsW: number;
  prevSteer: number;
  mu: number;
  stepCount: number;
}

function resetMicroEnv(rng: Mulberry32): MicroEnvState {
  return {
    lat: rng.range(-0.25, 0.25),
    heading: rng.range(-0.08, 0.08),
    v: rng.range(10, 18),
    obsS: rng.range(24, 52),
    obsLat: rng.pick([-0.55, 0, 0.55]),
    obsW: 0.36,
    prevSteer: 0,
    mu: rng.range(0.55, 0.95),
    stepCount: 0,
  };
}

function obsFromMicroEnv(env: MicroEnvState): Float32Array {
  const f = new Float32Array(9);
  const dNorm = clamp(env.obsS / 68, 0.05, 1);
  const leftHit = env.obsLat < -0.2 ? dNorm : 1;
  const centerHit = Math.abs(env.obsLat) <= 0.25 ? dNorm : 1;
  const rightHit = env.obsLat > 0.2 ? dNorm : 1;
  f[0] = env.obsLat < -0.35 ? Math.min(1, dNorm + 0.1) : 1;
  f[1] = leftHit;
  f[2] = centerHit;
  f[3] = rightHit;
  f[4] = env.obsLat > 0.35 ? Math.min(1, dNorm + 0.1) : 1;
  f[5] = clamp(env.v / 32, 0, 1.5);
  f[6] = clamp(env.lat, -1.2, 1.2);
  f[7] = clamp(env.heading / 0.8, -1.2, 1.2);
  f[8] = clamp(env.mu, 0.2, 1.0);
  return f;
}

/**
 * Genuine compact Gaussian Continuous-Action Actor-Critic PPO trainer
 * (pure TypeScript, deterministic via Mulberry32, zero external ML libs).
 */
export class PpoTrainer {
  readonly inN = 9;
  readonly hidN = 16;

  actorW1: Float32Array;
  actorB1: Float32Array;
  actorW2: Float32Array;
  actorB2: Float32Array;
  logStd: Float32Array;

  criticW1: Float32Array;
  criticB1: Float32Array;
  criticW2: Float32Array;
  criticB2: Float32Array;

  private aOptW1: AdamBuffer;
  private aOptB1: AdamBuffer;
  private aOptW2: AdamBuffer;
  private aOptB2: AdamBuffer;
  private aOptLS: AdamBuffer;
  private cOptW1: AdamBuffer;
  private cOptB1: AdamBuffer;
  private cOptW2: AdamBuffer;
  private cOptB2: AdamBuffer;

  private rng: Mulberry32;
  iterationsTrained = 0;
  lastAvgReward = 0;
  lastAvgSpeedKmh = 0;

  constructor(seed = 404600) {
    this.rng = new Mulberry32(seed);
    this.actorW1 = new Float32Array(this.inN * this.hidN);
    this.actorB1 = new Float32Array(this.hidN);
    this.actorW2 = new Float32Array(this.hidN * 2);
    this.actorB2 = new Float32Array(2);
    this.logStd = new Float32Array([-0.6, -0.6]);

    this.criticW1 = new Float32Array(this.inN * this.hidN);
    this.criticB1 = new Float32Array(this.hidN);
    this.criticW2 = new Float32Array(this.hidN);
    this.criticB2 = new Float32Array(1);

    const s1 = Math.sqrt(2 / (this.inN + this.hidN));
    const s2 = Math.sqrt(2 / (this.hidN + 2));
    for (let i = 0; i < this.actorW1.length; i++) this.actorW1[i] = this.rng.gaussian(0, s1 * 0.7);
    for (let i = 0; i < this.actorW2.length; i++) this.actorW2[i] = this.rng.gaussian(0, s2 * 0.45);
    for (let i = 0; i < this.criticW1.length; i++) this.criticW1[i] = this.rng.gaussian(0, s1 * 0.7);
    for (let i = 0; i < this.criticW2.length; i++) this.criticW2[i] = this.rng.gaussian(0, s2 * 0.45);

    this.aOptW1 = new AdamBuffer(this.actorW1.length);
    this.aOptB1 = new AdamBuffer(this.actorB1.length);
    this.aOptW2 = new AdamBuffer(this.actorW2.length);
    this.aOptB2 = new AdamBuffer(this.actorB2.length);
    this.aOptLS = new AdamBuffer(this.logStd.length);
    this.cOptW1 = new AdamBuffer(this.criticW1.length);
    this.cOptB1 = new AdamBuffer(this.criticB1.length);
    this.cOptW2 = new AdamBuffer(this.criticW2.length);
    this.cOptB2 = new AdamBuffer(this.criticB2.length);
  }

  forwardActor(x: ArrayLike<number>): { mean: [number, number]; hidden: Float32Array } {
    const hidden = new Float32Array(this.hidN);
    for (let h = 0; h < this.hidN; h++) {
      let sum = this.actorB1[h];
      const base = h * this.inN;
      for (let i = 0; i < this.inN; i++) sum += this.actorW1[base + i] * (x[i] ?? 0);
      hidden[h] = Math.tanh(clamp(sum, -10, 10));
    }
    let s0 = this.actorB2[0];
    let s1 = this.actorB2[1];
    for (let h = 0; h < this.hidN; h++) {
      s0 += this.actorW2[h] * hidden[h];
      s1 += this.actorW2[this.hidN + h] * hidden[h];
    }
    return {
      mean: [Math.tanh(clamp(s0, -8, 8)), Math.tanh(clamp(s1, -8, 8))],
      hidden,
    };
  }

  forwardCritic(x: ArrayLike<number>): { value: number; hidden: Float32Array } {
    const hidden = new Float32Array(this.hidN);
    for (let h = 0; h < this.hidN; h++) {
      let sum = this.criticB1[h];
      const base = h * this.inN;
      for (let i = 0; i < this.inN; i++) sum += this.criticW1[base + i] * (x[i] ?? 0);
      hidden[h] = Math.tanh(clamp(sum, -10, 10));
    }
    let v = this.criticB2[0];
    for (let h = 0; h < this.hidN; h++) v += this.criticW2[h] * hidden[h];
    return { value: v, hidden };
  }

  sampleAction(x: ArrayLike<number>): {
    preTanhAction: [number, number];
    action: [number, number];
    logProb: number;
    value: number;
  } {
    const { mean } = this.forwardActor(x);
    const { value } = this.forwardCritic(x);
    const std0 = Math.exp(clamp(this.logStd[0], -2.2, 0.5));
    const std1 = Math.exp(clamp(this.logStd[1], -2.2, 0.5));
    const z0 = clamp(mean[0] + this.rng.gaussian(0, std0), -5.0, 5.0);
    const z1 = clamp(mean[1] + this.rng.gaussian(0, std1), -5.0, 5.0);
    const u0 = Math.tanh(z0);
    const u1 = Math.tanh(z1);
    const lp = squashedGaussianLogProb([z0, z1], mean, this.logStd);
    return { preTanhAction: [z0, z1], action: [u0, u1], logProb: lp, value };
  }

  /** Shared multi-epoch clipped PPO parameter update over a collected rollout buffer. */
  private applyPpoUpdate(
    buf: PpoRolloutTransition[],
    lastVal: number,
    hp: PpoHyperparams
  ): { policyLoss: number; valueLoss: number; entropy: number } {
    const { advantages, returns } = computeGae(
      buf.map((b) => b.reward),
      buf.map((b) => b.value),
      buf.map((b) => b.done),
      lastVal,
      hp.gamma,
      hp.gaeLambda
    );

    let polLossSum = 0;
    let valLossSum = 0;
    let entSum = 0;
    let updateCount = 0;

    for (let ep = 0; ep < hp.epochsPerBatch; ep++) {
      const idx = Array.from({ length: buf.length }, (_, i) => i);
      for (let i = idx.length - 1; i > 0; i--) {
        const j = this.rng.int(0, i);
        const tmp = idx[i];
        idx[i] = idx[j];
        idx[j] = tmp;
      }

      for (let start = 0; start < idx.length; start += hp.miniBatchSize) {
        const batchIdx = idx.slice(start, start + hp.miniBatchSize);
        const invB = 1 / Math.max(1, batchIdx.length);

        const gaW1 = new Float32Array(this.actorW1.length);
        const gaB1 = new Float32Array(this.actorB1.length);
        const gaW2 = new Float32Array(this.actorW2.length);
        const gaB2 = new Float32Array(this.actorB2.length);
        const gaLS = new Float32Array(2);
        const gcW1 = new Float32Array(this.criticW1.length);
        const gcB1 = new Float32Array(this.criticB1.length);
        const gcW2 = new Float32Array(this.criticW2.length);
        const gcB2 = new Float32Array(1);

        for (const bi of batchIdx) {
          const tr = buf[bi];
          const adv = advantages[bi];
          const ret = returns[bi];

          const { mean, hidden: aHid } = this.forwardActor(tr.state);
          const logProb = squashedGaussianLogProb(tr.preTanhAction, mean, this.logStd);
          const ratio = Math.exp(clamp(logProb - tr.logProbOld, -6, 6));
          const { objective, clipped } = computeClippedSurrogate(ratio, adv, hp.clipEps);
          polLossSum += -objective;

          // Base diagonal Gaussian entropy bonus (always regularized even on clipped samples)
          const ls0 = clamp(this.logStd[0], -2.2, 0.5);
          const ls1 = clamp(this.logStd[1], -2.2, 0.5);
          entSum += 0.5 * (1 + Math.log(2 * Math.PI)) * 2 + ls0 + ls1;
          gaLS[0] -= hp.entropyCoef * invB;
          gaLS[1] -= hp.entropyCoef * invB;

          const activeGrad = !clipped || (adv >= 0 && ratio < 1 + hp.clipEps) || (adv < 0 && ratio > 1 - hp.clipEps);
          if (activeGrad) {
            const dMean = [0, 0];
            for (let o = 0; o < 2; o++) {
              const ls = clamp(this.logStd[o], -2.2, 0.5);
              const invVar = Math.exp(-2 * ls);
              const diff = tr.preTanhAction[o] - mean[o];
              const dLpDMean = diff * invVar;
              const dLpDLs = diff * diff * invVar - 1;
              const dL = -ratio * adv * invB;
              const dZ = dL * dLpDMean * (1 - mean[o] * mean[o]);
              dMean[o] = dZ;
              gaB2[o] += dZ;
              for (let h = 0; h < this.hidN; h++) gaW2[o * this.hidN + h] += dZ * aHid[h];
              gaLS[o] += dL * dLpDLs;
            }
            for (let h = 0; h < this.hidN; h++) {
              const back = dMean[0] * this.actorW2[h] + dMean[1] * this.actorW2[this.hidN + h];
              const dH = back * (1 - aHid[h] * aHid[h]);
              gaB1[h] += dH;
              const base = h * this.inN;
              for (let i = 0; i < this.inN; i++) gaW1[base + i] += dH * tr.state[i];
            }
          }

          // Critic value MSE loss gradient
          const { value: vPred, hidden: cHid } = this.forwardCritic(tr.state);
          const vErr = vPred - ret;
          valLossSum += 0.5 * vErr * vErr;
          const dV = hp.valueCoef * vErr * invB;
          gcB2[0] += dV;
          for (let h = 0; h < this.hidN; h++) {
            gcW2[h] += dV * cHid[h];
            const dH = dV * this.criticW2[h] * (1 - cHid[h] * cHid[h]);
            gcB1[h] += dH;
            const base = h * this.inN;
            for (let i = 0; i < this.inN; i++) gcW1[base + i] += dH * tr.state[i];
          }
          updateCount += 1;
        }

        this.aOptW1.step(this.actorW1, gaW1, hp.lr, hp.maxGradNorm);
        this.aOptB1.step(this.actorB1, gaB1, hp.lr, hp.maxGradNorm);
        this.aOptW2.step(this.actorW2, gaW2, hp.lr, hp.maxGradNorm);
        this.aOptB2.step(this.actorB2, gaB2, hp.lr, hp.maxGradNorm);
        this.aOptLS.step(this.logStd, gaLS, hp.lr * 0.5, hp.maxGradNorm);
        this.cOptW1.step(this.criticW1, gcW1, hp.lr * 1.4, hp.maxGradNorm);
        this.cOptB1.step(this.criticB1, gcB1, hp.lr * 1.4, hp.maxGradNorm);
        this.cOptW2.step(this.criticW2, gcW2, hp.lr * 1.4, hp.maxGradNorm);
        this.cOptB2.step(this.criticB2, gcB2, hp.lr * 1.4, hp.maxGradNorm);
      }
    }

    this.logStd[0] = clamp(this.logStd[0], -2.2, 0.5);
    this.logStd[1] = clamp(this.logStd[1], -2.2, 0.5);

    const denom = Math.max(1, updateCount);
    return {
      policyLoss: Number((polLossSum / denom).toFixed(4)),
      valueLoss: Number((valLossSum / denom).toFixed(4)),
      entropy: Number((entSum / denom).toFixed(3)),
    };
  }

  /** Train one PPO iteration directly inside the REAL HighwaySimulation environment. */
  trainFullSimIteration(
    env: HighwayPpoEnv,
    trainSeeds: readonly PpoScenarioSeed[] = PPO_TRAIN_SEEDS,
    rewardsCfg: PpoRewardWeights = DEFAULT_PPO_REWARDS,
    hp: PpoHyperparams = DEFAULT_PPO_HYPERPARAMS,
    rolloutSteps = 96,
    trainWithShield = false
  ): PpoIterationMetrics {
    const buf: PpoRolloutTransition[] = [];
    let sc = trainSeeds[this.rng.int(0, trainSeeds.length - 1)];
    let obs = env.reset(sc);

    let epReward = 0;
    let totalEpReward = 0;
    let epCount = 0;
    let crashCount = 0;
    let speedSum = 0;
    let shieldHits = 0;

    for (let t = 0; t < rolloutSteps; t++) {
      const { preTanhAction, action, logProb, value } = this.sampleAction(obs);
      // Exact bounded action u = tanh(z) executed directly inside HighwaySimulation
      const stepRes = env.step(action[0], action[1], rewardsCfg, trainWithShield);
      if (stepRes.info.shieldOverrode) shieldHits += 1;

      epReward += stepRes.reward;
      speedSum += stepRes.info.speedKmh;
      buf.push({
        state: obs,
        preTanhAction,
        execAction: action,
        logProbOld: logProb,
        reward: stepRes.reward,
        value,
        done: stepRes.done,
      });

      if (stepRes.done) {
        totalEpReward += epReward;
        epCount += 1;
        if (stepRes.info.crashed) crashCount += 1;
        epReward = 0;
        sc = trainSeeds[this.rng.int(0, trainSeeds.length - 1)];
        obs = env.reset(sc);
      } else {
        obs = stepRes.obs;
      }
    }

    const lastVal = this.forwardCritic(obs).value;
    const losses = this.applyPpoUpdate(buf, lastVal, hp);

    this.iterationsTrained += 1;
    const avgReward = epCount > 0 ? totalEpReward / epCount : epReward;
    const avgSpeedKmh = speedSum / Math.max(1, rolloutSteps);
    const crashRatePct = epCount > 0 ? (crashCount / epCount) * 100 : 0;
    const shieldOverridePct = (shieldHits / Math.max(1, rolloutSteps)) * 100;

    this.lastAvgReward = Number(avgReward.toFixed(2));
    this.lastAvgSpeedKmh = Number(avgSpeedKmh.toFixed(1));

    return {
      iteration: this.iterationsTrained,
      trainingMode: 'full-sim',
      avgReward: this.lastAvgReward,
      avgSpeedKmh: this.lastAvgSpeedKmh,
      crashRatePct: Number(crashRatePct.toFixed(1)),
      policyLoss: losses.policyLoss,
      valueLoss: losses.valueLoss,
      entropy: losses.entropy,
      shieldOverridePct: Number(shieldOverridePct.toFixed(1)),
      timidParkerDetected: avgSpeedKmh < 12 && crashRatePct < 10,
    };
  }

  /** Optional Quick Practice Track (simplified corridor) rollout + clipped PPO update. */
  trainIteration(
    rewardsCfg: PpoRewardWeights = DEFAULT_PPO_REWARDS,
    hp: PpoHyperparams = DEFAULT_PPO_HYPERPARAMS,
    rolloutSteps = 128
  ): PpoIterationMetrics {
    const buf: PpoRolloutTransition[] = [];
    let env = resetMicroEnv(this.rng);
    let epReward = 0;
    let totalEpReward = 0;
    let epCount = 0;
    let crashCount = 0;
    let speedSum = 0;
    const dt = 0.12;

    for (let t = 0; t < rolloutSteps; t++) {
      const state = obsFromMicroEnv(env);
      const { preTanhAction, action, logProb, value } = this.sampleAction(state);
      const steer = action[0];
      const thr = action[1];

      const accel = thr * (thr < 0 ? 7.5 * env.mu : 4.2);
      env.v = clamp(env.v + accel * dt, 0, 28);
      env.heading = clamp(env.heading + steer * 0.35 * dt * Math.min(1, env.v / 5), -0.65, 0.65);
      env.lat += Math.sin(env.heading) * env.v * dt * 0.16;
      env.obsS -= env.v * dt;
      env.stepCount += 1;

      const hitWall = Math.abs(env.lat) > 0.96;
      const hitObs = env.obsS <= 2.2 && env.obsS >= -1.8 && Math.abs(env.lat - env.obsLat) < env.obsW;
      const crashed = hitWall || hitObs;
      const cleared = env.obsS < -2.2;
      if (cleared) {
        env.obsS = this.rng.range(28, 54);
        env.obsLat = this.rng.pick([-0.55, 0, 0.55]);
      }

      const steerJerk = Math.abs(steer - env.prevSteer);
      env.prevSteer = steer;
      const speedNorm = env.v / 20;
      const reward =
        rewardsCfg.forwardPace * speedNorm * 1.15 -
        rewardsCfg.smoothness * steerJerk * 0.5 -
        rewardsCfg.laneCentering * Math.abs(env.lat) * 0.35 +
        (cleared ? rewardsCfg.forwardPace * 0.8 : 0) -
        (crashed ? rewardsCfg.crashPenalty : 0);

      epReward += reward;
      speedSum += env.v * 3.6;
      const done = crashed || env.stepCount >= 64;
      buf.push({ state, preTanhAction, execAction: action, logProbOld: logProb, reward, value, done });

      if (done) {
        totalEpReward += epReward;
        epCount += 1;
        if (crashed) crashCount += 1;
        epReward = 0;
        env = resetMicroEnv(this.rng);
      }
    }

    const lastVal = this.forwardCritic(obsFromMicroEnv(env)).value;
    const losses = this.applyPpoUpdate(buf, lastVal, hp);

    this.iterationsTrained += 1;
    const avgReward = epCount > 0 ? totalEpReward / epCount : epReward;
    const avgSpeedKmh = speedSum / Math.max(1, rolloutSteps);
    const crashRatePct = epCount > 0 ? (crashCount / epCount) * 100 : 0;

    this.lastAvgReward = Number(avgReward.toFixed(2));
    this.lastAvgSpeedKmh = Number(avgSpeedKmh.toFixed(1));

    return {
      iteration: this.iterationsTrained,
      trainingMode: 'quick-practice',
      avgReward: this.lastAvgReward,
      avgSpeedKmh: this.lastAvgSpeedKmh,
      crashRatePct: Number(crashRatePct.toFixed(1)),
      policyLoss: losses.policyLoss,
      valueLoss: losses.valueLoss,
      entropy: losses.entropy,
      shieldOverridePct: 0,
      timidParkerDetected: avgSpeedKmh < 8 && crashRatePct < 10,
    };
  }

  serialize(
    rewardsUsed: PpoRewardWeights = DEFAULT_PPO_REWARDS,
    meta?: {
      trainingMode?: PpoTrainingMode;
      evalAvgReward?: number;
      shieldOverridePct?: number;
      lastEvalSummary?: PpoEvalSummary;
    }
  ): SerializedPpoCheckpoint {
    return {
      schemaVersion: 2,
      inN: this.inN,
      hidN: this.hidN,
      actorW1: Array.from(this.actorW1),
      actorB1: Array.from(this.actorB1),
      actorW2: Array.from(this.actorW2),
      actorB2: Array.from(this.actorB2),
      logStd: [this.logStd[0], this.logStd[1]],
      criticW1: Array.from(this.criticW1),
      criticB1: Array.from(this.criticB1),
      criticW2: Array.from(this.criticW2),
      criticB2: Array.from(this.criticB2),
      iterationsTrained: this.iterationsTrained,
      lastAvgReward: this.lastAvgReward,
      lastAvgSpeedKmh: this.lastAvgSpeedKmh,
      rewardsUsed: { ...rewardsUsed },
      trainingMode: meta?.trainingMode ?? 'full-sim',
      evalAvgReward: meta?.evalAvgReward,
      shieldOverridePct: meta?.shieldOverridePct,
      lastEvalSummary: meta?.lastEvalSummary,
    };
  }

  static deserialize(cp: SerializedPpoCheckpoint): PpoTrainer {
    const t = new PpoTrainer(404600);
    t.actorW1.set(cp.actorW1);
    t.actorB1.set(cp.actorB1);
    t.actorW2.set(cp.actorW2);
    t.actorB2.set(cp.actorB2);
    t.logStd.set(cp.logStd);
    t.criticW1.set(cp.criticW1);
    t.criticB1.set(cp.criticB1);
    t.criticW2.set(cp.criticW2);
    t.criticB2.set(cp.criticB2);
    t.iterationsTrained = cp.iterationsTrained;
    t.lastAvgReward = cp.lastAvgReward;
    t.lastAvgSpeedKmh = cp.lastAvgSpeedKmh;
    return t;
  }
}

export function evaluatePpoCriticValue(
  checkpoint: SerializedPpoCheckpoint | null,
  features: ArrayLike<number>
): number | null {
  if (!checkpoint) return null;
  const trainer = PpoTrainer.deserialize(checkpoint);
  return trainer.forwardCritic(features).value;
}

/**
 * Wrap a trained PPO checkpoint into a HighwaySimulation PolicyDecisionFn.
 * Supports toggling the safety shield separately so learners can compare raw
 * Trained PPO vs. Trained PPO + Safety Shield honestly.
 */
export function makeTrainedPpoPolicy(
  checkpoint: SerializedPpoCheckpoint | null,
  options?: { applyShield?: boolean }
): PolicyDecisionFn {
  if (!checkpoint) {
    return () => ({
      steer: 0,
      throttle: -0.6,
      stateLabel: 'PPO UNTRAINED',
      counterfactual: 'Not Trained Yet — train a PPO model inside Evolution Lab first.',
    });
  }
  const trainer = PpoTrainer.deserialize(checkpoint);
  const useShield = options?.applyShield ?? true;
  const modeTag = checkpoint.trainingMode === 'quick-practice' ? 'Quick Practice' : 'Full Highway';
  // Match HighwayPpoEnv's actionRepeat=6 (10 Hz control) for full-sim checkpoints so deploy matches training.
  const holdTicks = checkpoint.trainingMode === 'full-sim' ? 6 : 1;
  const lastAction = new Map<string, { bucket: number; steer: number; throttle: number; saliency: number[] }>();
  return (ego, features, _actors, _cfg, simTimeSec) => {
    const tick = Math.round(simTimeSec * 60);
    const bucket = Math.floor(tick / holdTicks);
    const cached = lastAction.get(ego.id);
    let steer: number;
    let rawThrottle: number;
    let saliency: number[];
    if (holdTicks > 1 && cached && cached.bucket === bucket) {
      steer = cached.steer;
      rawThrottle = cached.throttle;
      saliency = cached.saliency;
    } else {
      const { mean } = trainer.forwardActor(features);
      steer = clamp(mean[0] * 0.44, -0.44, 0.44);
      rawThrottle = clamp(mean[1], -1, 1);
      saliency = computePerturbationSaliency(features, (x) => {
        const m = trainer.forwardActor(x).mean;
        return [clamp(m[0] * 0.44, -0.44, 0.44), clamp(m[1], -1, 1)];
      });
      if (holdTicks > 1) {
        lastAction.set(ego.id, { bucket, steer, throttle: rawThrottle, saliency });
      }
    }
    let throttle = rawThrottle;
    let shieldActive = false;
    let stateLabel = 'TRAINED-PPO';
    if (useShield && ego.frontTtc < 1.15) {
      throttle = -1;
      shieldActive = true;
      stateLabel = 'PPO-SHIELD';
    }
    return {
      steer,
      throttle,
      stateLabel,
      shieldActive,
      saliency,
      counterfactual: shieldActive
        ? `Safety shield stepped in over Trained PPO (${ego.frontTtc.toFixed(2)} s TTC).`
        : `Trained PPO (${modeTag}, ${checkpoint.iterationsTrained} rounds, avg ${checkpoint.lastAvgSpeedKmh.toFixed(0)} km/h).`,
    };
  };
}
