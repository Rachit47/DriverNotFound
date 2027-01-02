import type { SimulationEvent } from './events.ts';
import type { PerceptionQualityMode } from './perception/sensors.ts';
import type { WorldModelSnapshot } from './perception/worldModel.ts';

export type { PerceptionQualityMode, WorldModelSnapshot };

export type PolicyId = 'math' | 'neat' | 'clone' | 'rl' | 'manual';

export type LensMode = 'plain' | 'engineer';

export type CorridorId =
  | 'hyderabad-orr'
  | 'bengaluru-orr'
  | 'mumbai-sea-link'
  | 'indore-corridor'
  | 'agra-lucknow'
  | 'sector-09'
  | 'nh-909';

export type WeatherId = 'dry' | 'wet' | 'fog' | 'monsoon';

export type ActorKind =
  | 'sedan'
  | 'bus'
  | 'auto'
  | 'scooter'
  | 'truck-stalled'
  | 'wrong-way-scooter'
  | 'cone'
  | 'puddle'
  | 'cow';

export type ChaosKind = 'stalled-car' | 'auto-cutin' | 'wrong-way' | 'puddle' | 'cone';

export interface Vec2 {
  x: number;
  y: number;
}

export interface RoadSample {
  s: number;
  x: number;
  y: number;
  yaw: number;
  curvature: number;
}

export interface FiredRuleInfo {
  action: 'BRAKE' | 'YIELD' | 'OVERTAKE' | 'SLOW' | 'CRUISE';
  label: string;
  gapM: number;
  stopDistM: number;
  ttcSec: number;
  /** Canonical unified decision fields (same branch drives glowing node, condition badge, and explanation). */
  activeRuleId: 'BRAKE' | 'YIELD' | 'OVERTAKE' | 'SLOW' | 'CRUISE';
  activeRuleLabel: string;
  conditionText: string;
  explanationText: string;
  ttcSeconds: number | null;
  brakingDistanceM: number;
}

export interface VehicleState {
  id: string;
  policy: PolicyId;
  /** Longitudinal position along corridor centerline (m). */
  s: number;
  /** Lateral offset from corridor centerline (m). Positive = right, Negative = left. */
  d: number;
  /** World X (m). */
  x: number;
  /** World Y (m). */
  y: number;
  /** World heading (rad). */
  yaw: number;
  /** Forward speed (m/s). */
  v: number;
  /** Steering angle (rad). */
  delta: number;
  /** Longitudinal acceleration (m/s²). */
  aLong: number;
  /** Lateral acceleration (m/s²). */
  aLat: number;
  /** Instantaneous jerk (m/s³). */
  jerk: number;
  /** Previous acceleration for jerk calculation. */
  prevALong: number;
  /** Wheelbase L (m). */
  wheelbase: number;
  /** Vehicle body dimensions (m). */
  width: number;
  length: number;
  /** Local road friction coefficient μ. */
  mu: number;
  /** True when combined acceleration exceeded μg this tick. */
  slipping: boolean;
  /** True after a collision. */
  crashed: boolean;
  /** True when goal distance reached. */
  finished: boolean;
  /** Distance progressed cleanly (m). */
  distance: number;
  /** Minimum TTC encountered during run (s). */
  minTtc: number;
  /** Peak absolute jerk encountered (m/s³). */
  maxJerk: number;
  /** Cumulative RMS jerk numerator (all ticks). */
  jerkSqSum: number;
  /** Normal-ride comfort jerk accumulators (excludes emergency braking / supervisor ticks). */
  normalJerkSqSum?: number;
  normalJerkTicks?: number;
  maxNormalJerk?: number;
  /** Emergency-braking jerk accumulators (active when hard emergency brake / supervisor triggers). */
  emergencyJerkSqSum?: number;
  emergencyJerkTicks?: number;
  maxEmergencyJerk?: number;
  /** Tick count for stats. */
  ticks: number;
  /** Active brake/throttle command [-1, 1]. */
  throttle: number;
  /** Current FSM state label (plain English). */
  stateLabel: string;
  /** Active sensor rays (normalized hit distances 0..1). */
  rayDists: number[];
  /** Active ray angles relative to heading (rad). */
  rayAngles: number[];
  /** Active ray TTC colors. */
  rayTtc: number[];
  /** Current closest obstacle TTC (s). */
  frontTtc: number;
  /** Whether safety shield intervened this tick. */
  shieldActive: boolean;
  /** Whether MRM shoulder pullover is active. */
  mrmActive: boolean;
  /** Total cumulative reward (for RL/NEAT comparisons). */
  score: number;
  /** Saliency weights matching 9 sensor/state inputs (for XAI panel). */
  saliency: number[];
  /** Active counterfactual message. */
  counterfactual: string;
  /** Latency breakdown in ms for waterfall display. */
  latencyMs: {
    perception: number;
    fusion: number;
    planning: number;
    control: number;
  };
  /** Skid history trail points (world space). */
  skidTrail: Vec2[];
}

