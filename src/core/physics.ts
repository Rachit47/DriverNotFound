import type { VehicleState } from './types.ts';

export const GRAVITY = 9.81;
export const FIXED_DT = 1 / 60;
export const MAX_STEER_RAD = 0.48; // ~27.5 deg
export const MAX_STEER_RATE = 1.6; // rad/s
export const MAX_ACCEL = 5.5; // m/s²
export const MAX_DECEL = 9.2; // m/s²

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

/** Time-to-Collision (s) from distance gap and closing speed (vEgo - vTarget). */
export function computeTtc(distanceM: number, closingSpeedMs: number): number {
  if (distanceM <= 0) return 0;
  if (closingSpeedMs <= 0.05) return Infinity;
  return distanceM / closingSpeedMs;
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
 * Step a vehicle forward by fixed dt using the Kinematic Bicycle Model + Friction Circle.
 */
export function stepBicycleVehicle(
  v: VehicleState,
  desiredSteer: number,
  desiredThrottle: number,
  mu: number,
  dt: number = FIXED_DT,
  maxSpeedMs = 36
): void {
  const clampedSteerTarget = clamp(desiredSteer, -MAX_STEER_RAD, MAX_STEER_RAD);
  const maxStepDelta = MAX_STEER_RATE * dt;
  const deltaDiff = clamp(clampedSteerTarget - v.delta, -maxStepDelta, maxStepDelta);
  v.delta = clamp(v.delta + deltaDiff, -MAX_STEER_RAD, MAX_STEER_RAD);

  const th = clamp(desiredThrottle, -1, 1);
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

  const rawJerk = (v.aLong - v.prevALong) / dt;
  v.jerk = Number.isFinite(rawJerk) ? clamp(rawJerk, -80, 80) : 0;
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
  v.jerkSqSum += v.jerk * v.jerk;
  if (Math.abs(v.jerk) > v.maxJerk) v.maxJerk = Math.abs(v.jerk);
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
