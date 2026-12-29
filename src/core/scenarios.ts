import { getDailyUtcSeed } from './prng.ts';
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
 * 10-Mission Campaign ("Certify Unit 404") spanning all 7 Indian corridors (zero Kanpur refs).
 */
export const CAMPAIGN_MISSIONS: MissionDef[] = [
  {
    id: 'm1',
    number: 1,
    title: 'First Merge on Hyderabad ORR',
    corridorId: 'hyderabad-orr',
    weather: 'dry',
    targetSpeedKmh: 76,
    durationMeters: 520,
    trafficCount: 14,
    chaosRate: 0.1,
    maxJerkTarget: 12,
    minAvgKmhTarget: 55,
    seed: 10401,
    briefing: 'Hold smooth lane pace and clear merging traffic on the sweeping Outer Ring Road.',
    linkedUnit: '/academy/module-1?unit=1.1',
    hazardTag: 'Merging Traffic',
  },
  {
    id: 'm2',
    number: 2,
    title: 'Chai-Cup Comfort Run',
    corridorId: 'indore-corridor',
    weather: 'dry',
    targetSpeedKmh: 70,
    durationMeters: 500,
    trafficCount: 12,
    chaosRate: 0.08,
    maxJerkTarget: 7.5,
    minAvgKmhTarget: 52,
    seed: 10402,
    briefing: 'Keep acceleration transitions silky so your passenger chai cup never spills.',
    linkedUnit: '/academy/module-1?unit=1.2',
    hazardTag: 'Low Jerk Goal',
  },
  {
    id: 'm3',
    number: 3,
    title: 'Stalled Truck Braking Test',
    corridorId: 'agra-lucknow',
    weather: 'dry',
    targetSpeedKmh: 92,
    durationMeters: 580,
    trafficCount: 13,
    chaosRate: 0.25,
    maxJerkTarget: 16,
    minAvgKmhTarget: 62,
    seed: 10403,
    briefing: 'High-speed expressway approach with dead-stopped trucks demanding clean TTC margin.',
    linkedUnit: '/academy/module-1?unit=1.3',
    hazardTag: 'Stalled Trucks',
  },
  {
    id: 'm4',
    number: 4,
    title: 'Mumbai Sea Link Wet Curve',
    corridorId: 'mumbai-sea-link',
    weather: 'wet',
    targetSpeedKmh: 68,
    durationMeters: 560,
    trafficCount: 14,
    chaosRate: 0.2,
    maxJerkTarget: 14,
    minAvgKmhTarget: 46,
    seed: 10404,
    briefing: 'Stay inside the shrinking Friction Circle along sweeping wet coastal bends.',
    linkedUnit: '/academy/module-1?unit=1.5',
    hazardTag: 'Wet Grip μ=0.56',
  },
  {
    id: 'm5',
    number: 5,
    title: 'Bengaluru Bus Occlusion',
    corridorId: 'bengaluru-orr',
    weather: 'dry',
    targetSpeedKmh: 64,
    durationMeters: 540,
    trafficCount: 18,
    chaosRate: 0.3,
    maxJerkTarget: 15,
    minAvgKmhTarget: 42,
    seed: 10405,
    briefing: 'Navigate around tall buses hiding scooters inside pitch-black LiDAR shadow cones.',
    linkedUnit: '/academy/module-2?unit=2.1',
    hazardTag: 'Occlusion Blind Spot',
  },
  {
    id: 'm6',
    number: 6,
    title: 'Winter Fog Ghost Filtering',
    corridorId: 'agra-lucknow',
    weather: 'fog',
    targetSpeedKmh: 72,
    durationMeters: 580,
    trafficCount: 15,
    chaosRate: 0.22,
    maxJerkTarget: 15,
    minAvgKmhTarget: 46,
    seed: 10406,
    briefing: 'Trust Kalman-filtered tracks through 18% sensor dropouts and dense Gaussian jitter.',
    linkedUnit: '/academy/module-2?unit=2.4',
    hazardTag: 'Fog Dropouts',
  },
  {
    id: 'm7',
    number: 7,
    title: 'Silk Board Phantom Wave',
    corridorId: 'bengaluru-orr',
    weather: 'wet',
    targetSpeedKmh: 62,
    durationMeters: 560,
    trafficCount: 22,
    chaosRate: 0.35,
    maxJerkTarget: 16,
    minAvgKmhTarget: 36,
    seed: 10407,
    briefing: 'Thread through dense stop-and-go waves without triggering rear-end chain reactions.',
    linkedUnit: '/academy/module-3?unit=3.2',
    hazardTag: 'Dense IDM Wave',
  },
  {
    id: 'm8',
    number: 8,
    title: 'Sector-09 Chicane Lattice',
    corridorId: 'sector-09',
    weather: 'dry',
    targetSpeedKmh: 68,
    durationMeters: 600,
    trafficCount: 16,
    chaosRate: 0.38,
    maxJerkTarget: 16,
    minAvgKmhTarget: 44,
    seed: 10408,
    briefing: 'Beat the tight proving loop using decisive Frenet lane changes and apex tracking.',
    linkedUnit: '/academy/module-3?unit=3.6',
    hazardTag: 'Tight Chicane',
  },
  {
    id: 'm9',
    number: 9,
    title: 'July Monsoon Hydroplane',
    corridorId: 'mumbai-sea-link',
    weather: 'monsoon',
    targetSpeedKmh: 60,
    durationMeters: 600,
    trafficCount: 18,
    chaosRate: 0.45,
    maxJerkTarget: 17,
    minAvgKmhTarget: 36,
    seed: 10409,
    briefing: 'Survive standing puddles (μ=0.38), wiper blur, and sudden auto-rickshaw cut-ins.',
    linkedUnit: '/academy/module-5?unit=5.4',
    hazardTag: 'Hydroplane Puddles',
  },
  {
    id: 'm10',
    number: 10,
    title: 'NH-909 Certification Final',
    corridorId: 'nh-909',
    weather: 'monsoon',
    targetSpeedKmh: 76,
    durationMeters: 680,
    trafficCount: 22,
    chaosRate: 0.55,
    maxJerkTarget: 18,
    minAvgKmhTarget: 44,
    seed: 10410,
    briefing: 'The Chief Autonomy exam: stalled trucks, auto cut-ins, wrong-way scooters & rain.',
    linkedUnit: '/academy/module-5?unit=5.7',
    hazardTag: 'Full Indian Chaos',
  },
];

