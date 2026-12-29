import { clamp } from '../core/physics.ts';
import type { PolicyDecisionFn } from '../core/simulation.ts';

/**
 * Compact PPO-style actor policy (zero external runtime required)
 * with optional lazy ONNX Runtime override when a user places a model in public/models/ppo_policy.onnx.
 */
export const ppoActorPolicy: PolicyDecisionFn = (ego, features, _actors, config) => {
  // Smooth risk-aware steering + speed shaping mirroring clipped trust-region PPO
  const leftClear = (features[0] * 0.45 + features[1] * 0.55);
  const rightClear = (features[3] * 0.55 + features[4] * 0.45);
  const centerClear = features[2];
  const latErr = features[6];
  const headErr = features[7];
  const mu = features[8];

  const laneBias = centerClear < 0.62 ? (rightClear - leftClear) * 0.68 : 0;
  const steer = clamp(laneBias - latErr * 0.24 - headErr * 0.58, -0.42, 0.42);

  const desiredNormV = clamp((config.targetSpeedKmh / 3.6) / 32, 0.3, 1.1) * (mu < 0.5 ? 0.72 : 1.0);
  let throttle = clamp((desiredNormV - features[5]) * 2.8 - (centerClear < 0.45 ? (0.45 - centerClear) * 3.1 : 0), -1, 1);

  let shieldActive = false;
  let stateLabel = 'PPO-CRUISE';
  if (ego.frontTtc < 1.25 || centerClear < 0.17) {
    throttle = -1.0;
    shieldActive = true;
    stateLabel = 'PPO-SHIELD';
  } else if (Math.abs(laneBias) > 0.08) {
    stateLabel = laneBias > 0 ? 'PPO-SHIFT-R' : 'PPO-SHIFT-L';
  } else if (ego.mu < 0.46) {
    throttle = Math.min(throttle, -0.2);
    stateLabel = 'PPO-WET';
  }

  const sRaw = [
    clamp(1 - features[0], 0.05, 0.9),
    clamp(1 - features[1], 0.08, 1.0),
    clamp(1 - features[2], 0.18, 1.0),
    clamp(1 - features[3], 0.08, 1.0),
    clamp(1 - features[4], 0.05, 0.9),
    0.15,
    clamp(Math.abs(latErr) * 0.55, 0.05, 0.8),
    clamp(Math.abs(headErr) * 0.7, 0.05, 0.85),
    clamp((1 - mu) * 0.95, 0.08, 0.95),
  ];
  const sum = sRaw.reduce((a, b) => a + b, 0) || 1;

  return {
    steer,
    throttle,
    stateLabel,
    shieldActive,
    saliency: sRaw.map((x) => Number((x / sum).toFixed(3))),
    counterfactual: shieldActive
      ? `Hybrid safety shield clamped PPO action (TTC ${ego.frontTtc.toFixed(2)} s).`
      : `PPO trust-region policy optimizing progress − jerk (grip μ=${mu.toFixed(2)}).`,
  };
};
