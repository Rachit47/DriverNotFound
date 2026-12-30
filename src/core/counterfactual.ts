import { HighwaySimulation, type PolicyDecisionFn } from './simulation.ts';
import type { PerceptionQualityMode, PolicyId, SimConfig } from './types.ts';

export type CounterfactualKind =
  | 'shield-toggle'
  | 'kalman-vs-noisy'
  | 'speed-minus-20'
  | 'swap-policy';

export interface CounterfactualOutcome {
  label: string;
  policy: PolicyId;
  perceptionMode: PerceptionQualityMode;
  targetSpeedKmh: number;
  shieldEnabled: boolean;
  crashed: boolean;
  finished: boolean;
  distanceM: number;
  minTtc: number;
  avgSpeedKmh: number;
  rmsJerk: number;
  durationSec: number;
}

export interface CounterfactualComparison {
  kind: CounterfactualKind;
  seed: number;
  changeSummary: string;
  caveat: string;
  original: CounterfactualOutcome;
  counterfactual: CounterfactualOutcome;
  altConfig: SimConfig;
  altPolicy: PolicyId;
}

function wrapWithoutShield(baseFn: PolicyDecisionFn): PolicyDecisionFn {
  return (ego, feats, actors, cfg, t) => {
    const res = baseFn(ego, feats, actors, cfg, t);
    if (res.shieldActive) {
      return {
        ...res,
        throttle: Math.max(0.15, res.throttle),
        shieldActive: false,
        stateLabel: 'NO-SHIELD',
        counterfactual: 'Controlled learning test: TTC safety shield disabled.',
      };
    }
    return res;
  };
}

function runHeadless(
  config: SimConfig,
  policy: PolicyId,
  policyMap: Partial<Record<PolicyId, PolicyDecisionFn>>,
  disableShield: boolean
): CounterfactualOutcome {
  const mapped: Partial<Record<PolicyId, PolicyDecisionFn>> = { ...policyMap };
  if (disableShield && mapped[policy]) {
    mapped[policy] = wrapWithoutShield(mapped[policy]!);
  }
  const sim = new HighwaySimulation({ ...config, activePolicies: [policy], endless: false }, mapped);
  const maxTicks = Math.min(1800, Math.max(900, Math.round(config.durationMeters * 3.5)));
  for (let i = 0; i < maxTicks && !sim.isFinished; i++) {
    sim.step();
  }
  const ego = sim.egos[0];
  const durationSec = Math.max(0.1, ego.ticks / 60);
  const rmsJerk = Math.sqrt(ego.jerkSqSum / Math.max(1, ego.ticks));
  return {
    label: policy,
    policy,
    perceptionMode: config.perceptionMode ?? 'ground-truth',
    targetSpeedKmh: config.targetSpeedKmh,
    shieldEnabled: !disableShield,
    crashed: ego.crashed,
    finished: ego.finished,
    distanceM: Number(ego.s.toFixed(1)),
    minTtc: Number(Math.min(99, ego.minTtc).toFixed(2)),
    avgSpeedKmh: Number(((ego.distance / durationSec) * 3.6).toFixed(1)),
    rmsJerk: Number(rmsJerk.toFixed(2)),
    durationSec: Number(durationSec.toFixed(1)),
  };
}

/**
 * True deterministic same-seed Counterfactual Replay.
 * Actually re-runs HighwaySimulation headlessly with ONE variable flipped —
 * never guesses or fabricates outcomes!
 */
export function runCounterfactualComparison(args: {
  kind: CounterfactualKind;
  baseConfig: SimConfig;
  focusPolicy: PolicyId;
  swapToPolicy?: PolicyId;
  policyMap: Partial<Record<PolicyId, PolicyDecisionFn>>;
}): CounterfactualComparison {
  const { kind, baseConfig, focusPolicy, swapToPolicy = 'math', policyMap } = args;
  const effectivePolicy: PolicyId = focusPolicy === 'manual' ? 'math' : focusPolicy;

  const origOutcome = runHeadless(baseConfig, effectivePolicy, policyMap, false);
  let altConfig: SimConfig = { ...baseConfig };
  let altPolicy: PolicyId = effectivePolicy;
  let disableShield = false;
  let changeSummary = '';

  if (kind === 'shield-toggle') {
    disableShield = true;
    changeSummary = 'TTC Safety Shield turned OFF (controlled in-simulator test)';
  } else if (kind === 'kalman-vs-noisy') {
    const nextMode: PerceptionQualityMode =
      (baseConfig.perceptionMode ?? 'ground-truth') === 'raw-noisy' ? 'fused-kalman' : 'raw-noisy';
    altConfig = { ...baseConfig, perceptionMode: nextMode };
    changeSummary =
      nextMode === 'fused-kalman'
        ? 'Switched Raw Noisy Sensors → Fused Kalman2D World Model'
        : 'Switched to Raw Noisy Sensors (unfiltered jitter)';
  } else if (kind === 'speed-minus-20') {
    const nextSpd = Math.max(36, baseConfig.targetSpeedKmh - 20);
    altConfig = { ...baseConfig, targetSpeedKmh: nextSpd };
    changeSummary = `Reduced Target Speed from ${baseConfig.targetSpeedKmh} → ${nextSpd} km/h`;
  } else {
    altPolicy = swapToPolicy === effectivePolicy ? 'math' : swapToPolicy;
    changeSummary = `Swapped Driver Policy from ${effectivePolicy.toUpperCase()} → ${altPolicy.toUpperCase()}`;
  }

  const cfOutcome = runHeadless(altConfig, altPolicy, policyMap, disableShield);

  return {
    kind,
    seed: baseConfig.seed,
    changeSummary,
    caveat: 'Single-variable deterministic replay on the exact same seed (in-simulator learning test only).',
    original: origOutcome,
    counterfactual: cfOutcome,
    altConfig,
    altPolicy,
  };
}