export interface TrafficActor {
  id: string;
  kind: ActorKind;
  s: number;
  d: number;
  x: number;
  y: number;
  yaw: number;
  v: number;
  targetSpeed: number;
  lane: number;
  width: number;
  length: number;
  height: number;
  /** Lateral velocity during cut-in/lane-change (m/s). */
  vd: number;
  /** Whether this actor casts a tall occlusion shadow. */
  occludes: boolean;
  /** Whether this actor is solid (puddles are low-μ hazards, not hard collisions). */
  solid: boolean;
  /** Local friction override (for puddles). */
  muOverride?: number;
  /** Behavior timer for cut-in triggers. */
  cutInTriggered?: boolean;
  /** Raw sensor observation noise offset (computed deterministically). */
  obsX: number;
  obsY: number;
  /** Kalman-filtered estimate. */
  estX: number;
  estY: number;
  estVx: number;
  estVy: number;
  /** True if occluded from ego's LiDAR right now. */
  occluded: boolean;
  /** Accent hex color for clean visual identity. */
  color: string;
  /** Per-actor MOBIL politeness factor (0 = selfish, 1 = courteous). */
  politeness?: number;
  /** Per-actor desired IDM time headway (s). */
  headwayT?: number;
  /** Cooldown ticks preventing nervous lane-change flickering. */
  laneChangeCooldown?: number;
  /** Target lane index while executing a MOBIL lane change. */
  targetLane?: number;
  /** Human-readable reason for the latest MOBIL lane change. */
  laneChangeReason?: string;
}

export interface SimControlInput {
  /** Desired steering angle rate or normalized steering [-1, 1]. */
  steer: number;
  /** Desired throttle/brake [-1, 1]. */
  throttle: number;
}

export interface SimConfig {
  seed: number;
  corridorId: CorridorId;
  weather: WeatherId;
  mode: 'campaign' | 'battle' | 'daily' | 'manual' | 'benchmark';
  targetSpeedKmh: number;
  durationMeters: number;
  trafficCount: number;
  laneCount: number;
  laneWidth: number;
  chaosRate: number;
  sensorNoiseStd: number;
  sensorDropoutRate: number;
  latencyTicks: number;
  activePolicies: PolicyId[];
  /** When true, traffic continuously recycles ahead so the run only ends on crash or manual stop. */
  endless?: boolean;
  /** Selectable perception fidelity mode driving ObservationV1 and the Belief Split Curtain. */
  perceptionMode?: PerceptionQualityMode;
  /** §16 Race mode: 'ghost' (default, scored, cars cannot touch) or 'shared' (sandbox only, egos collide & sense each other). */
  raceMode?: 'ghost' | 'shared';
}

export interface SimSnapshot {
  tick: number;
  timeSec: number;
  seed: number;
  corridorId: CorridorId;
  weather: WeatherId;
  baseMu: number;
  durationMeters: number;
  endless: boolean;
  egos: VehicleState[];
  actors: TrafficActor[];
  chaosEventsFired: number;
  events: SimulationEvent[];
  finished: boolean;
  /** Live estimated world model representing what the lead ego believes. */
  worldModel?: WorldModelSnapshot;
}

export interface CorridorMeta {
  id: CorridorId;
  name: string;
  city: string;
  lanes: number;
  laneWidth: number;
  curveAmp: number;
  curveFreq: number;
  baseMu: number;
  speedLimitKmh: number;
  tagline: string;
  accent: string;
}

export interface MissionDef {
  id: string;
  number: number;
  title: string;
  corridorId: CorridorId;
  weather: WeatherId;
  targetSpeedKmh: number;
  durationMeters: number;
  trafficCount: number;
  chaosRate: number;
  maxJerkTarget: number;
  minAvgKmhTarget: number;
  seed: number;
  briefing: string;
  linkedUnit: string;
  hazardTag: string;
}

export interface PolicyMeta {
  id: PolicyId;
  label: string;
  shortLabel: string;
  color: string;
  description: string;
}

