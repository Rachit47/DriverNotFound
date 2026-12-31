import { makeClonePolicy, Float32Mlp, type SerializedMlp } from '../ai/behavioralCloning.ts';
import { classicalMathPolicy } from '../ai/classicalController.ts';
import type { NeatGenome } from '../ai/neatEngine.ts';
import { ppoActorPolicy } from '../ai/ppoPolicy.ts';
import { makeTrainedPpoPolicy, type SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import { makeNeatPolicy } from '../ai/starterChampion.ts';
import { SHIPPED_NEAT_CHAMPION, SHIPPED_PPO_CHECKPOINT } from '../ai/shippedDrivers.ts';
import { WEATHER_META, generateBenchmarkSeedList } from '../core/scenarios.ts';
import { computeStoppingDistance, computeTtc } from '../core/physics.ts';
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

function wrapWithParityShield(baseFn: PolicyDecisionFn): PolicyDecisionFn {
  return (ego, feats, actors, cfg, t) => {
    const res = baseFn(ego, feats, actors, cfg, t);
    const stopDist = computeStoppingDistance(ego.v, ego.mu, 0.14);
    let minGap = 999;
    let minClosing = 0;
    let minTtc = 99;
    for (const a of actors) {
      if (!a.solid) continue;
      const ds = a.s - ego.s;
      if (ds > 0 && ds < 85 && Math.abs(a.d - ego.d) < 2.2) {
        const gap = ds - (ego.length + a.length) * 0.52;
        const closing = ego.v - a.v * Math.cos(a.yaw - ego.yaw);
        const ttc = computeTtc(Math.max(0.1, gap), closing);
        if (ttc < minTtc) {
          minTtc = ttc;
          minGap = gap;
          minClosing = closing;
        }
      }
    }
    if (minTtc < 1.35 || (minGap < stopDist.total * 0.85 && minClosing > 1.5)) {
      return { ...res, throttle: -1.0, shieldActive: true, stateLabel: 'SHIELD-BRK' };
    }
    return res;
  };
}

function summarize(policy: PolicyId, results: BenchmarkSeedResult[], elapsedMs: number, maxStepsUsed: number): BenchmarkSummary {
  const n = results.length || 1;
  const survived = results.filter((r) => !r.crashed).length;
  const finished = results.filter((r) => r.finished).length;
  const crashed = results.filter((r) => r.crashed).length;
  const timedOut = results.filter((r) => r.timedOut).length;
  const avgSpeed = results.reduce((s, r) => s + r.avgSpeedKmh, 0) / n;
  const avgJerk = results.reduce((s, r) => s + r.rmsJerk, 0) / n;
  const sortedTtc = results.map((r) => Math.min(8, r.minTtc)).sort((a, b) => a - b);
  const medianMinTtc = sortedTtc[Math.floor(sortedTtc.length / 2)] ?? 0;

  const ttcCdf: { ttc: number; pct: number }[] = [];
  for (let t = 0; t <= 6; t += 0.25) {
    const cnt = sortedTtc.filter((v) => v <= t).length;
    ttcCdf.push({ ttc: Number(t.toFixed(2)), pct: Number(((cnt / n) * 100).toFixed(1)) });
  }

  const failureBreakdown: Record<string, number> = {};
  const weatherAgg: Record<string, { total: number; survived: number }> = {};
  const corridorAgg: Record<string, { total: number; survived: number }> = {};
  let excessiveStopCount = 0;

  for (const r of results) {
    if (r.crashed) {
      failureBreakdown[r.failureCause] = (failureBreakdown[r.failureCause] ?? 0) + 1;
    }
    if (r.avgSpeedKmh < 12) excessiveStopCount += 1;

    const wEntry = weatherAgg[r.weather] ?? { total: 0, survived: 0 };
    wEntry.total += 1;
    if (!r.crashed) wEntry.survived += 1;
    weatherAgg[r.weather] = wEntry;

    const cEntry = corridorAgg[r.corridorId] ?? { total: 0, survived: 0 };
    cEntry.total += 1;
    if (!r.crashed) cEntry.survived += 1;
    corridorAgg[r.corridorId] = cEntry;
  }

  const finalizeBreakdown = (agg: Record<string, { total: number; survived: number }>): Record<string, BreakdownStat> => {
    const out: Record<string, BreakdownStat> = {};
    for (const [k, v] of Object.entries(agg)) {
      out[k] = {
        total: v.total,
        survived: v.survived,
        survivalPct: Number(((v.survived / Math.max(1, v.total)) * 100).toFixed(1)),
      };
    }
    return out;
  };

  const worstSeeds: WorstSeedEntry[] = [...results]
    .sort((a, b) => Number(b.crashed) - Number(a.crashed) || a.minTtc - b.minTtc)
    .slice(0, 5)
    .map((r) => ({
      seed: r.seed,
      corridorId: r.corridorId,
      weather: r.weather,
      policy: r.policy,
      crashed: r.crashed,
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
    medianMinTtc: Number(medianMinTtc.toFixed(2)),
    elapsedMs: Math.round(elapsedMs),
    ttcCdf,
    failureBreakdown,
    survivalCi95: wilsonInterval95(survived, results.length),
    completionCi95: wilsonInterval95(finished, results.length),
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
  const seeds = generateBenchmarkSeedList().slice(0, Math.min(100, msg.seedCount ?? 100));
  const neatPolicy = makeNeatPolicy(msg.neatChampion ?? SHIPPED_NEAT_CHAMPION);
  const cloneNet = msg.cloneModel ? Float32Mlp.deserialize(msg.cloneModel) : null;
  const clonePolicy = makeClonePolicy(cloneNet);

  const ppoCkpt = msg.ppoModel ?? SHIPPED_PPO_CHECKPOINT;
  const rawRl = ppoCkpt ? makeTrainedPpoPolicy(ppoCkpt, { applyShield: false }) : ppoActorPolicy;
  const policyMap = {
    math: classicalMathPolicy,
    neat: msg.shieldParity ? wrapWithParityShield(neatPolicy) : neatPolicy,
    clone: msg.shieldParity ? wrapWithParityShield(clonePolicy) : clonePolicy,
    rl: msg.shieldParity ? wrapWithParityShield(rawRl) : rawRl,
  };

  const resultsByPolicy: Record<string, BenchmarkSeedResult[]> = {};
  for (const p of msg.policies) resultsByPolicy[p] = [];

  for (let i = 0; i < seeds.length; i++) {
    const s = seeds[i];
    const wm = WEATHER_META[s.weather];
    for (const p of msg.policies) {
      if (p === 'manual') continue;
      const durationMeters = 340;
      const maxSteps = computeBenchmarkMaxSteps(durationMeters);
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
      const failureCause = classifyFailureFromEvents(sim.events, ego);

      resultsByPolicy[p].push({
        seed: s.seed,
        corridorId: s.corridorId,
        weather: s.weather,
        policy: p,
        crashed: ego.crashed,
        finished: ego.finished,
        timedOut,
        slippingAtImpact: ego.crashed ? ego.slipping : false,
        minTtc: Number(Math.min(99, ego.minTtc).toFixed(2)),
        avgSpeedKmh: Number(((ego.distance / durationSec) * 3.6).toFixed(1)),
        rmsJerk: Number(rmsJerk.toFixed(2)),
        slipTicks,
        durationSec: Number(durationSec.toFixed(1)),
        failureCause,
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
  const summaries: BenchmarkSummary[] = msg.policies
    .filter((p) => p !== 'manual')
    .map((p) => summarize(p, resultsByPolicy[p] ?? [], totalElapsed, maxStepsUsed));

  self.postMessage({
    type: 'done',
    summaries,
    rows: Object.values(resultsByPolicy).flat(),
    elapsedMs: Math.round(totalElapsed),
  });
};
}
