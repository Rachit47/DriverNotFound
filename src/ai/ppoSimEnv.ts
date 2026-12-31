import { clamp } from '../core/physics.ts';
import { CORRIDORS } from '../core/roadSpline.ts';
import { WEATHER_META } from '../core/scenarios.ts';
import { HighwaySimulation, type PolicyDecisionFn } from '../core/simulation.ts';
import type { CorridorId, PerceptionQualityMode, SimConfig, WeatherId } from '../core/types.ts';
import type { PpoRewardWeights } from './ppoTrainer.ts';

export interface PpoScenarioSeed {
  seed: number;
  corridorId: CorridorId;
  weather: WeatherId;
  trafficCount: number;
  chaosRate: number;
  perceptionMode: PerceptionQualityMode;
  targetSpeedKmh: number;
  durationMeters: number;
}

/**
 * Strictly disjoint training vs. unseen evaluation seed sets covering
 * Dry, Wet, Monsoon, and Fog across varied Indian highway corridors.
 */
export const PPO_TRAIN_SEEDS: PpoScenarioSeed[] = [
  { seed: 710101, corridorId: 'hyderabad-orr', weather: 'dry', trafficCount: 10, chaosRate: 0.12, perceptionMode: 'fused-kalman', targetSpeedKmh: 76, durationMeters: 240 },
  { seed: 710102, corridorId: 'indore-corridor', weather: 'wet', trafficCount: 11, chaosRate: 0.18, perceptionMode: 'fused-kalman', targetSpeedKmh: 72, durationMeters: 240 },
  { seed: 710103, corridorId: 'mumbai-sea-link', weather: 'monsoon', trafficCount: 12, chaosRate: 0.22, perceptionMode: 'fused-kalman', targetSpeedKmh: 68, durationMeters: 240 },
  { seed: 710104, corridorId: 'agra-lucknow', weather: 'fog', trafficCount: 10, chaosRate: 0.16, perceptionMode: 'fused-kalman', targetSpeedKmh: 72, durationMeters: 240 },
  { seed: 710105, corridorId: 'bengaluru-orr', weather: 'dry', trafficCount: 13, chaosRate: 0.20, perceptionMode: 'fused-kalman', targetSpeedKmh: 68, durationMeters: 240 },
  { seed: 710106, corridorId: 'nh-909', weather: 'wet', trafficCount: 12, chaosRate: 0.26, perceptionMode: 'fused-kalman', targetSpeedKmh: 70, durationMeters: 240 },
  { seed: 710107, corridorId: 'sector-09', weather: 'dry', trafficCount: 10, chaosRate: 0.22, perceptionMode: 'fused-kalman', targetSpeedKmh: 68, durationMeters: 240 },
  { seed: 710108, corridorId: 'hyderabad-orr', weather: 'monsoon', trafficCount: 11, chaosRate: 0.20, perceptionMode: 'fused-kalman', targetSpeedKmh: 66, durationMeters: 240 },
];

export const PPO_EVAL_SEEDS: PpoScenarioSeed[] = [
  { seed: 920201, corridorId: 'hyderabad-orr', weather: 'dry', trafficCount: 12, chaosRate: 0.18, perceptionMode: 'fused-kalman', targetSpeedKmh: 76, durationMeters: 260 },
  { seed: 920202, corridorId: 'indore-corridor', weather: 'wet', trafficCount: 12, chaosRate: 0.20, perceptionMode: 'fused-kalman', targetSpeedKmh: 72, durationMeters: 260 },
  { seed: 920203, corridorId: 'mumbai-sea-link', weather: 'monsoon', trafficCount: 13, chaosRate: 0.24, perceptionMode: 'fused-kalman', targetSpeedKmh: 68, durationMeters: 260 },
  { seed: 920204, corridorId: 'agra-lucknow', weather: 'fog', trafficCount: 11, chaosRate: 0.20, perceptionMode: 'fused-kalman', targetSpeedKmh: 72, durationMeters: 260 },
  { seed: 920205, corridorId: 'bengaluru-orr', weather: 'wet', trafficCount: 14, chaosRate: 0.24, perceptionMode: 'fused-kalman', targetSpeedKmh: 68, durationMeters: 260 },
  { seed: 920206, corridorId: 'nh-909', weather: 'monsoon', trafficCount: 13, chaosRate: 0.28, perceptionMode: 'fused-kalman', targetSpeedKmh: 68, durationMeters: 260 },
];

export type PpoFailureCause = 'none' | 'collision' | 'off-road' | 'timeout' | 'hydroplane';

export interface PpoEpisodeMetrics {
  seed: number;
  corridorId: CorridorId;
  weather: WeatherId;
  reward: number;
  minTtc: number;
  avgSpeedKmh: number;
  avgJerk: number;
  excessiveStops: boolean;
  crashed: boolean;
  completed: boolean;
  steps: number;
  distanceM: number;
  shieldInterventions: number;
  failureCause: PpoFailureCause;
}

