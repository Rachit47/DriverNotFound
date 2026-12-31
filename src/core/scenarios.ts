import { Mulberry32, getDailyIstSeed } from './prng.ts';
import { CORRIDORS } from './roadSpline.ts';
import type { CorridorId, MissionDef, SimConfig, WeatherId } from './types.ts';

export const WEATHER_META: Record<
  WeatherId,
  { label: string; muFactor: number; noiseStd: number; dropout: number; tint: string }
> = {
  dry: { label: 'Dry Clear', muFactor: 1.0, noiseStd: 0.12, dropout: 0.01, tint: '#34d399' },
  wet: { label: 'Wet Asphalt', muFactor: 0.66, noiseStd: 0.28, dropout: 0.04, tint: '#38bdf8' },
  fog: { label: 'Winter Fog', muFactor: 0.85, noiseStd: 0.92, dropout: 0.18, tint: '#f59e0b' },
  monsoon: { label: 'Heavy Monsoon', muFactor: 0.52, noiseStd: 0.65, dropout: 0.12, tint: '#f43f5e' },
};

/**
 * Single source of truth for demo / warmup road grip and reaction delays,
 * derived directly from the canonical Bengaluru corridor baseMu and WEATHER_META.
 */
const DEMO_BASE_MU = CORRIDORS['bengaluru-orr'].baseMu;
export const DEMO_ROAD_GRIP = {
  dry: Number((DEMO_BASE_MU * WEATHER_META.dry.muFactor).toFixed(2)),
  monsoon: Number((DEMO_BASE_MU * WEATHER_META.monsoon.muFactor).toFixed(2)),
} as const;

export const DEMO_REACTION_DELAY_SEC = {
  avStack: 0.15,
  human: 0.75,
} as const;

/**
 * Deterministic next-seed generator for Dynamic Traffic mode.
 * Keeps src/core 100% free of Math.random() so every drive remains replayable via its seed #.
 */
export function nextDynamicSeed(previousSeed: number, salt = 1): number {
  const rng = new Mulberry32((previousSeed >>> 0) ^ Math.imul(salt + 17, 0x9e3779b1));
  return 100000 + rng.int(0, 899999);
}

/**
 * 10-Mission Campaign ("Certify Unit 404") spanning all 7 Indian corridors.
 * Varied distances from quick 550 m sprints to 1,100 m endurance corridors.
 */
