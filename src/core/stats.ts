export interface ConfidenceInterval {
  lowPct: number;
  highPct: number;
}

/**
 * Wilson score 95% confidence interval for a binomial proportion (z = 1.95996).
 * Honest even for small sample sizes (N = 25) and edge rates (0% or 100%).
 */
export function wilsonInterval95(successes: number, total: number): ConfidenceInterval {
  const n = Math.max(0, Math.round(total));
  if (n === 0) return { lowPct: 0, highPct: 0 };
  const k = Math.max(0, Math.min(n, successes));
  const z = 1.959963984540054;
  const z2 = z * z;
  const p = k / n;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    lowPct: Number((Math.max(0, center - half) * 100).toFixed(1)),
    highPct: Number((Math.min(1, center + half) * 100).toFixed(1)),
  };
}
