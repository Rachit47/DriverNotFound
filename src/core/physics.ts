import type { VehicleState } from './types.ts';

export const GRAVITY = 9.81;
export const FIXED_DT = 1 / 60;
export const MAX_STEER_RAD = 0.48; // ~27.5 deg
export const MAX_STEER_RATE = 1.6; // rad/s
export const MAX_ACCEL = 5.5; // m/s²
export const MAX_DECEL = 9.2; // m/s²
export const TTC_MIN_CLOSING_SPEED_MS = 0.05;
/** Physical drive-by-wire / hydraulic actuator ramp rates (normalized pedal units per second). */
export const ACTUATOR_THROTTLE_RATE = 0.9; // max ~5.0 m/s³ on instant stomp; steady cruise ~0.5-2.5 m/s³
export const ACTUATOR_BRAKE_RATE = 0.8; // max ~7.4 m/s³ on normal brake; gentle stop <= 3.5 m/s³
export const ACTUATOR_EMERGENCY_BRAKE_RATE = 9.0; // ~0.11 s hydraulic emergency brake assist

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/** Stopping distance = reaction (v*t) + braking (v² / (2 * μ * g)). */
export function computeStoppingDistance(
  speedMs: number,
  mu: number,
  latencySec = 0.12
): { reaction: number; braking: number; total: number } {
  const v = Math.max(0, speedMs);
  const safeMu = Math.max(0.15, mu);
  const reaction = v * Math.max(0, latencySec);
  const braking = (v * v) / (2 * safeMu * GRAVITY);
  return { reaction, braking, total: reaction + braking };
}

/** Shared relative closing speed (km/h) used by both Unit 1.1's live bench and its formula panel. */
export function computeClosingSpeed(
  egoSpeedKmh: number,
  targetSpeedKmh: number,
  mergeAngleDeg = 0
): number {
  return egoSpeedKmh - targetSpeedKmh * Math.cos((mergeAngleDeg * Math.PI) / 180);
}

/** Shared Chai-Cup jerk model used by both Unit 1.2's live bench and its formula panel. */
export function computeChaiJerk(
  brakeForcePct: number,
  pedalRampSmoothness: number
): { peakDecel: number; rampTimeSec: number; peakJerk: number; spilled: boolean } {
  const force = clamp(brakeForcePct, 0, 100) / 100;
  const smooth = clamp(pedalRampSmoothness, 1, 10);
  const peakDecel = force * 9.0;
  const rampTimeSec = 0.08 + smooth * 0.22;
  const peakJerk = peakDecel / rampTimeSec;
  return {
    peakDecel,
    rampTimeSec,
    peakJerk,
    spilled: peakJerk > 3.5,
  };
}

/**
 * Canonical scalar Time-to-Collision (s) from longitudinal bumper gap and closing speed (vEgo - vTarget).
 * Strictly checks closing speed FIRST: non-closing objects (Δv <= ε) NEVER return 0 — they return Infinity.
 * Only actual contact/overlap while closing (gap <= 0 && Δv > ε) returns 0.
 */
export function computeTtc(distanceM: number, closingSpeedMs: number): number {
  if (!Number.isFinite(distanceM) || !Number.isFinite(closingSpeedMs)) return Infinity;
  if (closingSpeedMs <= TTC_MIN_CLOSING_SPEED_MS) return Infinity;
  if (distanceM <= 0) return 0;
  return distanceM / closingSpeedMs;
}

export interface PathActorPose {
  s: number;
  d: number;
  v: number;
  yaw: number;
  length: number;
  width?: number;
  solid?: boolean;
}

export interface PathTtcDetail {
  ttc: number;
  gapM: number;
  closingMs: number;
}

/**
 * Canonical path-corridor Time-to-Collision for an ego car against one actor.
 * Returns null if the actor is non-solid, behind ego, outside ego's lateral path corridor,
 * or NOT closing (Δv <= TTC_MIN_CLOSING_SPEED_MS). Returns 0 only on actual closing overlap/impact.
 *
 * Used identically by Simulator, Shared Safety Supervisor, 200-Road Eval, and Atlas/UI.
 */
export function computePathTtcDetail(
  ego: Pick<VehicleState, 's' | 'd' | 'v' | 'yaw' | 'length' | 'width'>,
  actor: PathActorPose,
  lateralMarginM = 0.35
): PathTtcDetail | null {
  if (actor.solid === false) return null;
  const ds = actor.s - ego.s;
  const halfLenSum = (ego.length + actor.length) * 0.5;
  // Behind ego or no forward overlap
  if (ds <= -halfLenSum) return null;

  const actorWidth = actor.width ?? 1.9;
  const lateralHalfCorridor = (ego.width + actorWidth) * 0.5 + lateralMarginM;
  if (Math.abs(actor.d - ego.d) >= lateralHalfCorridor) return null;

  const closingMs = ego.v - actor.v * Math.cos(actor.yaw - ego.yaw);
  if (!Number.isFinite(closingMs) || closingMs <= TTC_MIN_CLOSING_SPEED_MS) return null;

  const gapM = ds - halfLenSum;
  // Ignore actors well behind our front bumper center if not overlapping
  if (ds <= 0 && gapM <= -halfLenSum) return null;

  const ttc = computeTtc(gapM, closingMs);
  if (!Number.isFinite(ttc)) return null;
  return { ttc, gapM: Math.max(0, gapM), closingMs };
}