export interface PpoEvalSummary {
  label: string;
  episodes: number;
  avgReward: number;
  crashRatePct: number;
  completionRatePct: number;
  avgSpeedKmh: number;
  excessiveStopPct: number;
  avgMinTtc: number;
  avgJerk: number;
  shieldOverridePct: number;
  weatherBreakdown: Record<string, { episodes: number; avgReward: number; crashRatePct: number; completionRatePct: number }>;
  failureCauses: Record<string, number>;
}

export interface PpoEnvStepResult {
  obs: Float32Array;
  reward: number;
  done: boolean;
  info: {
    crashed: boolean;
    completed: boolean;
    speedKmh: number;
    frontTtc: number;
    jerk: number;
    shieldOverrode: boolean;
    failureCause: PpoFailureCause;
  };
}

/**
 * Pure-TS Headless Full-Sim Environment wrapping the REAL HighwaySimulation,
 * PerceptionFusionTracker, and ObservationV1 pipeline.
 * Runs with zero canvas, zero audio, and zero decision-recorder overhead.
 */
export class HighwayPpoEnv {
  private sim: HighwaySimulation | null = null;
  private scenario: PpoScenarioSeed = PPO_TRAIN_SEEDS[0];
  private readonly actionRepeat: number;
  private readonly maxDecisionSteps: number;
  private pendingSteer = 0;
  private pendingThrottle = 0;
  private pendingShield = false;

  private decisionSteps = 0;
  private totalReward = 0;
  private speedSumKmh = 0;
  private jerkSum = 0;
  private shieldHits = 0;
  private prevProgressM = 10;
  private slippedInEp = false;

  constructor(actionRepeat = 6, maxDecisionSteps = 120) {
    this.actionRepeat = Math.max(1, Math.min(10, Math.round(actionRepeat)));
    this.maxDecisionSteps = Math.max(20, Math.min(240, Math.round(maxDecisionSteps)));
  }

  private buildConfig(scenario: PpoScenarioSeed): SimConfig {
    const corridor = CORRIDORS[scenario.corridorId];
    const wm = WEATHER_META[scenario.weather];
    return {
      seed: scenario.seed,
      corridorId: scenario.corridorId,
      weather: scenario.weather,
      mode: 'benchmark',
      targetSpeedKmh: scenario.targetSpeedKmh,
      durationMeters: scenario.durationMeters,
      trafficCount: scenario.trafficCount,
      laneCount: corridor.lanes,
      laneWidth: corridor.laneWidth,
      chaosRate: scenario.chaosRate,
      sensorNoiseStd: wm.noiseStd,
      sensorDropoutRate: wm.dropout,
      latencyTicks: scenario.weather === 'fog' ? 6 : 3,
      activePolicies: ['rl'],
      endless: false,
      perceptionMode: scenario.perceptionMode,
    };
  }

  reset(scenario: PpoScenarioSeed): Float32Array {
    this.scenario = scenario;
    const cfg = this.buildConfig(scenario);
    this.sim = new HighwaySimulation(cfg, {
      rl: () => ({
        steer: this.pendingSteer,
        throttle: this.pendingThrottle,
        stateLabel: this.pendingShield ? 'PPO-SHIELD' : 'PPO-ENV',
        shieldActive: this.pendingShield,
      }),
    });
    this.decisionSteps = 0;
    this.totalReward = 0;
    this.speedSumKmh = 0;
    this.jerkSum = 0;
    this.shieldHits = 0;
    this.prevProgressM = this.sim.egos[0].s;
    this.slippedInEp = false;
    this.sim.updateSensors(this.sim.egos[0]);
    return this.sim.extractFeatures(this.sim.egos[0]);
  }

