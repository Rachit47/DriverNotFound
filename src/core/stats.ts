export interface ConfidenceInterval {
  lowPct: number;
  highPct: number;
}

export interface ExamDriverStatInput {
  name: string;
  crashFreePct: number;
  crashFreeCi95: ConfidenceInterval;
  completionRatePct: number;
  completionCi95: ConfidenceInterval;
  supervisorOverridePct?: number;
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

/**
 * True when two closed 95% confidence intervals touch or overlap.
 * Used to avoid claiming a statistically false "winner" on small or close batches.
 */
export function intervalsOverlap(a: ConfidenceInterval, b: ConfidenceInterval): boolean {
  return a.lowPct <= b.highPct && b.lowPct <= a.highPct;
}

function fmtCi(ci: ConfidenceInterval): string {
  return `[${ci.lowPct.toFixed(1)}–${ci.highPct.toFixed(1)}%]`;
}

/**
 * Produces an exact 3-sentence plain-English Exam summary that respects
 * overlapping Wilson 95% confidence intervals without claiming a false winner.
 */
export function buildExamSummarySentences(
  drivers: ExamDriverStatInput[],
  args: { totalSeeds: number; commonSupervisor: boolean }
): [string, string, string] {
  const n = args.totalSeeds;
  if (drivers.length === 0) {
    return [
      `No driver results are available for this ${n}-road batch yet.`,
      'Run the exam to compare crash-free and completion rates side by side.',
      'Scores only reflect this seeded simulator and never prove real-world highway safety.',
    ];
  }

  const byCrashFree = [...drivers].sort((a, b) => b.crashFreePct - a.crashFreePct);
  const byCompletion = [...drivers].sort((a, b) => b.completionRatePct - a.completionRatePct);
  const cf1 = byCrashFree[0];
  const cf2 = byCrashFree[1];
  const cp1 = byCompletion[0];
  const cp2 = byCompletion[1];

  const s1 =
    cf2 && intervalsOverlap(cf1.crashFreeCi95, cf2.crashFreeCi95)
      ? `No single winner on crash-free rate across ${n} unseen roads — ${cf1.name} (${cf1.crashFreePct.toFixed(1)}%, 95% CI ${fmtCi(cf1.crashFreeCi95)}) and ${cf2.name} (${cf2.crashFreePct.toFixed(1)}%, 95% CI ${fmtCi(cf2.crashFreeCi95)}) overlap within statistical uncertainty.`
      : cf2
        ? `${cf1.name} leads crash-free rate across ${n} unseen roads at ${cf1.crashFreePct.toFixed(1)}% (95% CI ${fmtCi(cf1.crashFreeCi95)}), clearly ahead of ${cf2.name} at ${cf2.crashFreePct.toFixed(1)}% (95% CI ${fmtCi(cf2.crashFreeCi95)}).`
        : `${cf1.name} finished ${cf1.crashFreePct.toFixed(1)}% crash-free across ${n} unseen roads (95% CI ${fmtCi(cf1.crashFreeCi95)}).`;

  const s2 =
    cp2 && intervalsOverlap(cp1.completionCi95, cp2.completionCi95)
      ? `On full route completion, no clear winner separates ${cp1.name} (${cp1.completionRatePct.toFixed(1)}%, 95% CI ${fmtCi(cp1.completionCi95)}) and ${cp2.name} (${cp2.completionRatePct.toFixed(1)}%, 95% CI ${fmtCi(cp2.completionCi95)}).`
      : cp2
        ? `${cp1.name} leads full route completion at ${cp1.completionRatePct.toFixed(1)}% (95% CI ${fmtCi(cp1.completionCi95)}), ahead of ${cp2.name} at ${cp2.completionRatePct.toFixed(1)}% (95% CI ${fmtCi(cp2.completionCi95)}).`
        : `${cp1.name} completed ${cp1.completionRatePct.toFixed(1)}% of roads (95% CI ${fmtCi(cp1.completionCi95)}).`;

  const topRescue = [...drivers].sort(
    (a, b) => (b.supervisorOverridePct ?? 0) - (a.supervisorOverridePct ?? 0)
  )[0];
  const s3 = args.commonSupervisor
    ? topRescue && (topRescue.supervisorOverridePct ?? 0) > 0
      ? `Under the shared Common Safety Supervisor, ${topRescue.name} relied on rescues most (${(topRescue.supervisorOverridePct ?? 0).toFixed(1)}% of frames overridden) — results apply only to this simulator.`
      : 'Under the shared Common Safety Supervisor, zero emergency overrides fired across this batch — results apply only to this simulator.'
    : 'In Native Policy mode, built-in safety layers differ between drivers — switch to Common Supervisor for a level-field safety test.';

  return [s1, s2, s3];
}
