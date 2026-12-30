import { Float32Mlp, splitCloneDataset, type CloneSample } from '../../ai/behavioralCloning.ts';
import { computePerturbationSaliency } from '../../ai/saliency.ts';
import { clamp } from '../../core/physics.ts';
import { Mulberry32 } from '../../core/prng.ts';

// ================= Unit 4.2: True Bias-Corrected Adam vs Plain GD =================
export interface AdamVsGdState {
  t: number;
  adamX: number;
  adamY: number;
  mX: number;
  mY: number;
  vX: number;
  vY: number;
  mHatX: number;
  vHatSqrtX: number;
  gdX: number;
  gdY: number;
  adamTrail: { x: number; y: number; loss: number }[];
  gdTrail: { x: number; y: number; loss: number }[];
}

export function ravineLoss(x: number, y: number): number {
  // Asymmetric ravine: gentle slope along X, steep cliff along Y
  return 0.25 * x * x + 4.5 * y * y;
}

export function createAdamVsGdState(): AdamVsGdState {
  const startX = -1.9;
  const startY = 0.85;
  const l0 = ravineLoss(startX, startY);
  return {
    t: 0,
    adamX: startX,
    adamY: startY,
    mX: 0,
    mY: 0,
    vX: 0,
    vY: 0,
    mHatX: 0,
    vHatSqrtX: 0,
    gdX: startX,
    gdY: startY,
    adamTrail: [{ x: startX, y: startY, loss: l0 }],
    gdTrail: [{ x: startX, y: startY, loss: l0 }],
  };
}

export function stepAdamVsGd(
  st: AdamVsGdState,
  lr: number,
  beta1 = 0.9,
  beta2 = 0.999,
  eps = 1e-8
): void {
  st.t += 1;
  // Gradients of L(x,y) = 0.25 x^2 + 4.5 y^2
  const gAx = 0.5 * st.adamX;
  const gAy = 9.0 * st.adamY;
  st.mX = beta1 * st.mX + (1 - beta1) * gAx;
  st.mY = beta1 * st.mY + (1 - beta1) * gAy;
  st.vX = beta2 * st.vX + (1 - beta2) * gAx * gAx;
  st.vY = beta2 * st.vY + (1 - beta2) * gAy * gAy;

  const b1Corr = Math.max(1e-6, 1 - Math.pow(beta1, st.t));
  const b2Corr = Math.max(1e-6, 1 - Math.pow(beta2, st.t));
  const mHatX = st.mX / b1Corr;
  const mHatY = st.mY / b1Corr;
  const vHatX = st.vX / b2Corr;
  const vHatY = st.vY / b2Corr;

  st.mHatX = mHatX;
  st.vHatSqrtX = Math.sqrt(vHatX);

  st.adamX = clamp(st.adamX - (lr * mHatX) / (Math.sqrt(vHatX) + eps), -2.4, 2.4);
  st.adamY = clamp(st.adamY - (lr * mHatY) / (Math.sqrt(vHatY) + eps), -1.4, 1.4);

  // Plain Gradient Descent (same lr scaled modestly so ravine oscillations stay visible)
  const gGx = 0.5 * st.gdX;
  const gGy = 9.0 * st.gdY;
  st.gdX = clamp(st.gdX - lr * gGx, -2.4, 2.4);
  st.gdY = clamp(st.gdY - lr * gGy, -1.4, 1.4);

  st.adamTrail.push({ x: st.adamX, y: st.adamY, loss: ravineLoss(st.adamX, st.adamY) });
  st.gdTrail.push({ x: st.gdX, y: st.gdY, loss: ravineLoss(st.gdX, st.gdY) });
  if (st.adamTrail.length > 75) st.adamTrail.shift();
  if (st.gdTrail.length > 75) st.gdTrail.shift();
}

// ================= Unit 4.3: Real Mini-MLP Overfitting Experiment =================
export interface OverfitResult {
  key: string;
  trainCurve: number[];
  valCurve: number[];
  trainFinal: number;
  valFinal: number;
  mirrorOn: boolean;
  l2Decay: number;
  trainCount: number;
  valCount: number;
}

