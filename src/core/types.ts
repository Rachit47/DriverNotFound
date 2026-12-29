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
  | 'puddle';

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
  /** Cumulative RMS jerk numerator. */
  jerkSqSum: number;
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
}

export interface SimSnapshot {
  tick: number;
  timeSec: number;
  corridorId: CorridorId;
  weather: WeatherId;
  baseMu: number;
  egos: VehicleState[];
  actors: TrafficActor[];
  chaosEventsFired: number;
  finished: boolean;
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
    label: 'Classical Math (A* + IDM)',
    shortLabel: 'Math A*',
    color: '#38bdf8',
    description: 'Explicit Frenet lattice + IDM/TTC safety shield + Pure Pursuit/Stanley control.',
  },
  neat: {
    id: 'neat',
    label: 'Evolved NEAT DAG',
    shortLabel: 'NEAT DAG',
    color: '#a78bfa',
    description: 'Speciated neural graph evolved over 100× fast-forward highway rollouts.',
  },
  clone: {
    id: 'clone',
    label: 'Your AI Twin (Clone)',
    shortLabel: 'AI Twin',
    color: '#f4f7fb',
    description: 'Behavioral Cloning Float32Array MLP trained on your manual drives via Adam + DAgger.',
  },
  rl: {
    id: 'rl',
    label: 'PPO Policy (WebGPU / JS)',
    shortLabel: 'PPO RL',
    color: '#2dd4bf',
    description: 'Clipped trust-region actor-critic policy with hybrid TTC safety guard.',
  },
  manual: {
    id: 'manual',
    label: 'Manual Driver (Unit 404)',
    shortLabel: 'Manual',
    color: '#f4f7fb',
    description: 'Direct human keyboard (WASD/Arrows) or mobile touch pedal control.',
  },
};

export interface BenchmarkSeedResult {
  seed: number;
  corridorId: CorridorId;
  weather: WeatherId;
  policy: PolicyId;
  crashed: boolean;
  finished: boolean;
  minTtc: number;
  avgSpeedKmh: number;
  rmsJerk: number;
  slipTicks: number;
  durationSec: number;
  failureCause: 'none' | 'occlusion' | 'hydroplane' | 'cutin' | 'wrong-way' | 'box-in';
}

export interface BenchmarkSummary {
  policy: PolicyId;
  totalSeeds: number;
  survivalRatePct: number;
  completionRatePct: number;
  avgSpeedKmh: number;
  avgRmsJerk: number;
  medianMinTtc: number;
  elapsedMs: number;
  ttcCdf: { ttc: number; pct: number }[];
  failureBreakdown: Record<string, number>;
}
