import { computeMinPathTtc, computeStoppingDistance } from './physics.ts';
import type { TrafficActor, VehicleState } from './types.ts';

export const SUPERVISOR_TTC_THRESHOLD_S = 1.35;
export const SUPERVISOR_STOP_DIST_FACTOR = 0.85;
export const SUPERVISOR_CLOSING_SPEED_MIN_MS = 1.5;

export interface SupervisorCommand {
  steer: number;
  throttle: number;
  stateLabel: string;
  shieldActive?: boolean;
  mrmActive?: boolean;
  counterfactual?: string;
  saliency?: number[];
}

export interface SafetySupervisorResult<T extends SupervisorCommand = SupervisorCommand> {
  command: T;
  intervened: boolean;
  reason: string | null;
  minTtcSec: number;
  minGapM: number;
  stoppingDistM: number;
}

/**
 * Single shared external emergency TTC / stopping-distance supervisor.
 * Pure TypeScript, zero React/DOM imports, zero randomness.
 *
 * Used identically across all four autonomous drivers inside Common Safety
 * Supervisor Comparison so every core policy faces the exact same canonical
 * path-corridor TTC and stopping-distance thresholds.
 */
export function applySharedSafetySupervisor<T extends SupervisorCommand>(
  ego: Pick<VehicleState, 's' | 'd' | 'v' | 'mu' | 'yaw' | 'length' | 'width'>,
  actors: readonly TrafficActor[],
  command: T,
  thresholds?: {
    ttcThresholdSec?: number;
    stopDistFactor?: number;
    minClosingSpeedMs?: number;
  }
): SafetySupervisorResult<T> {
  const ttcThreshold = thresholds?.ttcThresholdSec ?? SUPERVISOR_TTC_THRESHOLD_S;
  const stopDistFactor = thresholds?.stopDistFactor ?? SUPERVISOR_STOP_DIST_FACTOR;
  const minClosingMs = thresholds?.minClosingSpeedMs ?? SUPERVISOR_CLOSING_SPEED_MIN_MS;

  const stopDist = computeStoppingDistance(ego.v, ego.mu, 0.14);
  const pathThreat = computeMinPathTtc(ego, actors, 95, 0.35);
  const minTtc = pathThreat.minTtc ?? 99;
  const minGap = pathThreat.gapM;
  const minClosing = pathThreat.closingMs;

  const ttcBreach = pathThreat.minTtc !== null && pathThreat.minTtc < ttcThreshold;
  const stopDistBreach = pathThreat.minTtc !== null && minGap < stopDist.total * stopDistFactor && minClosing > minClosingMs;

  if (ttcBreach || stopDistBreach) {
    const reason = stopDistBreach
      ? `Gap ${Math.max(0, minGap).toFixed(1)} m < ${(stopDist.total * stopDistFactor).toFixed(1)} m safe brake limit`
      : `Time to hit ${minTtc.toFixed(2)} s < ${ttcThreshold.toFixed(2)} s emergency limit`;
    return {
      command: {
        ...command,
        throttle: -1.0,
        shieldActive: true,
        stateLabel: 'SHIELD-BRK',
      },
      intervened: true,
      reason,
      minTtcSec: minTtc,
      minGapM: minGap,
      stoppingDistM: stopDist.total,
    };
  }

  return {
    command,
    intervened: false,
    reason: null,
    minTtcSec: minTtc,
    minGapM: minGap,
    stoppingDistM: stopDist.total,
  };
}