export const CAMPAIGN_MISSIONS: MissionDef[] = [
  {
    id: 'm1',
    number: 1,
    title: 'First Merge on Hyderabad ORR',
    corridorId: 'hyderabad-orr',
    weather: 'dry',
    targetSpeedKmh: 82,
    durationMeters: 550,
    trafficCount: 15,
    chaosRate: 0.12,
    maxJerkTarget: 12,
    minAvgKmhTarget: 58,
    seed: 10401,
    briefing: 'Hold smooth lane pace and clear merging traffic on the sweeping Outer Ring Road.',
    linkedUnit: '/academy/module-1?unit=1.1',
    hazardTag: 'Quick Sprint · 550m',
  },
  {
    id: 'm2',
    number: 2,
    title: 'Chai-Cup Comfort Run',
    corridorId: 'indore-corridor',
    weather: 'dry',
    targetSpeedKmh: 72,
    durationMeters: 640,
    trafficCount: 13,
    chaosRate: 0.1,
    maxJerkTarget: 7.5,
    minAvgKmhTarget: 52,
    seed: 10402,
    briefing: 'Keep acceleration transitions silky so your passenger chai cup never spills.',
    linkedUnit: '/academy/module-1?unit=1.2',
    hazardTag: 'Low Jerk · 640m',
  },
  {
    id: 'm3',
    number: 3,
    title: 'Stalled Truck Braking Test',
    corridorId: 'agra-lucknow',
    weather: 'dry',
    targetSpeedKmh: 96,
    durationMeters: 860,
    trafficCount: 16,
    chaosRate: 0.28,
    maxJerkTarget: 16,
    minAvgKmhTarget: 64,
    seed: 10403,
    briefing: 'High-speed expressway approach with dead-stopped trucks demanding clean TTC margin.',
    linkedUnit: '/academy/module-1?unit=1.3',
    hazardTag: 'High Speed · 860m',
  },
  {
    id: 'm4',
    number: 4,
    title: 'Mumbai Sea Link Wet Curve',
    corridorId: 'mumbai-sea-link',
    weather: 'wet',
    targetSpeedKmh: 68,
    durationMeters: 740,
    trafficCount: 18,
    chaosRate: 0.24,
    maxJerkTarget: 14,
    minAvgKmhTarget: 46,
    seed: 10404,
    briefing: 'Stay inside the shrinking Friction Circle along sweeping wet coastal bends.',
    linkedUnit: '/academy/module-1?unit=1.5',
    hazardTag: 'Wet Grip · 740m',
  },
  {
    id: 'm5',
    number: 5,
    title: 'Bengaluru Bus Occlusion',
    corridorId: 'bengaluru-orr',
    weather: 'dry',
    targetSpeedKmh: 64,
    durationMeters: 680,
    trafficCount: 22,
    chaosRate: 0.32,
    maxJerkTarget: 15,
    minAvgKmhTarget: 42,
    seed: 10405,
    briefing: 'Navigate around tall buses hiding scooters inside pitch-black LiDAR shadow cones.',
    linkedUnit: '/academy/module-2?unit=2.1',
    hazardTag: 'Occlusion · 680m',
  },
  {
    id: 'm6',
    number: 6,
    title: 'Winter Fog Ghost Filtering',
    corridorId: 'agra-lucknow',
    weather: 'fog',
    targetSpeedKmh: 76,
    durationMeters: 920,
    trafficCount: 20,
    chaosRate: 0.25,
    maxJerkTarget: 15,
    minAvgKmhTarget: 48,
    seed: 10406,
    briefing: 'Trust Kalman-filtered tracks through 18% sensor dropouts and dense Gaussian jitter.',
    linkedUnit: '/academy/module-2?unit=2.4',
    hazardTag: 'Fog Endurance · 920m',
  },
  {
    id: 'm7',
    number: 7,
    title: 'Silk Board Phantom Wave',
    corridorId: 'bengaluru-orr',
    weather: 'wet',
    targetSpeedKmh: 60,
    durationMeters: 780,
    trafficCount: 26,
    chaosRate: 0.36,
    maxJerkTarget: 16,
    minAvgKmhTarget: 35,
    seed: 10407,
    briefing: 'Thread through dense stop-and-go waves without triggering rear-end chain reactions.',
    linkedUnit: '/academy/module-3?unit=3.2',
    hazardTag: 'Dense Wave · 780m',
  },
  {
    id: 'm8',
    number: 8,
    title: 'Sector-09 Chicane Lattice',
    corridorId: 'sector-09',
    weather: 'dry',
    targetSpeedKmh: 70,
    durationMeters: 840,
    trafficCount: 20,
    chaosRate: 0.4,
    maxJerkTarget: 16,
    minAvgKmhTarget: 44,
    seed: 10408,
    briefing: 'Beat the tight proving loop using decisive Frenet lane changes and apex tracking.',
    linkedUnit: '/academy/module-3?unit=3.6',
    hazardTag: 'Tight Chicane · 840m',
  },
  {
    id: 'm9',
    number: 9,
    title: 'July Monsoon Hydroplane',
    corridorId: 'mumbai-sea-link',
    weather: 'monsoon',
    targetSpeedKmh: 60,
    durationMeters: 960,
    trafficCount: 24,
    chaosRate: 0.46,
    maxJerkTarget: 17,
    minAvgKmhTarget: 36,
    seed: 10409,
    briefing: 'Survive standing puddles (μ=0.38), wiper blur, and sudden auto-rickshaw cut-ins.',
    linkedUnit: '/academy/module-5?unit=5.4',
    hazardTag: 'Monsoon · 960m',
  },
  {
    id: 'm10',
    number: 10,
    title: 'NH-909 Certification Final',
    corridorId: 'nh-909',
    weather: 'monsoon',
    targetSpeedKmh: 78,
    durationMeters: 1100,
    trafficCount: 30,
    chaosRate: 0.56,
    maxJerkTarget: 18,
    minAvgKmhTarget: 44,
    seed: 10410,
    briefing: 'The Chief Autonomy endurance run: stalled trucks, auto cut-ins, wrong-way scooters & rain.',
    linkedUnit: '/academy/module-5?unit=5.7',
    hazardTag: 'Endurance · 1100m',
  },
];

