/**
 * Deterministic Mulberry32 PRNG — zero Math.random() anywhere in core/ai/workers.
 */
export class Mulberry32 {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns an integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Returns a Gaussian sample N(mean, std) using Box-Muller transform. */
  gaussian(mean = 0, std = 1): number {
    const u1 = Math.max(1e-12, this.next());
    const u2 = this.next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * std;
  }

  /** Returns true with given probability p in [0, 1]. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Pick a deterministic element from a non-empty array. */
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length) % items.length];
  }

  /** Fork an independent child stream without mutating parent correlation. */
  fork(salt: number): Mulberry32 {
    return new Mulberry32((this.state ^ Math.imul(salt >>> 0, 0x9e3779b1)) >>> 0);
  }
}

/** Hash an arbitrary string (e.g. UTC date "2026-12-30") into a 32-bit seed. */
export function hashStringToSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Returns today's deterministic UTC Daily Corridor seed & label. */
export function getDailyUtcSeed(date: Date = new Date()): { seed: number; dateKey: string } {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;
  return {
    seed: hashStringToSeed(`DriverNotFound-Daily-${dateKey}`),
    dateKey,
  };
}

const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+5:30 (India Standard Time)
const LAUNCH_EPOCH_IST_DAY = Math.floor((Date.UTC(2026, 11, 20) + IST_OFFSET_MS) / 86_400_000);

/** Returns today's deterministic India Time (IST, UTC+5:30) Daily Road seed, date key, and day number. */
export function getIstDayNumber(date: Date = new Date()): number {
  const istDayIdx = Math.floor((date.getTime() + IST_OFFSET_MS) / 86_400_000);
  return Math.max(1, istDayIdx - LAUNCH_EPOCH_IST_DAY + 1);
}

export function getDailyIstSeed(date: Date = new Date()): { seed: number; dateKey: string; dayNum: number } {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;
  return {
    seed: hashStringToSeed(`DriverNotFound-Daily-IST-${dateKey}`),
    dateKey,
    dayNum: getIstDayNumber(date),
  };
}