export function buildMissionConfig(mission: MissionDef, policies: SimConfig['activePolicies']): SimConfig {
  const wm = WEATHER_META[mission.weather];
  return {
    seed: mission.seed,
    corridorId: mission.corridorId,
    weather: mission.weather,
    mode: 'campaign',
    targetSpeedKmh: mission.targetSpeedKmh,
    durationMeters: mission.durationMeters,
    trafficCount: mission.trafficCount,
    laneCount: 4,
    laneWidth: 3.5,
    chaosRate: mission.chaosRate,
    sensorNoiseStd: wm.noiseStd,
    sensorDropoutRate: wm.dropout,
    latencyTicks: mission.weather === 'fog' ? 9 : 4,
    activePolicies: policies,
  };
}

export function buildDailyConfig(policies: SimConfig['activePolicies'], date: Date = new Date()): {
  config: SimConfig;
  dateKey: string;
} {
  const { seed, dateKey } = getDailyUtcSeed(date);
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
  return {
    dateKey,
    config: {
      seed,
      corridorId,
      weather,
      mode: 'daily',
      targetSpeedKmh: 66 + (seed % 20),
      durationMeters: 580,
      trafficCount: 14 + (seed % 10),
      laneCount: 4,
      laneWidth: 3.5,
      chaosRate: 0.25 + ((seed % 30) / 100),
      sensorNoiseStd: wm.noiseStd,
      sensorDropoutRate: wm.dropout,
      latencyTicks: weather === 'fog' ? 8 : 4,
      activePolicies: policies,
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