export function runMiniMlpOverfitExperiment(
  epochs: number,
  l2Level: number,
  hiddenSize = 16,
  mirrorOn?: boolean
): OverfitResult {
  const effectiveMirror = mirrorOn !== undefined ? mirrorOn : l2Level >= 5;
  const clampedHidden = Math.max(4, Math.min(24, Math.round(hiddenSize)));
  const clampedL2 = Math.max(0, Math.min(10, Math.round(l2Level)));
  const l2Decay = clampedL2 === 0 ? 0 : clampedL2 * 0.0022;
  const key = `${epochs}-${clampedL2}-${clampedHidden}-${effectiveMirror ? 1 : 0}`;

  const rng = new Mulberry32(43043);
  const raw: CloneSample[] = [];
  for (let i = 0; i < 42; i++) {
    const f0 = rng.range(0.25, 1);
    const f1 = rng.range(0.25, 1);
    const f2 = rng.range(0.18, 1);
    const f3 = rng.range(0.25, 1);
    const f4 = rng.range(0.25, 1);
    const v = rng.range(0.25, 0.9);
    const lat = rng.range(-0.7, 0.7);
    const head = rng.range(-0.35, 0.35);
    const mu = rng.range(0.45, 0.95);
    const noiseS = rng.gaussian(0, 0.14);
    const noiseT = rng.gaussian(0, 0.12);
    const steer = clamp((f3 - f1) * 0.48 - lat * 0.45 - head * 0.65 + noiseS, -1, 1);
    const throttle = clamp((f2 < 0.34 ? -0.8 : (0.72 - v) * 1.2) + noiseT, -1, 1);
    raw.push({ features: [f0, f1, f2, f3, f4, v, lat, head, mu], steer, throttle });
  }

  const split = splitCloneDataset(raw, 4399, 0.2, effectiveMirror);
  const mlp = new Float32Mlp(9, clampedHidden, 2, new Mulberry32(4311));
  const trainCurve: number[] = [];
  const valCurve: number[] = [];
  const totalEp = Math.max(10, Math.min(100, Math.round(epochs)));

  for (let ep = 1; ep <= totalEp; ep++) {
    const tr = mlp.trainEpoch(split.trainAugmented, 0.032, l2Decay);
    const va = mlp.evaluateLoss(split.valBase);
    trainCurve.push(tr);
    valCurve.push(va);
  }

  return {
    key,
    trainCurve,
    valCurve,
    trainFinal: trainCurve[trainCurve.length - 1] ?? 0,
    valFinal: valCurve[valCurve.length - 1] ?? 0,
    mirrorOn: effectiveMirror,
    l2Decay,
    trainCount: split.trainBase.length,
    valCount: split.valBase.length,
  };
}

// ================= Unit 5.1: Live Input Perturbation Saliency =================
export interface LiveSaliencyResult {
  labels: string[];
  weights: number[];
  steerCmd: number;
  throttleCmd: number;
  topLabel: string;
  topPct: number;
}

export function runLiveSaliencyAttribution(
  threatLane: number,
  isShortcutBot: boolean,
  hazardDistNorm = 0.28
): LiveSaliencyResult {
  // 6 crisp interpretable features: Far L, Near L, Center, Near R, Far R, Road Bend
  const features = [
    threatLane < -0.2 ? 0.42 : 0.9,
    threatLane < -0.2 ? hazardDistNorm : 0.88,
    Math.abs(threatLane) <= 0.2 ? hazardDistNorm : 0.86,
    threatLane > 0.2 ? hazardDistNorm : 0.88,
    threatLane > 0.2 ? 0.42 : 0.9,
    0.58, // road curvature / bend feature
    0.05,
    0.04,
    0.85,
  ];
  const labels = ['Far L', 'Near L', 'Center', 'Near R', 'Far R', 'Road Bend'];

  const honestEval = (x: Float32Array): [number, number] => {
    const leftBlocked = 1 - (x[0] * 0.4 + x[1] * 0.6);
    const rightBlocked = 1 - (x[3] * 0.6 + x[4] * 0.4);
    const centerBlocked = 1 - x[2];
    const steer = clamp((leftBlocked - rightBlocked) * 0.85 + centerBlocked * (leftBlocked < rightBlocked ? -0.35 : 0.35), -0.44, 0.44);
    const throttle = clamp(0.45 - centerBlocked * 1.4 - Math.max(leftBlocked, rightBlocked) * 0.35, -1, 1);
    return [steer, throttle];
  };

  // Real flawed shortcut policy: ignores every obstacle ray and steers purely off Road Bend (index 5)
  const shortcutEval = (x: Float32Array): [number, number] => {
    const steer = clamp((x[5] - 0.3) * 0.95, -0.44, 0.44);
    return [steer, 0.35];
  };

  const fn = isShortcutBot ? shortcutEval : honestEval;
  const baseVec = new Float32Array(features);
  const [steerCmd, throttleCmd] = fn(baseVec);
  const fullWeights = computePerturbationSaliency(features, fn, 0.16);
  const sixRaw = fullWeights.slice(0, 6);
  const sum = sixRaw.reduce((a, b) => a + b, 0) || 1;
  const weights = sixRaw.map((w) => w / sum);

  let topIdx = 0;
  for (let i = 1; i < weights.length; i++) {
    if (weights[i] > weights[topIdx]) topIdx = i;
  }

  return {
    labels,
    weights,
    steerCmd,
    throttleCmd,
    topLabel: labels[topIdx],
    topPct: Math.round(weights[topIdx] * 100),
  };
}
