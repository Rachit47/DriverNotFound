import { clamp } from './physics.ts';
import type { Mulberry32 } from './prng.ts';

/** 1D Constant-Velocity Kalman Filter (used in Unit 2.4 & sensor tests). */
export class Kalman1D {
  x: number; // position
  v: number; // velocity
  p00 = 2.0;
  p01 = 0.0;
  p10 = 0.0;
  p11 = 2.0;

  constructor(initialX = 0, initialV = 0) {
    this.x = initialX;
    this.v = initialV;
  }

  predict(dt: number, processNoise = 0.8): void {
    this.x += this.v * dt;
    const q = processNoise * processNoise;
    const dt2 = dt * dt;
    const p00 = this.p00 + dt * (this.p10 + this.p01) + dt2 * this.p11 + 0.25 * dt2 * dt2 * q;
    const p01 = this.p01 + dt * this.p11 + 0.5 * dt2 * dt * q;
    const p10 = this.p10 + dt * this.p11 + 0.5 * dt2 * dt * q;
    const p11 = this.p11 + dt2 * q;
    this.p00 = p00;
    this.p01 = p01;
    this.p10 = p10;
    this.p11 = p11;
  }

  update(measuredX: number, measVar: number): { gainX: number; residual: number } {
    const r = Math.max(1e-4, measVar);
    const s = this.p00 + r;
    const k0 = this.p00 / s;
    const k1 = this.p10 / s;
    const residual = measuredX - this.x;
    this.x += k0 * residual;
    this.v += k1 * residual;

    const p00 = (1 - k0) * this.p00;
    const p01 = (1 - k0) * this.p01;
    const p10 = this.p10 - k1 * this.p00;
    const p11 = this.p11 - k1 * this.p01;
    this.p00 = Math.max(1e-5, p00);
    this.p01 = p01;
    this.p10 = p10;
    this.p11 = Math.max(1e-5, p11);
    return { gainX: k0, residual };
  }
}

/** 2D decoupled Constant-Velocity Kalman Filter for highway obstacle tracking. */
export class Kalman2D {
  fx: Kalman1D;
  fy: Kalman1D;

  constructor(x = 0, y = 0, vx = 0, vy = 0) {
    this.fx = new Kalman1D(x, vx);
    this.fy = new Kalman1D(y, vy);
  }

  predict(dt: number, processNoise = 0.9): void {
    this.fx.predict(dt, processNoise);
    this.fy.predict(dt, processNoise);
  }

  update(mx: number, my: number, measStd: number): { rx: number; ry: number } {
    const varM = Math.max(1e-4, measStd * measStd);
    const ux = this.fx.update(mx, varM);
    const uy = this.fy.update(my, varM);
    return { rx: ux.residual, ry: uy.residual };
  }

  get state(): { x: number; y: number; vx: number; vy: number; stdX: number; stdY: number } {
    return {
      x: this.fx.x,
      y: this.fy.x,
      vx: this.fx.v,
      vy: this.fy.v,
      stdX: Math.sqrt(this.fx.p00),
      stdY: Math.sqrt(this.fy.p00),
    };
  }
}

/** Convert probability p in (0, 1) to log-odds. */
export function probToLogOdds(p: number): number {
  const c = clamp(p, 0.001, 0.999);
  return Math.log(c / (1 - c));
}

/** Convert log-odds back to occupancy probability in (0, 1). */
export function logOddsToProb(l: number): number {
  return 1 / (1 + Math.exp(-clamp(l, -10, 10)));
}

/**
 * Simple Occupancy Grid using Bayesian Log-Odds updates (Unit 2.3).
 */
export class OccupancyGrid {
  readonly cols: number;
  readonly rows: number;
  readonly logOdds: Float32Array;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.logOdds = new Float32Array(cols * rows);
  }

  clear(): void {
    this.logOdds.fill(0);
  }

  updateCell(col: number, row: number, occupied: boolean, delta = 0.85): void {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    const idx = row * this.cols + col;
    this.logOdds[idx] = clamp(this.logOdds[idx] + (occupied ? delta : -delta * 0.55), -6, 6);
  }

  getProb(col: number, row: number): number {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return 0.5;
    return logOddsToProb(this.logOdds[row * this.cols + col]);
  }
}

/**
 * 1D/2D Particle Filter localization for Tunnel Wheel-Drift Demo (Unit 2.6).
 */
export interface Particle {
  x: number;
  y: number;
  w: number;
}

export function initParticles(count: number, cx: number, cy: number, spread: number, rng: Mulberry32): Particle[] {
  const out: Particle[] = [];
  const w = 1 / count;
  for (let i = 0; i < count; i++) {
    out.push({
      x: cx + rng.gaussian(0, spread),
      y: cy + rng.gaussian(0, spread * 0.35),
      w,
    });
  }
  return out;
}

export function stepParticles(
  particles: Particle[],
  dx: number,
  dy: number,
  measX: number | null,
  measY: number | null,
  motionNoise: number,
  measStd: number,
  rng: Mulberry32
): { meanX: number; meanY: number; ess: number } {
  let wSum = 0;
  for (const p of particles) {
    p.x += dx + rng.gaussian(0, motionNoise);
    p.y += dy + rng.gaussian(0, motionNoise * 0.45);
    if (measX !== null && measY !== null) {
      const ex = p.x - measX;
      const ey = p.y - measY;
      const inv2v = 1 / (2 * Math.max(0.5, measStd * measStd));
      p.w *= Math.exp(-(ex * ex + ey * ey) * inv2v) + 1e-6;
    }
    wSum += p.w;
  }
  let essInv = 0;
  let meanX = 0;
  let meanY = 0;
  for (const p of particles) {
    p.w = wSum > 0 ? p.w / wSum : 1 / particles.length;
    essInv += p.w * p.w;
    meanX += p.x * p.w;
    meanY += p.y * p.w;
  }
  const ess = essInv > 0 ? 1 / essInv : 0;

  // Low-variance systematic resampling when ESS drops below 50%
  if (measX !== null && ess < particles.length * 0.55) {
    const resampled: Particle[] = [];
    const step = 1 / particles.length;
    let r = rng.range(0, step);
    let c = particles[0].w;
    let idx = 0;
    for (let m = 0; m < particles.length; m++) {
      const u = r + m * step;
      while (u > c && idx < particles.length - 1) {
        idx++;
        c += particles[idx].w;
      }
      resampled.push({
        x: particles[idx].x + rng.gaussian(0, 0.25),
        y: particles[idx].y + rng.gaussian(0, 0.12),
        w: step,
      });
    }
    for (let i = 0; i < particles.length; i++) {
      particles[i] = resampled[i];
    }
  }
  return { meanX, meanY, ess };
}

/**
 * Determine whether point (px, py) lies inside the geometric occlusion shadow cast by
 * a rectangular occluder centered at (ox, oy) with radius occR relative to observer (sx, sy).
 */
export function isPointOccludedByCircle(
  sx: number,
  sy: number,
  px: number,
  py: number,
  ox: number,
  oy: number,
  occR: number
): boolean {
  const vx = px - sx;
  const vy = py - sy;
  const vLen2 = vx * vx + vy * vy;
  if (vLen2 < 1e-4) return false;
  const wx = ox - sx;
  const wy = oy - sy;
  const proj = (wx * vx + wy * vy) / vLen2;
  if (proj <= 0 || proj >= 1) return false;
  const cx = sx + proj * vx;
  const cy = sy + proj * vy;
  const dist2 = (ox - cx) * (ox - cx) + (oy - cy) * (oy - cy);
  return dist2 < occR * occR;
}
