import { makeClonePolicy, Float32Mlp, type SerializedMlp } from '../ai/behavioralCloning.ts';
import { classicalMathPolicy, createClassicalMathPolicy } from '../ai/classicalController.ts';
import type { NeatGenome } from '../ai/neatEngine.ts';
import { ppoActorPolicy } from '../ai/ppoPolicy.ts';
import { makeTrainedPpoPolicy, type SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import { makeNeatPolicy } from '../ai/starterChampion.ts';
import { SHIPPED_NEAT_CHAMPION, SHIPPED_PPO_CHECKPOINT } from '../ai/shippedDrivers.ts';
import { WEATHER_META, generateBenchmarkSeedList } from '../core/scenarios.ts';
import { applySharedSafetySupervisor } from '../core/safetySupervisor.ts';
import { HighwaySimulation, type PolicyDecisionFn } from '../core/simulation.ts';
import { wilsonInterval95 } from '../core/stats.ts';
import type {
  BenchmarkFailureCause,
  BenchmarkSeedResult,
  BenchmarkSummary,
  BreakdownStat,
  PolicyId,
  WorstSeedEntry,
} from '../core/types.ts';
import type { SimulationEvent } from '../core/events.ts';

export const BENCHMARK_START_S = 10;
export const BENCHMARK_MIN_SPEED_KMH = 25;

/** Compute deterministic step budget from road length and a safe minimum speed (25 km/h). */
export function computeBenchmarkMaxSteps(durationMeters: number, minSpeedKmh = BENCHMARK_MIN_SPEED_KMH): number {
  const distanceM = Math.max(50, durationMeters - BENCHMARK_START_S);
  const minSpeedMs = Math.max(1, minSpeedKmh) / 3.6;
  return Math.ceil((distanceM / minSpeedMs) * 60);
}

/** Derive failure cause strictly from the recorded terminal simulation event (never guessed from weather). */
export function classifyFailureFromEvents(
  events: readonly SimulationEvent[],
  ego: { crashed: boolean; finished: boolean; slipping: boolean; mu: number }
): BenchmarkFailureCause {
  if (!ego.crashed) {
    return ego.finished ? 'none' : 'timeout';
  }
  const terminal = [...events]
    .reverse()
    .find((e) => e.kind === 'collision' || e.kind === 'off-road');
  if (!terminal) return 'collision';
  if (terminal.kind === 'off-road') return 'off-road';

  const t = terminal.title.toLowerCase();
  if (t.includes('wrong-way')) return 'wrong-way';
  if (t.includes('stalled truck')) return 'stalled-truck';
  if (t.includes('auto-rickshaw')) return 'cutin-auto';
  if (t.includes('bus')) return 'bus';
  if (t.includes('scooter')) return 'scooter';
  if (t.includes('sedan')) return 'sedan';
  if (t.includes('cone')) return 'cone';
  return 'collision';
}

interface BenchmarkRequest {
  type: 'run';
  policies: PolicyId[];
  seedCount?: number;
  shieldParity?: boolean;
  neatChampion?: NeatGenome | null;
  cloneModel?: SerializedMlp | null;
  ppoModel?: SerializedPpoCheckpoint | null;
}

export interface SupervisorCounters {
  interventions: number;
  frames: number;
}

export function wrapWithParityShield(
  baseFn: PolicyDecisionFn,
  counters?: SupervisorCounters
): PolicyDecisionFn {
  return (ego, feats, actors, cfg, t) => {
    const raw = baseFn(ego, feats, actors, cfg, t);
    const supervised = applySharedSafetySupervisor(ego, actors, {
      steer: raw.steer,
      throttle: raw.throttle,
      stateLabel: raw.stateLabel ?? 'RUN',
      shieldActive: false,
      mrmActive: raw.mrmActive,
      counterfactual: raw.counterfactual,
      saliency: raw.saliency,
    });
    if (counters) {
      counters.frames += 1;
      if (supervised.intervened) counters.interventions += 1;
    }
    return supervised.command;
  };
}

/**
 * Build the 4-policy map for either:
 *  - Native Policy Comparison (`shieldParity: false`): each driver's normal built-in behaviour
 *  - Common Safety Supervisor Comparison (`shieldParity: true`): ALL FOUR core policies
 *    (including Atlas with `bypassInternalEmergencyBrake: true`) wrapped identically by SharedSafetySupervisor.
 */
export function buildBenchmarkPolicyMap(args: {
  shieldParity: boolean;
  neatChampion?: NeatGenome | null;
  cloneModel?: SerializedMlp | null;
  ppoModel?: SerializedPpoCheckpoint | null;
  counters?: Record<Exclude<PolicyId, 'manual'>, SupervisorCounters>;
}): Record<Exclude<PolicyId, 'manual'>, PolicyDecisionFn> {
  const neatPolicy = makeNeatPolicy(args.neatChampion ?? SHIPPED_NEAT_CHAMPION);
  const cloneNet = args.cloneModel ? Float32Mlp.deserialize(args.cloneModel) : null;
  const clonePolicy = makeClonePolicy(cloneNet);
  const ppoCkpt = args.ppoModel ?? SHIPPED_PPO_CHECKPOINT;
  const rawRl = ppoCkpt ? makeTrainedPpoPolicy(ppoCkpt, { applyShield: false }) : ppoActorPolicy;

  if (!args.shieldParity) {
    return {
      math: classicalMathPolicy,
      neat: neatPolicy,
      clone: clonePolicy,
      rl: rawRl,
    };
  }

  const mathCore = createClassicalMathPolicy({ bypassInternalEmergencyBrake: true });
  return {
    math: wrapWithParityShield(mathCore, args.counters?.math),
    neat: wrapWithParityShield(neatPolicy, args.counters?.neat),
    clone: wrapWithParityShield(clonePolicy, args.counters?.clone),
    rl: wrapWithParityShield(rawRl, args.counters?.rl),
  };
}

/** Normalize simulator minTtc: if no closing-vehicle conflict occurred (>= 90 s sentinel), return null. */
export function normalizeCensoredMinTtc(rawMinTtc: number): number | null {
  if (!Number.isFinite(rawMinTtc) || rawMinTtc >= 90) return null;
  return Number(Math.max(0, rawMinTtc).toFixed(2));
}

function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return Number(sorted[mid].toFixed(2));
  return Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2));
}

