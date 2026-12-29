import { clamp } from './physics.ts';

export interface IdmParams {
  v0: number; // Desired free speed (m/s)
  s0: number; // Minimum jam distance (m)
  T: number; // Safe time headway (s)
  a: number; // Max comfortable acceleration (m/s²)
  b: number; // Comfortable deceleration (m/s²)
  delta: number; // Acceleration exponent
}

export const DEFAULT_IDM: IdmParams = {
  v0: 22,
  s0: 2.8,
  T: 1.4,
  a: 2.2,
  b: 3.0,
  delta: 4,
};

/**
 * Intelligent Driver Model (IDM) longitudinal acceleration.
 */
export function computeIdmAccel(
  v: number,
  gap: number,
  closingRate: number,
  params: IdmParams = DEFAULT_IDM
): number {
  const safeV = Math.max(0, v);
  const v0 = Math.max(0.5, params.v0);
  const freeTerm = 1 - Math.pow(safeV / v0, params.delta);
  if (!Number.isFinite(gap) || gap > 160) {
    return clamp(params.a * freeTerm, -params.b * 2.5, params.a);
  }
  const s = Math.max(0.25, gap);
  const sStar =
    params.s0 + Math.max(0, safeV * params.T + (safeV * closingRate) / (2 * Math.sqrt(params.a * params.b)));
  const intTerm = (sStar / s) * (sStar / s);
  return clamp(params.a * (freeTerm - intTerm), -8.5, params.a);
}

export interface MobilCheck {
  shouldChange: boolean;
  incentive: number;
  safe: boolean;
}

/**
 * MOBIL lane-change politeness criterion.
 * Indian left-side overtaking bias: gently prefers keeping left when equally advantageous.
 */
export function evaluateMobil(
  aSelfCur: number,
  aSelfNew: number,
  aNewBackCur: number,
  aNewBackNew: number,
  aOldBackCur: number,
  aOldBackNew: number,
  politeness = 0.35,
  threshold = 0.25,
  safeDecelLimit = -4.0,
  leftSideBias = 0
): MobilCheck {
  const safe = aNewBackNew >= safeDecelLimit;
  const selfGain = aSelfNew - aSelfCur;
  const othersDelta = aNewBackNew - aNewBackCur + (aOldBackNew - aOldBackCur);
  const incentive = selfGain + politeness * othersDelta + leftSideBias;
  return {
    shouldChange: safe && incentive > threshold,
    incentive,
    safe,
  };
}
