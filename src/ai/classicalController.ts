import { clamp, computePathTtcDetail, computeStoppingDistance, computeTtc, wrapAngle } from '../core/physics.ts';
import { getLaneCenters, getRoadHalfWidth, sampleRoad } from '../core/roadSpline.ts';
import type { PolicyDecisionFn } from '../core/simulation.ts';
import { computeIdmAccel } from '../core/trafficIdmMobil.ts';
import type { FiredRuleInfo, SimConfig, TrafficActor, VehicleState } from '../core/types.ts';
import { computePerturbationSaliency } from './saliency.ts';

/**
 * Classical Autonomous Driving Stack:
 *   1. Frenet multi-lane corridor scoring (forward clearance + progress + comfort bias)
 *   2. IDM car-following cruise control
 *   3. Pure Pursuit / Stanley blended curved-lane tracking
 *   4. Hard TTC + Friction Circle Safety Shield
 *   5. Live perturbation-based saliency & plain-English counterfactual explanation
 */
export const ATLAS_TTC_BRAKE_THRESHOLD_S = 1.35;
export const ATLAS_TTC_YIELD_THRESHOLD_S = 2.5;
export const ATLAS_STOP_DIST_FACTOR = 0.85;
export const ATLAS_CLOSING_SPEED_MIN_MS = 1.5;

export function describeRuleDecision(args: {
  gapM: number;
  stopDistM: number;
  ttcSec: number;
  closingMs: number;
  laneShift: boolean;
  chosenLane: number;
  hasOcclusion: boolean;
  lowGrip: boolean;
}): FiredRuleInfo {
  const g = Math.max(0, args.gapM);
  const s = Math.max(0, args.stopDistM);
  const hasFiniteTtc = Number.isFinite(args.ttcSec) && args.ttcSec < 90;
  const ttc = hasFiniteTtc ? args.ttcSec : 99;
  const ttcSeconds = hasFiniteTtc ? args.ttcSec : null;
  const stopTrigger = g < s * ATLAS_STOP_DIST_FACTOR && args.closingMs > ATLAS_CLOSING_SPEED_MIN_MS;
  const ttcBrakeTrigger = hasFiniteTtc && ttc < ATLAS_TTC_BRAKE_THRESHOLD_S;

  if (ttcBrakeTrigger || stopTrigger) {
    const label = stopTrigger
      ? `Gap ${g.toFixed(0)} m < stopping limit ${(s * ATLAS_STOP_DIST_FACTOR).toFixed(0)} m (stop ${s.toFixed(0)} m), so brake.`
      : `Time to hit ${ttc.toFixed(2)} s < ${ATLAS_TTC_BRAKE_THRESHOLD_S.toFixed(2)} s, so brake.`;
    return {
      action: 'BRAKE',
      label,
      gapM: g,
      stopDistM: s,
      ttcSec: ttc,
      activeRuleId: 'BRAKE',
      activeRuleLabel: 'Emergency Brake',
      conditionText: stopTrigger
        ? `Gap < ${(s * ATLAS_STOP_DIST_FACTOR).toFixed(0)} m`
        : `TTC < ${ATLAS_TTC_BRAKE_THRESHOLD_S.toFixed(2)} s`,
      explanationText: label,
      ttcSeconds,
      brakingDistanceM: s,
    };
  }
  if (hasFiniteTtc && ttc < ATLAS_TTC_YIELD_THRESHOLD_S) {
    const label = `Time to hit ${ttc.toFixed(2)} s < ${ATLAS_TTC_YIELD_THRESHOLD_S.toFixed(2)} s, so slow down.`;
    return {
      action: 'YIELD',
      label,
      gapM: g,
      stopDistM: s,
      ttcSec: ttc,
      activeRuleId: 'YIELD',
      activeRuleLabel: 'Safe Follow',
      conditionText: `TTC < ${ATLAS_TTC_YIELD_THRESHOLD_S.toFixed(2)} s`,
      explanationText: label,
      ttcSeconds,
      brakingDistanceM: s,
    };
  }
  if (args.laneShift) {
    const label = `Lane ${args.chosenLane + 1} has more room, so change lane.`;
    return {
      action: 'OVERTAKE',
      label,
      gapM: g,
      stopDistM: s,
      ttcSec: ttc,
      activeRuleId: 'OVERTAKE',
      activeRuleLabel: 'Lane Overtake',
      conditionText: 'Side lane open',
      explanationText: label,
      ttcSeconds,
      brakingDistanceM: s,
    };
  }
  if (args.lowGrip) {
    const label = 'Road is wet and slippery, so slow down and steer gently.';
    return {
      action: 'SLOW',
      label,
      gapM: g,
      stopDistM: s,
      ttcSec: ttc,
      activeRuleId: 'SLOW',
      activeRuleLabel: 'Grip Caution',
      conditionText: 'Low grip (μ <= 0.42)',
      explanationText: label,
      ttcSeconds,
      brakingDistanceM: s,
    };
  }
  if (args.hasOcclusion) {
    const label = 'Tall vehicle blocks view ahead, so cap speed.';
    return {
      action: 'SLOW',
      label,
      gapM: g,
      stopDistM: s,
      ttcSec: ttc,
      activeRuleId: 'SLOW',
      activeRuleLabel: 'Blind-Spot Caution',
      conditionText: 'View blocked ahead',
      explanationText: label,
      ttcSeconds,
      brakingDistanceM: s,
    };
  }
  const label = `Gap ${g > 90 ? '90+' : g.toFixed(0)} m >= stopping distance ${s.toFixed(0)} m, so cruise.`;
  return {
    action: 'CRUISE',
    label,
    gapM: g,
    stopDistM: s,
    ttcSec: ttc,
    activeRuleId: 'CRUISE',
    activeRuleLabel: 'Clear Cruise',
    conditionText: 'Road clear',
    explanationText: label,
    ttcSeconds,
    brakingDistanceM: s,
  };
}

