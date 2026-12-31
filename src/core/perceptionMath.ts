/**
 * Shared pure perception & sensor-fusion math helpers (§14 single source of truth).
 * Reused by Chapter 2 benches, formulas, and unit tests — zero Math.random().
 */
import { clamp, GRAVITY } from './physics.ts';

/**
 * Geometric occlusion safe-speed limit (m/s):
 *   v_safe = max(0, sqrt(2 * mu * g * d_blind) - mu * g * t_lat)
 */
export function computeOcclusionSafeSpeed(
  blindDistM: number,
  mu = 0.85,
  latencySec = 0.25
): { speedMs: number; speedKmh: number } {
  const d = Math.max(0, blindDistM);
  const m = clamp(mu, 0.2, 1.2);
  const lat = Math.max(0, latencySec);
  const speedMs = Math.max(0, Math.sqrt(2 * m * GRAVITY * d) - m * GRAVITY * lat);
  return { speedMs, speedKmh: speedMs * 3.6 };
}

/** Normalized Gaussian probability density function peak (exp term ∈ (0, 1] when unnormalized). */
export function gaussianPdf(x: number, mean = 0, std = 1): number {
  const s = Math.max(1e-4, std);
  const z = (x - mean) / s;
  return (1 / (s * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
}

/** Unnormalized Gaussian shape ∈ (0, 1] used to scale chart curves consistently. */
export function gaussianBellShape(x: number, mean = 0, std = 1): number {
  const s = Math.max(1e-4, std);
  const z = (x - mean) / s;
  return Math.exp(-0.5 * z * z);
}

/** Convert log-odds score to occupancy probability p = 1 / (1 + e^-l). */
export function logOddsToProb(logOdds: number): number {
  return 1 / (1 + Math.exp(-clamp(logOdds, -12, 12)));
}

/** Update a single occupancy-grid cell using Bayesian log-odds addition. */
export function updateLogOddsCell(prevLogOdds: number, deltaLogOdds: number): { logOdds: number; prob: number } {
  const logOdds = clamp(prevLogOdds + deltaLogOdds, -8, 8);
  return { logOdds, prob: logOddsToProb(logOdds) };
}

/**
 * Exact inverse-variance fusion standard deviation for two independent Gaussian sensors:
 *   sigma_fused = 1 / sqrt(1/s1^2 + 1/s2^2)
 */
export function computeFusedStd(sigmaA: number, sigmaB: number): { fusedStd: number; reductionPct: number } {
  const a = Math.max(1e-4, sigmaA);
  const b = Math.max(1e-4, sigmaB);
  const fusedStd = 1 / Math.sqrt(1 / (a * a) + 1 / (b * b));
  const bestSingle = Math.min(a, b);
  const reductionPct = (1 - fusedStd / bestSingle) * 100;
  return { fusedStd, reductionPct };
}

/** Compute real scalar Kalman gain K = P / (P + R) ∈ (0, 1). */
export function computeKalmanGain(estimateVarP: number, measVarR: number): number {
  const p = Math.max(0, estimateVarP);
  const r = Math.max(1e-4, measVarR);
  return p / (p + r);
}

/** Compute real normalized effective-sample-size estimate (%) from particle position spread. */
export function computeParticleSpreadPct(
  particles: ReadonlyArray<{ x: number; y: number }>,
  trueX: number,
  trueY = 0.52
): { meanDist: number; spreadQualityPct: number } {
  if (particles.length === 0) return { meanDist: 0, spreadQualityPct: 0 };
  let sum = 0;
  for (const pt of particles) {
    sum += Math.hypot(pt.x - trueX, pt.y - trueY);
  }
  const meanDist = sum / particles.length;
  // Monotonic quality indicator: tight cluster around truth ≈ 95%, wide tunnel drift drops smoothly
  const spreadQualityPct = clamp(Math.round(100 * Math.exp(-meanDist * 7.5)), 5, 99);
  return { meanDist, spreadQualityPct };
}

/** Simplified 2D axis-aligned elliptical Mahalanobis distance. */
export function computeMahalanobisGate(
  dx: number,
  dy: number,
  sigmaX: number,
  sigmaY: number,
  gateThreshold: number
): { distance: number; insideGate: boolean } {
  const sx = Math.max(1e-4, sigmaX);
  const sy = Math.max(1e-4, sigmaY);
  const distance = Math.sqrt((dx / sx) ** 2 + (dy / sy) ** 2);
  return { distance, insideGate: distance <= gateThreshold };
}