export function buildMissionConfig(
  mission: MissionDef,
  policies: SimConfig['activePolicies'],
  overrides?: { seed?: number; endless?: boolean }
): SimConfig {
  const wm = WEATHER_META[mission.weather];
  const corridor = CORRIDORS[mission.corridorId];
  return {
    seed: overrides?.seed ?? mission.seed,
    corridorId: mission.corridorId,
    weather: mission.weather,
    mode: 'campaign',
    targetSpeedKmh: mission.targetSpeedKmh,
    durationMeters: mission.durationMeters,
    trafficCount: mission.trafficCount,
    laneCount: corridor.lanes,
    laneWidth: corridor.laneWidth,
    chaosRate: mission.chaosRate,
    sensorNoiseStd: wm.noiseStd,
    sensorDropoutRate: wm.dropout,
    latencyTicks: mission.weather === 'fog' ? 9 : 4,
    activePolicies: policies,
    endless: Boolean(overrides?.endless),
  };
}

export function buildDailyConfig(
  policies: SimConfig['activePolicies'],
  date: Date = new Date()
): {
  config: SimConfig;
  dateKey: string;
} {
  const { seed, dateKey } = getDailyIstSeed(date);
  const corridors: CorridorId[] = [
    'hyderabad-orr',
    'bengaluru-orr',
    'mumbai-sea-link',
    'indore-corridor',
    'agra-lucknow',
    'sector-09',
    'nh-909',
  ];
  const weathers: WeatherId[] = ['dry', 'wet', 'fog', 'monsoon'];
  const corridorId = corridors[seed % corridors.length];
  const weather = weathers[(seed >>> 4) % weathers.length];
  const wm = WEATHER_META[weather];
  const corridor = CORRIDORS[corridorId];
  return {
    dateKey,
    config: {
      seed,
      corridorId,
      weather,
      mode: 'daily',
      targetSpeedKmh: 66 + (seed % 20),
      durationMeters: 720 + (seed % 5) * 80,
      trafficCount: 16 + (seed % 12),
      laneCount: corridor.lanes,
      laneWidth: corridor.laneWidth,
      chaosRate: 0.25 + ((seed % 30) / 100),
      sensorNoiseStd: wm.noiseStd,
      sensorDropoutRate: wm.dropout,
      latencyTicks: weather === 'fog' ? 8 : 4,
      activePolicies: policies,
      endless: false,
    },
  };
}

/** Deterministic 100-seed benchmark corpus metadata (matches public/scenarios/benchmark_100_seeds.json). */
export function generateBenchmarkSeedList(): { seed: number; corridorId: CorridorId; weather: WeatherId; chaosRate: number; trafficCount: number }[] {
  const corridors: CorridorId[] = [
    'hyderabad-orr',
    'bengaluru-orr',
    'mumbai-sea-link',
    'indore-corridor',
    'agra-lucknow',
    'sector-09',
    'nh-909',
  ];
  const weathers: WeatherId[] = ['dry', 'wet', 'fog', 'monsoon'];
  const list = [];
  for (let i = 0; i < 100; i++) {
    list.push({
      seed: 404000 + i * 37,
      corridorId: corridors[i % corridors.length],
      weather: weathers[(i * 3) % weathers.length],
      chaosRate: Number((0.12 + (i % 6) * 0.08).toFixed(2)),
      trafficCount: 12 + (i % 12),
    });
  }
  return list;
}