export interface ClassicalMathPolicyOptions {
  /**
   * When true (used ONLY inside Common Safety Supervisor Comparison),
   * skips the internal hard TTC / stopping-distance emergency brake override
   * so all 4 core policies pass through the exact same external SharedSafetySupervisor.
   * Defaults to false so existing behaviour is 100% unchanged everywhere else.
   */
  bypassInternalEmergencyBrake?: boolean;
}

export function createClassicalMathPolicy(options?: ClassicalMathPolicyOptions): PolicyDecisionFn {
  return (ego, features, actors, config) => classicalMathPolicy(ego, features, actors, config, 0, options);
}

export function classicalMathPolicy(
  ego: VehicleState,
  features: Float32Array,
  actors: readonly TrafficActor[],
  config: SimConfig,
  _simTimeSec = 0,
  options?: ClassicalMathPolicyOptions
) {
  const bypassInternalEmergencyBrake = options?.bypassInternalEmergencyBrake === true;
  const lanes = getLaneCenters(config.corridorId);
  const halfW = getRoadHalfWidth(config.corridorId);
  const targetV = config.targetSpeedKmh / 3.6;
  const stopDist = computeStoppingDistance(ego.v, ego.mu, 0.14);

  // Score every lane by forward clearance, closing risk, and minimal lateral shift
  let bestLaneIdx = 0;
  let bestLaneScore = -Infinity;
  let bestLeadGap = 999;
  let bestLeadClosing = 0;
  let threatName = 'clear road';
  let bestTtcInChosen = 99;

  for (let i = 0; i < lanes.length; i++) {
    const ld = lanes[i];
    let laneGap = 130;
    let laneClosing = 0;
    let laneThreat = 'clear road';
    let laneTtc = 99;
    let blockedSide = false;

    for (const a of actors) {
      if (!a.solid) continue;
      const ds = a.s - ego.s;
      const dd = Math.abs(a.d - ld);

      // Side collision guard for lane changes
      if (Math.abs(ld - ego.d) > 1.8 && ds > -7.5 && ds < 10.5 && Math.abs(a.d - ld) < 2.2) {
        blockedSide = true;
      }

      if (ds > 0 && ds < laneGap && dd < 2.15) {
        const effGap = ds - (ego.length + a.length) * 0.52;
        const closing = ego.v - a.v * Math.cos(a.yaw - ego.yaw);
        const ttc = computeTtc(Math.max(0.1, effGap), closing);
        laneGap = effGap;
        laneClosing = closing;
        laneTtc = ttc;
        laneThreat = a.kind.replace('-', ' ');
      }
    }

    // Small penalty for standing puddles in wet conditions
    let puddlePenalty = 0;
    for (const a of actors) {
      if (a.muOverride !== undefined && a.s > ego.s && a.s - ego.s < 42 && Math.abs(a.d - ld) < 2.1) {
        puddlePenalty += 12;
      }
    }

    const latMoveCost = Math.abs(ld - ego.d) * 2.8;
    const ttcPenalty = laneTtc < 2.2 ? (2.2 - laneTtc) * 32 : 0;
    const score =
      Math.min(laneGap, 110) * 0.85 -
      latMoveCost -
      ttcPenalty -
      puddlePenalty -
      (blockedSide ? 65 : 0) +
      (i <= 1 ? 1.5 : 0); // subtle Indian left-side discipline

    if (score > bestLaneScore) {
      bestLaneScore = score;
      bestLaneIdx = i;
      bestLeadGap = laneGap;
      bestLeadClosing = laneClosing;
      threatName = laneThreat;
      bestTtcInChosen = laneTtc;
    }
  }

  const chosenD = clamp(lanes[bestLaneIdx], -halfW + 1.5, halfW - 1.5);
  const lookahead = clamp(10 + ego.v * 0.62, 11, 24);
  const roadAhead = sampleRoad(config.corridorId, ego.s + lookahead);
  const nx = -Math.sin(roadAhead.yaw);
  const ny = Math.cos(roadAhead.yaw);
  const tx = roadAhead.x + nx * chosenD;
  const ty = roadAhead.y + ny * chosenD;

  // Blended Pure Pursuit + heading stabilization
  const dx = tx - ego.x;
  const dy = ty - ego.y;
  const alpha = wrapAngle(Math.atan2(dy, dx) - ego.yaw);
  let steer = clamp(Math.atan2(2 * ego.wheelbase * Math.sin(alpha), lookahead), -0.44, 0.44);

  // Also check immediate vehicle-lane obstacle for longitudinal IDM safety
  let curLaneGap = 999;
  let curClosing = 0;
  let curTtc = 99;
  let curThreat = 'clear road';
  let hasOcclusion = false;

  for (const a of actors) {
    if (a.occludes && a.s > ego.s && a.s - ego.s < 32 && Math.abs(a.d - ego.d) < 5.0) {
      hasOcclusion = true;
    }
    if (!a.solid) continue;
    const ds = a.s - ego.s;
    if (ds > -ego.length && ds < 95) {
      const detail = computePathTtcDetail(ego, a, 0.35);
      if (detail) {
        if (detail.gapM < curLaneGap) {
          curLaneGap = detail.gapM;
          curClosing = detail.closingMs;
          curThreat = a.kind.replace('-', ' ');
        }
        if (detail.ttc < curTtc) {
          curTtc = detail.ttc;
        }
      } else if (ds > 0 && Math.abs(a.d - ego.d) < 2.25) {
        const gap = Math.max(0, ds - (ego.length + a.length) * 0.5);
        if (gap < curLaneGap) {
          curLaneGap = gap;
          curClosing = ego.v - a.v * Math.cos(a.yaw - ego.yaw);
          curThreat = a.kind.replace('-', ' ');
        }
      }
    }
  }

  // Curve speed limit obeying friction circle budget
  const absCurv = Math.abs(roadAhead.curvature);
  const curveSafeV = absCurv > 0.002 ? Math.sqrt((0.72 * ego.mu * 9.81) / absCurv) : 40;
  const occCapV = hasOcclusion ? Math.min(targetV, 16.5) : targetV;
  const effectiveTargetV = Math.min(targetV, curveSafeV, occCapV);

  const idmA = computeIdmAccel(ego.v, Math.min(curLaneGap, bestLeadGap + 6), curClosing, {
    v0: effectiveTargetV,
    s0: 3.4,
    T: ego.mu < 0.58 ? 1.9 : 1.35,
    a: 2.4,
    b: 3.8,
    delta: 4,
  });

  let throttle = clamp(idmA / 5.5, -1, 1);
  let stateLabel = 'CRUISE';
  let shieldActive = false;
  let mrmActive = false;

  if (Math.abs(chosenD - ego.d) > 1.2) {
    stateLabel = chosenD > ego.d ? 'OVERTAKE-R' : 'OVERTAKE-L';
  }
  if (!bypassInternalEmergencyBrake && (curTtc < ATLAS_TTC_BRAKE_THRESHOLD_S || (curLaneGap < stopDist.total * ATLAS_STOP_DIST_FACTOR && curClosing > ATLAS_CLOSING_SPEED_MIN_MS))) {
    throttle = -1.0;
    shieldActive = true;
    stateLabel = 'SHIELD-BRK';
  } else if (curTtc < ATLAS_TTC_YIELD_THRESHOLD_S || bestTtcInChosen < ATLAS_TTC_YIELD_THRESHOLD_S) {
    throttle = Math.min(throttle, -0.35);
    stateLabel = 'YIELD';
  } else if (hasOcclusion && ego.v > 14.5) {
    throttle = Math.min(throttle, -0.15);
    stateLabel = 'OCCL-SLOW';
  }
  if (ego.mu <= 0.42 && ego.v > 12) {
    throttle = Math.min(throttle, -0.45);
    steer *= 0.72;
    stateLabel = 'HYDROPLANE';
  }

  // Compute real perturbation saliency against the classical surrogate (lane clearances, speed, offset, yaw, grip)
  const evalClassicalProxy = (x: Float32Array): [number, number] => {
    const lClr = Math.min(x[0], x[1]) * 110;
    const cClr = x[2] * 110;
    const rClr = Math.min(x[3], x[4]) * 110;
    const pref = cClr < 48 ? (rClr - lClr) * 0.012 : 0;
    const st = clamp(pref - x[6] * 0.35 - x[7] * 0.62, -0.44, 0.44);
    const vNow = x[5] * 32;
    const muNow = clamp(x[8], 0.2, 1.0);
    const targetEff = Math.min(targetV, muNow < 0.5 ? 14 : targetV);
    const gapEff = Math.max(0.5, x[2] * 68);
    const a = computeIdmAccel(vNow, gapEff, Math.max(0, vNow - 10), {
      v0: targetEff,
      s0: 3.4,
      T: muNow < 0.58 ? 1.9 : 1.35,
      a: 2.4,
      b: 3.8,
      delta: 4,
    });
    return [st, clamp(a / 5.5, -1, 1)];
  };
  const saliency = computePerturbationSaliency(features, evalClassicalProxy);

  const firedRule = describeRuleDecision({
    gapM: curLaneGap,
    stopDistM: stopDist.total,
    ttcSec: Math.min(curTtc, bestTtcInChosen),
    closingMs: curClosing,
    laneShift: Math.abs(chosenD - ego.d) > 1.2,
    chosenLane: bestLaneIdx,
    hasOcclusion,
    lowGrip: ego.mu <= 0.42 && ego.v > 12,
  });

  let counterfactual = firedRule.label;
  if (shieldActive) {
    counterfactual = `BRAKE: ${firedRule.label} (ahead: ${curThreat}).`;
  } else if (Math.abs(chosenD - ego.d) > 1.2) {
    counterfactual = `Lane ${bestLaneIdx + 1} has +${Math.max(0, bestLeadGap - curLaneGap).toFixed(0)} m more room than ${threatName}.`;
  }

  return {
    steer,
    throttle,
    stateLabel,
    shieldActive,
    mrmActive,
    counterfactual,
    saliency,
  };
}