  /**
   * Advance the real HighwaySimulation by `actionRepeat` fixed 60 Hz ticks.
   * Learned action (`steer`, `throttle` in [-1, 1]) is kept strictly separate
   * from any optional TTC safety shield override (`applyShield`).
   */
  step(
    steerAction: number,
    throttleAction: number,
    rewardsCfg: PpoRewardWeights,
    applyShield = false
  ): PpoEnvStepResult {
    if (!this.sim) {
      this.reset(this.scenario);
    }
    const sim = this.sim!;
    const ego = sim.egos[0];

    const learnedSteer = clamp(steerAction, -1, 1) * 0.44;
    let execThrottle = clamp(throttleAction, -1, 1);
    let shieldOverrode = false;
    if (applyShield && ego.frontTtc < 1.15) {
      execThrottle = -1.0;
      shieldOverrode = true;
    }

    this.pendingSteer = learnedSteer;
    this.pendingThrottle = execThrottle;
    this.pendingShield = shieldOverrode;

    let stepJerkSum = 0;
    let ticksRun = 0;
    for (let r = 0; r < this.actionRepeat; r++) {
      if (ego.crashed || ego.finished) break;
      sim.step();
      if (ego.slipping) this.slippedInEp = true;
      stepJerkSum += Math.abs(ego.jerk);
      ticksRun++;
    }

    this.decisionSteps += 1;
    if (shieldOverrode) this.shieldHits += 1;

    const speedKmh = ego.v * 3.6;
    const avgStepJerk = ticksRun > 0 ? stepJerkSum / ticksRun : 0;
    const deltaS = Math.max(-0.5, ego.s - this.prevProgressM);
    this.prevProgressM = ego.s;
    this.speedSumKmh += speedKmh;
    this.jerkSum += avgStepJerk;

    const halfW = CORRIDORS[this.scenario.corridorId].lanes * CORRIDORS[this.scenario.corridorId].laneWidth * 0.5;
    const latNorm = Math.min(1.5, Math.abs(ego.d) / Math.max(1, halfW));
    const speedNorm = clamp(ego.v / Math.max(1, this.scenario.targetSpeedKmh / 3.6), 0, 1.35);

    const crashed = ego.crashed;
    const completed = ego.finished && !ego.crashed;
    const timedOut = !crashed && !completed && this.decisionSteps >= this.maxDecisionSteps;
    const done = crashed || completed || timedOut;

    const failureCause: PpoFailureCause = !crashed
      ? timedOut
        ? 'timeout'
        : 'none'
      : ego.stateLabel === 'OFF-ROAD'
        ? 'off-road'
        : this.slippedInEp || this.scenario.weather === 'monsoon'
          ? 'hydroplane'
          : 'collision';

    const reward =
      rewardsCfg.forwardPace * (deltaS * 0.14 + speedNorm * 0.08) -
      rewardsCfg.smoothness * Math.min(2.5, avgStepJerk * 0.08) -
      rewardsCfg.laneCentering * latNorm * 0.12 -
      (crashed ? rewardsCfg.crashPenalty : 0) +
      (completed ? rewardsCfg.forwardPace * 4.0 : 0);

    this.totalReward += reward;
    const nextObs = sim.extractFeatures(ego);

    return {
      obs: nextObs,
      reward,
      done,
      info: {
        crashed,
        completed,
        speedKmh,
        frontTtc: ego.frontTtc,
        jerk: avgStepJerk,
        shieldOverrode,
        failureCause,
      },
    };
  }

  episodeMetrics(): PpoEpisodeMetrics {
    const ego = this.sim?.egos[0];
    const steps = Math.max(1, this.decisionSteps);
    const avgSpeedKmh = this.speedSumKmh / steps;
    const crashed = Boolean(ego?.crashed);
    const completed = Boolean(ego?.finished && !ego?.crashed);
    const failureCause: PpoFailureCause = !crashed
      ? completed
        ? 'none'
        : 'timeout'
      : ego?.stateLabel === 'OFF-ROAD'
        ? 'off-road'
        : this.slippedInEp || this.scenario.weather === 'monsoon'
          ? 'hydroplane'
          : 'collision';

    return {
      seed: this.scenario.seed,
      corridorId: this.scenario.corridorId,
      weather: this.scenario.weather,
      reward: Number(this.totalReward.toFixed(2)),
      minTtc: Number((ego ? Math.min(99, ego.minTtc) : 99).toFixed(2)),
      avgSpeedKmh: Number(avgSpeedKmh.toFixed(1)),
      avgJerk: Number((this.jerkSum / steps).toFixed(2)),
      excessiveStops: avgSpeedKmh < 12,
      crashed,
      completed,
      steps,
      distanceM: Number((ego?.s ?? 0).toFixed(1)),
      shieldInterventions: this.shieldHits,
      failureCause,
    };
  }
}

/**
 * Evaluate any HighwaySimulation policy cleanly across a seed list
 * (e.g. strictly disjoint unseen evaluation seeds).
 */