export const POLICY_META: Record<PolicyId, PolicyMeta> = {
  math: {
    id: 'math',
    label: 'Atlas — Rule-Based Driver',
    shortLabel: 'Atlas',
    color: '#38bdf8',
    description: 'Uses fixed physics equations, rules, and safety checks — no AI training.',
  },
  neat: {
    id: 'neat',
    label: 'Darwin — NEAT-Evolved Driver',
    shortLabel: 'Darwin',
    color: '#a78bfa',
    description: 'Grows and improves its own neural wiring across generations of trial and error.',
  },
  clone: {
    id: 'clone',
    label: 'Echo — Behaviour Cloning Driver',
    shortLabel: 'Echo',
    color: '#f4f7fb',
    description: 'Learns by copying human driving examples and rescue corrections (DAgger).',
  },
  rl: {
    id: 'rl',
    label: 'Nova — PPO Reinforcement Learning Driver',
    shortLabel: 'Nova',
    color: '#2dd4bf',
    description: 'Learns through repeated driving trials using rewards and penalties.',
  },
  manual: {
    id: 'manual',
    label: 'Manual Control (You)',
    shortLabel: 'Manual',
    color: '#f4f7fb',
    description: 'Direct human keyboard (WASD/Arrows) or mobile touch pedal control.',
  },
};

export type BenchmarkFailureCause =
  | 'none'
  | 'timeout'
  | 'off-road'
  | 'wrong-way'
  | 'stalled-truck'
  | 'cutin-auto'
  | 'bus'
  | 'scooter'
  | 'sedan'
  | 'cone'
  | 'collision'
  | 'hydroplane'
  | 'occlusion'
  | 'cutin'
  | 'box-in';

export interface BenchmarkSeedResult {
  seed: number;
  corridorId: CorridorId;
  weather: WeatherId;
  policy: PolicyId;
  crashed: boolean;
  finished: boolean;
  timedOut?: boolean;
  slippingAtImpact?: boolean;
  /** Minimum TTC across closing-vehicle conflicts, or null if no closing-vehicle conflict occurred (never faked as 8.0 s). */
  minTtc: number | null;
  avgSpeedKmh: number;
  rmsJerk: number;
  normalRmsJerk?: number;
  emergencyRmsJerk?: number | null;
  slipTicks: number;
  durationSec: number;
  failureCause: BenchmarkFailureCause;
  supervisorInterventions?: number;
  totalFrames?: number;
}

export interface BreakdownStat {
  total: number;
  survived: number;
  survivalPct: number;
  completed?: number;
  completionPct?: number;
  timedOut?: number;
  timeoutPct?: number;
}

export interface WorstSeedEntry {
  seed: number;
  corridorId: CorridorId;
  weather: WeatherId;
  policy: PolicyId;
  crashed: boolean;
  timedOut?: boolean;
  minTtc: number | null;
  avgSpeedKmh: number;
  failureCause: BenchmarkSeedResult['failureCause'];
}

export interface BenchmarkSummary {
  policy: PolicyId;
  totalSeeds: number;
  finishedCount?: number;
  crashedCount?: number;
  timedOutCount?: number;
  maxStepsUsed?: number;
  survivalRatePct: number;
  completionRatePct: number;
  timeoutRatePct?: number;
  avgSpeedKmh: number;
  avgRmsJerk: number;
  avgNormalRmsJerk?: number;
  avgEmergencyRmsJerk?: number | null;
  /** Median minimum TTC across conflict runs only; null if zero runs had a closing-vehicle conflict. */
  medianMinTtc: number | null;
  noConflictRuns?: number;
  nearCrashUnder10Pct?: number;
  nearCrashUnder15Pct?: number;
  nearCrashUnder20Pct?: number;
  supervisorMode?: 'native' | 'common-supervisor';
  supervisorInterventions?: number;
  totalFrames?: number;
  supervisorOverridePct?: number;
  elapsedMs: number;
  ttcCdf: { ttc: number; pct: number }[];
  failureBreakdown: Record<string, number>;
  /** Phase E statistical rigour & anti-gaming fields */
  survivalCi95?: { lowPct: number; highPct: number };
  completionCi95?: { lowPct: number; highPct: number };
  timeoutCi95?: { lowPct: number; highPct: number };
  excessiveStopPct?: number;
  weatherBreakdown?: Record<string, BreakdownStat>;
  corridorBreakdown?: Record<string, BreakdownStat>;
  worstSeeds?: WorstSeedEntry[];
}
