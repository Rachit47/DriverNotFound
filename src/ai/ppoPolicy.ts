import { clamp } from '../core/physics.ts';
import type { PolicyDecisionFn } from '../core/simulation.ts';
import { computePerturbationSaliency } from './saliency.ts';

/**
 * Hand-written Risk-Aware Heuristic Controller (NOT a trained PPO neural network).
 *
 * Honest naming note: This 59-line-style heuristic mirrors the conservative lane-clearance
 * and wet-grip shaping of a trust-region policy so learners can compare a risk-aware
 * baseline alongside Rules, NEAT, and their trained Clone MLP without requiring an external
 * runtime. When a trained `.onnx` policy is added at `public/models/ppo_policy.onnx`,
 * this slot can upgrade to an ONNX PPO Neural Policy.
 */
function evalRiskHeuristic(features: ArrayLike<number>, targetSpeedKmh: number): [number, number] {
  const leftClear = features[0] * 0.45 + features[1] * 0.55;
  const rightClear = features[3] * 0.55 + features[4] * 0.45;
  const centerClear = features[2];
  const latErr = features[6];
  const headErr = features[7];
  const mu = features[8];

  const laneBias = centerClear < 0.62 ? (rightClear - leftClear) * 0.68 : 0;
  const steer = clamp(laneBias - latErr * 0.24 - headErr * 0.58, -0.42, 0.42);

  const desiredNormV = clamp((targetSpeedKmh / 3.6) / 32, 0.3, 1.1) * (mu < 0.5 ? 0.72 : 1.0);
  const throttle = clamp(
    (desiredNormV - features[5]) * 2.8 - (centerClear < 0.45 ? (0.45 - centerClear) * 3.1 : 0),
    -1,
    1
  );
  return [steer, throttle];
}

export const ppoActorPolicy: PolicyDecisionFn = (ego, features, _actors, config) => {
  const [steer, baseThrottle] = evalRiskHeuristic(features, config.targetSpeedKmh);
  const leftClear = features[0] * 0.45 + features[1] * 0.55;
  const rightClear = features[3] * 0.55 + features[4] * 0.45;
  const centerClear = features[2];
  const laneBias = centerClear < 0.62 ? (rightClear - leftClear) * 0.68 : 0;
  const mu = features[8];

  let throttle = baseThrottle;
  let shieldActive = false;
  let stateLabel = 'RISK-CRUISE';
  if (ego.frontTtc < 1.25 || centerClear < 0.17) {
    throttle = -1.0;
    shieldActive = true;
    stateLabel = 'RISK-SHIELD';
  } else if (Math.abs(laneBias) > 0.08) {
    stateLabel = laneBias > 0 ? 'RISK-SHIFT-R' : 'RISK-SHIFT-L';
  } else if (ego.mu < 0.46) {
    throttle = Math.min(throttle, -0.2);
    stateLabel = 'RISK-WET';
  }

  const saliency = computePerturbationSaliency(features, (x) =>
    evalRiskHeuristic(x, config.targetSpeedKmh)
  );

  return {
    steer,
    throttle,
    stateLabel,
    shieldActive,
    saliency,
    counterfactual: shieldActive
      ? `Safety shield overrode Risk Heuristic (TTC ${ego.frontTtc.toFixed(2)} s).`
      : `Risk-Aware Heuristic (hand-coded baseline, no ONNX loaded) at grip μ=${mu.toFixed(2)}.`,
  };
};