export function evaluatePolicyOnSeeds(
  label: string,
  policyFn: PolicyDecisionFn,
  seeds: readonly PpoScenarioSeed[],
  rewardsCfg: PpoRewardWeights,
  applyShield: boolean,
  actionRepeat = 6,
  maxDecisionSteps = 120
): PpoEvalSummary {
  const env = new HighwayPpoEnv(actionRepeat, maxDecisionSteps);
  const episodes: PpoEpisodeMetrics[] = [];

  for (const sc of seeds) {
    let obs = env.reset(sc);
    const dummyCfg = {
      seed: sc.seed,
      corridorId: sc.corridorId,
      weather: sc.weather,
      mode: 'benchmark' as const,
      targetSpeedKmh: sc.targetSpeedKmh,
      durationMeters: sc.durationMeters,
      trafficCount: sc.trafficCount,
      laneCount: CORRIDORS[sc.corridorId].lanes,
      laneWidth: CORRIDORS[sc.corridorId].laneWidth,
      chaosRate: sc.chaosRate,
      sensorNoiseStd: WEATHER_META[sc.weather].noiseStd,
      sensorDropoutRate: WEATHER_META[sc.weather].dropout,
      latencyTicks: sc.weather === 'fog' ? 6 : 3,
      activePolicies: ['rl' as const],
      perceptionMode: sc.perceptionMode,
    };

    let t = 0;
    let done = false;
    while (!done && t < maxDecisionSteps) {
      // Minimal ego proxy for policy decision (TTC comes from sensor ray array)
      const dec = policyFn(
        {
          id: 'ego-rl',
          policy: 'rl',
          s: 0,
          d: 0,
          x: 0,
          y: 0,
          yaw: 0,
          v: obs[5] * 32,
          delta: 0,
          aLong: 0,
          aLat: 0,
          jerk: 0,
          prevALong: 0,
          wheelbase: 2.7,
          width: 1.9,
          length: 4.5,
          mu: obs[8],
          slipping: false,
          crashed: false,
          finished: false,
          distance: 0,
          minTtc: 99,
          maxJerk: 0,
          jerkSqSum: 0,
          ticks: t * actionRepeat,
          throttle: 0,
          stateLabel: 'EVAL',
          rayDists: Array.from(obs).slice(0, 5),
          rayAngles: [],
          rayTtc: [],
          frontTtc: Math.max(0.1, (obs[2] * 68) / Math.max(1, obs[5] * 32)),
          shieldActive: false,
          mrmActive: false,
          score: 0,
          saliency: [],
          counterfactual: '',
          latencyMs: { perception: 0, fusion: 0, planning: 0, control: 0 },
          skidTrail: [],
        },
        obs,
        [],
        dummyCfg,
        (t * actionRepeat) / 60
      );
      const steerNorm = clamp(dec.steer / 0.44, -1, 1);
      const res = env.step(steerNorm, dec.throttle, rewardsCfg, applyShield);
      obs = res.obs;
      done = res.done;
      t++;
    }
    episodes.push(env.episodeMetrics());
  }

  const n = Math.max(1, episodes.length);
  const totalSteps = Math.max(1, episodes.reduce((a, e) => a + e.steps, 0));
  const totalShieldHits = episodes.reduce((a, e) => a + e.shieldInterventions, 0);
  const weatherAgg: Record<string, { episodes: number; rewardSum: number; crashes: number; completes: number }> = {};
  const failureCauses: Record<string, number> = {};

  for (const e of episodes) {
    if (!weatherAgg[e.weather]) {
      weatherAgg[e.weather] = { episodes: 0, rewardSum: 0, crashes: 0, completes: 0 };
    }
    weatherAgg[e.weather].episodes += 1;
    weatherAgg[e.weather].rewardSum += e.reward;
    if (e.crashed) weatherAgg[e.weather].crashes += 1;
    if (e.completed) weatherAgg[e.weather].completes += 1;
    if (e.failureCause !== 'none') {
      failureCauses[e.failureCause] = (failureCauses[e.failureCause] ?? 0) + 1;
    }
  }

  const weatherBreakdown: PpoEvalSummary['weatherBreakdown'] = {};
  for (const [w, st] of Object.entries(weatherAgg)) {
    const k = Math.max(1, st.episodes);
    weatherBreakdown[w] = {
      episodes: st.episodes,
      avgReward: Number((st.rewardSum / k).toFixed(2)),
      crashRatePct: Number(((st.crashes / k) * 100).toFixed(1)),
      completionRatePct: Number(((st.completes / k) * 100).toFixed(1)),
    };
  }

  return {
    label,
    episodes: episodes.length,
    avgReward: Number((episodes.reduce((a, e) => a + e.reward, 0) / n).toFixed(2)),
    crashRatePct: Number(((episodes.filter((e) => e.crashed).length / n) * 100).toFixed(1)),
    completionRatePct: Number(((episodes.filter((e) => e.completed).length / n) * 100).toFixed(1)),
    avgSpeedKmh: Number((episodes.reduce((a, e) => a + e.avgSpeedKmh, 0) / n).toFixed(1)),
    excessiveStopPct: Number(((episodes.filter((e) => e.excessiveStops).length / n) * 100).toFixed(1)),
    avgMinTtc: Number((episodes.reduce((a, e) => a + Math.min(10, e.minTtc), 0) / n).toFixed(2)),
    avgJerk: Number((episodes.reduce((a, e) => a + e.avgJerk, 0) / n).toFixed(2)),
    shieldOverridePct: Number(((totalShieldHits / totalSteps) * 100).toFixed(1)),
    weatherBreakdown,
    failureCauses,
  };
}