/** Convenience wrapper returning canonical TTC (s) or null when no closing path conflict exists. */
export function computePathTtc(
  ego: Pick<VehicleState, 's' | 'd' | 'v' | 'yaw' | 'length' | 'width'>,
  actor: PathActorPose,
  lateralMarginM = 0.35
): number | null {
  const detail = computePathTtcDetail(ego, actor, lateralMarginM);
  return detail ? detail.ttc : null;
}

/**
 * Find the most urgent closing in-path threat among actors using canonical corridor TTC.
 * Returns null minTtc when no closing obstacle lies in the ego vehicle's path.
 */
export function computeMinPathTtc<T extends PathActorPose>(
  ego: Pick<VehicleState, 's' | 'd' | 'v' | 'yaw' | 'length' | 'width'>,
  actors: readonly T[],
  maxLookaheadM = 95,
  lateralMarginM = 0.35
): { minTtc: number | null; gapM: number; closingMs: number; actor: T | null } {
  let bestTtc: number | null = null;
  let bestGap = 999;
  let bestClosing = 0;
  let bestActor: T | null = null;

  for (const a of actors) {
    if (a.solid === false) continue;
    const ds = a.s - ego.s;
    if (ds > maxLookaheadM) continue;
    const d = computePathTtcDetail(ego, a, lateralMarginM);
    if (!d) continue;
    if (bestTtc === null || d.ttc < bestTtc || (Math.abs(d.ttc - bestTtc) < 1e-6 && d.gapM < bestGap)) {
      bestTtc = d.ttc;
      bestGap = d.gapM;
      bestClosing = d.closingMs;
      bestActor = a;
    }
  }
  return { minTtc: bestTtc, gapM: bestGap, closingMs: bestClosing, actor: bestActor };
}

/** Strict Channel-2 threat color helper. */
export function ttcColor(ttc: number): string {
  if (ttc < 1.0) return '#f43f5e'; // Crimson critical
  if (ttc < 2.4) return '#f59e0b'; // Amber caution
  return '#34d399'; // Emerald safe
}

/** Instantaneous turning radius R from wheelbase L and steering angle δ. */
export function turningRadius(wheelbase: number, steerRad: number): number {
  const t = Math.tan(steerRad);
  if (Math.abs(t) < 1e-4) return Infinity;
  return wheelbase / t;
}

/**
 * Friction circle clamp: ensures sqrt(aLat² + aLong²) <= μg.
 * Returns clamped accelerations and whether traction broke (slipping).
 */
export function applyFrictionCircle(
  desiredALong: number,
  desiredALat: number,
  mu: number
): { aLong: number; aLat: number; slipping: boolean; utilization: number } {
  const limit = Math.max(0.15, mu) * GRAVITY;
  const mag = Math.hypot(desiredALong, desiredALat);
  const utilization = mag / limit;
  if (mag <= limit || mag < 1e-9) {
    return { aLong: desiredALong, aLat: desiredALat, slipping: false, utilization };
  }
  const scale = limit / mag;
  // During skid, rear/front grip loses lateral authority slightly (understeer feel)
  return {
    aLong: desiredALong * scale * 0.96,
    aLat: desiredALat * scale * 0.86,
    slipping: true,
    utilization,
  };
}

/**
 * Step a vehicle forward by fixed dt using the Kinematic Bicycle Model + Friction Circle
 * and physical rate-limited throttle/brake actuator build-up.
 * Tracks true physical Δa / Δt jerk (no display smoothing), separating normal-ride comfort
 * jerk from emergency-braking jerk.
 */