export function summarizeBenchmarkResults(
  policy: PolicyId,
  results: BenchmarkSeedResult[],
  elapsedMs: number,
  maxStepsUsed: number,
  supervisorMode: 'native' | 'common-supervisor' = 'native'
): BenchmarkSummary {
  const n = results.length || 1;
  const survived = results.filter((r) => !r.crashed).length;
  // Separate completed wins from timeouts — timeouts NEVER count as completed!
  const finished = results.filter((r) => r.finished && !r.crashed).length;
  const crashed = results.filter((r) => r.crashed).length;
  const timedOut = results.filter((r) => r.timedOut || (!r.crashed && !r.finished)).length;
  const avgSpeed = results.reduce((s, r) => s + r.avgSpeedKmh, 0) / n;
  const avgJerk = results.reduce((s, r) => s + r.rmsJerk, 0) / n;
  const normalJerks = results
    .map((r) => r.normalRmsJerk)
    .filter((v): v is number => v !== undefined && Number.isFinite(v));
  const emergencyJerks = results
    .map((r) => r.emergencyRmsJerk)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const avgNormalRmsJerk =
    normalJerks.length > 0
      ? Number((normalJerks.reduce((a, b) => a + b, 0) / normalJerks.length).toFixed(2))
      : Number(avgJerk.toFixed(2));
  const avgEmergencyRmsJerk =
    emergencyJerks.length > 0
      ? Number((emergencyJerks.reduce((a, b) => a + b, 0) / emergencyJerks.length).toFixed(2))
      : null;

  // Censored TTC: conflict runs only (null when no closing-vehicle conflict occurred)
  const conflictTtcs = results
    .map((r) => r.minTtc)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const noConflictRuns = results.length - conflictTtcs.length;
  const medianMinTtc = medianOf(conflictTtcs);

  const nearCrashUnder10 = results.filter((r) => r.minTtc !== null && r.minTtc < 1.0).length;
  const nearCrashUnder15 = results.filter((r) => r.minTtc !== null && r.minTtc < 1.5).length;
  const nearCrashUnder20 = results.filter((r) => r.minTtc !== null && r.minTtc < 2.0).length;

  // TTC CDF over ALL runs: conflict-free runs never trigger a threshold <= 6 s
  const ttcCdf: { ttc: number; pct: number }[] = [];
  for (let t = 0; t <= 6; t += 0.25) {
    const cnt = conflictTtcs.filter((v) => v <= t).length;
    ttcCdf.push({ ttc: Number(t.toFixed(2)), pct: Number(((cnt / n) * 100).toFixed(1)) });
  }

  const failureBreakdown: Record<string, number> = {};
  const weatherAgg: Record<string, { total: number; survived: number; completed: number; timedOut: number }> = {};
  const corridorAgg: Record<string, { total: number; survived: number; completed: number; timedOut: number }> = {};
  let excessiveStopCount = 0;
  let totalInterventions = 0;
  let totalFrames = 0;

  for (const r of results) {
    if (r.crashed) {
      failureBreakdown[r.failureCause] = (failureBreakdown[r.failureCause] ?? 0) + 1;
    }
    if (r.avgSpeedKmh < 12) excessiveStopCount += 1;
    totalInterventions += r.supervisorInterventions ?? 0;
    totalFrames += r.totalFrames ?? 0;

    const isFin = r.finished && !r.crashed;
    const isTo = Boolean(r.timedOut || (!r.crashed && !r.finished));

    const wEntry = weatherAgg[r.weather] ?? { total: 0, survived: 0, completed: 0, timedOut: 0 };
    wEntry.total += 1;
    if (!r.crashed) wEntry.survived += 1;
    if (isFin) wEntry.completed += 1;
    if (isTo) wEntry.timedOut += 1;
    weatherAgg[r.weather] = wEntry;

    const cEntry = corridorAgg[r.corridorId] ?? { total: 0, survived: 0, completed: 0, timedOut: 0 };
    cEntry.total += 1;
    if (!r.crashed) cEntry.survived += 1;
    if (isFin) cEntry.completed += 1;
    if (isTo) cEntry.timedOut += 1;
    corridorAgg[r.corridorId] = cEntry;
  }

  const finalizeBreakdown = (
    agg: Record<string, { total: number; survived: number; completed: number; timedOut: number }>
  ): Record<string, BreakdownStat> => {
    const out: Record<string, BreakdownStat> = {};
    for (const [k, v] of Object.entries(agg)) {
      const denom = Math.max(1, v.total);
      out[k] = {
        total: v.total,
        survived: v.survived,
        survivalPct: Number(((v.survived / denom) * 100).toFixed(1)),
        completed: v.completed,
        completionPct: Number(((v.completed / denom) * 100).toFixed(1)),
        timedOut: v.timedOut,
        timeoutPct: Number(((v.timedOut / denom) * 100).toFixed(1)),
      };
    }
    return out;
  };

  const worstSeeds: WorstSeedEntry[] = [...results]
    .sort((a, b) => {
      const aScore = a.crashed ? 0 : a.timedOut ? 1 : 2;
      const bScore = b.crashed ? 0 : b.timedOut ? 1 : 2;
      if (aScore !== bScore) return aScore - bScore;
      const aTtc = a.minTtc ?? 999;
      const bTtc = b.minTtc ?? 999;
      return aTtc - bTtc;
    })
    .slice(0, 5)
    .map((r) => ({
      seed: r.seed,
      corridorId: r.corridorId,
      weather: r.weather,
      policy: r.policy,
      crashed: r.crashed,
      timedOut: Boolean(r.timedOut || (!r.crashed && !r.finished)),
      minTtc: r.minTtc,
      avgSpeedKmh: r.avgSpeedKmh,
      failureCause: r.failureCause,
    }));

  return {
    policy,
    totalSeeds: results.length,
    finishedCount: finished,
    crashedCount: crashed,
    timedOutCount: timedOut,
    maxStepsUsed,
    survivalRatePct: Number(((survived / n) * 100).toFixed(1)),
    completionRatePct: Number(((finished / n) * 100).toFixed(1)),
    timeoutRatePct: Number(((timedOut / n) * 100).toFixed(1)),
    avgSpeedKmh: Number(avgSpeed.toFixed(1)),
    avgRmsJerk: Number(avgJerk.toFixed(2)),
    avgNormalRmsJerk,
    avgEmergencyRmsJerk,
    medianMinTtc,
    noConflictRuns,
    nearCrashUnder10Pct: Number(((nearCrashUnder10 / n) * 100).toFixed(1)),
    nearCrashUnder15Pct: Number(((nearCrashUnder15 / n) * 100).toFixed(1)),
    nearCrashUnder20Pct: Number(((nearCrashUnder20 / n) * 100).toFixed(1)),
    supervisorMode,
    supervisorInterventions: totalInterventions,
    totalFrames,
    supervisorOverridePct:
      totalFrames > 0 ? Number(((totalInterventions / totalFrames) * 100).toFixed(2)) : 0,
    elapsedMs: Math.round(elapsedMs),
    ttcCdf,
    failureBreakdown,
    survivalCi95: wilsonInterval95(survived, results.length),
    completionCi95: wilsonInterval95(finished, results.length),
    timeoutCi95: wilsonInterval95(timedOut, results.length),
    excessiveStopPct: Number(((excessiveStopCount / n) * 100).toFixed(1)),
    weatherBreakdown: finalizeBreakdown(weatherAgg),
    corridorBreakdown: finalizeBreakdown(corridorAgg),
    worstSeeds,
  };
}