export function stepBicycleVehicle(
  v: VehicleState,
  desiredSteer: number,
  desiredThrottle: number,
  mu: number,
  dt: number = FIXED_DT,
  maxSpeedMs = 36,
  options?: { emergencyBrake?: boolean }
): void {
  const clampedSteerTarget = clamp(desiredSteer, -MAX_STEER_RAD, MAX_STEER_RAD);
  const maxStepDelta = MAX_STEER_RATE * dt;
  const deltaDiff = clamp(clampedSteerTarget - v.delta, -maxStepDelta, maxStepDelta);
  v.delta = clamp(v.delta + deltaDiff, -MAX_STEER_RAD, MAX_STEER_RAD);

  const targetTh = clamp(desiredThrottle, -1, 1);
  const isEmergency = Boolean(options?.emergencyBrake) || targetTh <= -0.85;
  const actuatorRate = isEmergency
    ? ACTUATOR_EMERGENCY_BRAKE_RATE
    : targetTh < v.throttle && targetTh < 0
      ? ACTUATOR_BRAKE_RATE
      : ACTUATOR_THROTTLE_RATE;
  const maxThDelta = actuatorRate * dt;
  const th = clamp(v.throttle + clamp(targetTh - v.throttle, -maxThDelta, maxThDelta), -1, 1);
  v.throttle = th;

  const aeroDrag = 0.0028 * v.v * v.v;
  const rawALong = (th >= 0 ? th * MAX_ACCEL : th * MAX_DECEL) - aeroDrag;
  const yawRateRaw = (v.v / Math.max(0.8, v.wheelbase)) * Math.tan(v.delta);
  const rawALat = v.v * yawRateRaw;

  v.mu = mu;
  const grip = applyFrictionCircle(rawALong, rawALat, mu);
  v.aLong = grip.aLong;
  v.aLat = grip.aLat;
  v.slipping = grip.slipping;

  const rawJerk = (v.aLong - v.prevALong) / Math.max(1e-4, dt);
  v.jerk = Number.isFinite(rawJerk) ? rawJerk : 0;
  v.prevALong = v.aLong;

  const prevX = v.x;
  const prevY = v.y;

  v.v = clamp(v.v + v.aLong * dt, 0, maxSpeedMs);
  const effectiveYawRate = v.slipping
    ? yawRateRaw * 0.72 // understeer push wide
    : yawRateRaw;
  v.yaw = wrapAngle(v.yaw + effectiveYawRate * dt);
  v.x += v.v * Math.cos(v.yaw) * dt;
  v.y += v.v * Math.sin(v.yaw) * dt;

  const stepDist = Math.hypot(v.x - prevX, v.y - prevY);
  if (Number.isFinite(stepDist)) v.distance += stepDist;

  if (v.slipping && v.v > 4) {
    v.skidTrail.push({ x: v.x, y: v.y });
    if (v.skidTrail.length > 90) v.skidTrail.shift();
  }
  v.ticks++;
  const absJerk = Math.abs(v.jerk);
  const jSq = v.jerk * v.jerk;
  v.jerkSqSum += jSq;
  if (absJerk > v.maxJerk) v.maxJerk = absJerk;
  if (isEmergency) {
    v.emergencyJerkSqSum = (v.emergencyJerkSqSum ?? 0) + jSq;
    v.emergencyJerkTicks = (v.emergencyJerkTicks ?? 0) + 1;
    if (absJerk > (v.maxEmergencyJerk ?? 0)) v.maxEmergencyJerk = absJerk;
  } else {
    v.normalJerkSqSum = (v.normalJerkSqSum ?? 0) + jSq;
    v.normalJerkTicks = (v.normalJerkTicks ?? 0) + 1;
    if (absJerk > (v.maxNormalJerk ?? 0)) v.maxNormalJerk = absJerk;
  }
}

/** Pure Pursuit lateral steering law: δ = atan(2 * L * sin(α) / Ld). */
export function purePursuitSteer(
  x: number,
  y: number,
  yaw: number,
  wheelbase: number,
  targetX: number,
  targetY: number,
  lookaheadDist: number
): number {
  const dx = targetX - x;
  const dy = targetY - y;
  const alpha = wrapAngle(Math.atan2(dy, dx) - yaw);
  const ld = Math.max(3.5, lookaheadDist);
  return clamp(Math.atan2(2 * wheelbase * Math.sin(alpha), ld), -MAX_STEER_RAD, MAX_STEER_RAD);
}

/** Stanley front-axle steering law: δ = ψ_e + atan(k * e_ct / (v + ε)). */
export function stanleySteer(
  headingError: number,
  crossTrackError: number,
  speedMs: number,
  gainK = 1.4,
  softEps = 1.5
): number {
  const steer = wrapAngle(headingError) + Math.atan2(gainK * crossTrackError, Math.max(0, speedMs) + softEps);
  return clamp(steer, -MAX_STEER_RAD, MAX_STEER_RAD);
}

export interface PidState {
  integral: number;
  prevError: number;
}

/** Discrete PID controller with anti-windup clamping. */
export function stepPid(
  state: PidState,
  target: number,
  measured: number,
  kp: number,
  ki: number,
  kd: number,
  dt: number = FIXED_DT,
  outMin = -1,
  outMax = 1
): { output: number; p: number; i: number; d: number; error: number } {
  const error = target - measured;
  const p = kp * error;
  const d = kd * ((error - state.prevError) / Math.max(1e-4, dt));
  state.integral = clamp(state.integral + error * dt, -12, 12);
  const i = ki * state.integral;
  state.prevError = error;
  const raw = p + i + d;
  const output = clamp(raw, outMin, outMax);
  // Anti-windup back-off when saturated
  if (raw !== output) {
    state.integral *= 0.96;
  }
  return { output, p, i, d, error };
}