if (typeof self !== 'undefined') {
  self.onmessage = (ev: MessageEvent<BenchmarkRequest>) => {
    const msg = ev.data;
    if (msg.type !== 'run') return;

    const t0 = performance.now();
    const shieldParity = Boolean(msg.shieldParity);
    const seeds = generateBenchmarkSeedList().slice(0, Math.min(100, msg.seedCount ?? 100));

    const resultsByPolicy: Record<string, BenchmarkSeedResult[]> = {};
    for (const p of msg.policies) resultsByPolicy[p] = [];

    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      const wm = WEATHER_META[s.weather];
      for (const p of msg.policies) {
        if (p === 'manual') continue;
        const durationMeters = 340;
        const maxSteps = computeBenchmarkMaxSteps(durationMeters);

        const counters: Record<Exclude<PolicyId, 'manual'>, SupervisorCounters> = {
          math: { interventions: 0, frames: 0 },
          neat: { interventions: 0, frames: 0 },
          clone: { interventions: 0, frames: 0 },
          rl: { interventions: 0, frames: 0 },
        };
        const policyMap = buildBenchmarkPolicyMap({
          shieldParity,
          neatChampion: msg.neatChampion,
          cloneModel: msg.cloneModel,
          ppoModel: msg.ppoModel,
          counters,
        });

        const sim = new HighwaySimulation(
          {
            seed: s.seed,
            corridorId: s.corridorId,
            weather: s.weather,
            mode: 'benchmark',
            targetSpeedKmh: 76,
            durationMeters,
            trafficCount: s.trafficCount,
            laneCount: 4,
            laneWidth: 3.5,
            chaosRate: s.chaosRate,
            sensorNoiseStd: wm.noiseStd,
            sensorDropoutRate: wm.dropout,
            latencyTicks: s.weather === 'fog' ? 7 : 3,
            activePolicies: [p],
          },
          policyMap
        );
        let slipTicks = 0;
        for (let t = 0; t < maxSteps && !sim.isFinished; t++) {
          sim.step();
          if (sim.egos[0].slipping) slipTicks++;
        }
        const ego = sim.egos[0];
        const timedOut = !ego.crashed && !ego.finished;
        const durationSec = Math.max(0.1, ego.ticks / 60);
        const rmsJerk = Math.sqrt(ego.jerkSqSum / Math.max(1, ego.ticks));
        const normalRmsJerk =
          (ego.normalJerkTicks ?? 0) > 0
            ? Math.sqrt((ego.normalJerkSqSum ?? 0) / Math.max(1, ego.normalJerkTicks ?? 1))
            : rmsJerk;
        const emergencyRmsJerk =
          (ego.emergencyJerkTicks ?? 0) > 0
            ? Math.sqrt((ego.emergencyJerkSqSum ?? 0) / Math.max(1, ego.emergencyJerkTicks ?? 1))
            : null;
        const failureCause = classifyFailureFromEvents(sim.events, ego);

        resultsByPolicy[p].push({
          seed: s.seed,
          corridorId: s.corridorId,
          weather: s.weather,
          policy: p,
          crashed: ego.crashed,
          finished: ego.finished && !ego.crashed,
          timedOut,
          slippingAtImpact: ego.crashed ? ego.slipping : false,
          minTtc: normalizeCensoredMinTtc(ego.minTtc),
          avgSpeedKmh: Number(((ego.distance / durationSec) * 3.6).toFixed(1)),
          rmsJerk: Number(rmsJerk.toFixed(2)),
          normalRmsJerk: Number(normalRmsJerk.toFixed(2)),
          emergencyRmsJerk: emergencyRmsJerk !== null ? Number(emergencyRmsJerk.toFixed(2)) : null,
          slipTicks,
          durationSec: Number(durationSec.toFixed(1)),
          failureCause,
          supervisorInterventions: counters[p].interventions,
          totalFrames: counters[p].frames || ego.ticks,
        });
      }

      if ((i + 1) % 5 === 0 || i === seeds.length - 1) {
        self.postMessage({
          type: 'progress',
          completedSeeds: i + 1,
          totalSeeds: seeds.length,
          elapsedMs: Math.round(performance.now() - t0),
        });
      }
    }

    const totalElapsed = performance.now() - t0;
    const maxStepsUsed = computeBenchmarkMaxSteps(340);
    const mode = shieldParity ? 'common-supervisor' : 'native';
    const summaries: BenchmarkSummary[] = msg.policies
      .filter((p) => p !== 'manual')
      .map((p) => summarizeBenchmarkResults(p, resultsByPolicy[p] ?? [], totalElapsed, maxStepsUsed, mode));

    self.postMessage({
      type: 'done',
      summaries,
      rows: Object.values(resultsByPolicy).flat(),
      elapsedMs: Math.round(totalElapsed),
    });
  };
}
