import type { CorridorId, CorridorMeta, RoadSample } from './types.ts';

export const CORRIDORS: Record<CorridorId, CorridorMeta> = {
  'hyderabad-orr': {
    id: 'hyderabad-orr',
    name: 'Hyderabad ORR',
    city: 'Hyderabad',
    lanes: 4,
    laneWidth: 3.6,
    curveAmp: 12,
    curveFreq: 0.0085,
    baseMu: 0.92,
    speedLimitKmh: 100,
    tagline: 'Fast sweeping 4-lane outer ring highway with merging ramps.',
    accent: '#38bdf8',
  },
  'bengaluru-orr': {
    id: 'bengaluru-orr',
    name: 'Bengaluru Silk Board',
    city: 'Bengaluru',
    lanes: 4,
    laneWidth: 3.4,
    curveAmp: 8,
    curveFreq: 0.011,
    baseMu: 0.85,
    speedLimitKmh: 75,
    tagline: 'Dense bus bays, occlusion blind spots, and sudden phantom traffic waves.',
    accent: '#34d399',
  },
  'mumbai-sea-link': {
    id: 'mumbai-sea-link',
    name: 'Mumbai Sea Link',
    city: 'Mumbai',
    lanes: 4,
    laneWidth: 3.5,
    curveAmp: 22,
    curveFreq: 0.0125,
    baseMu: 0.56,
    speedLimitKmh: 80,
    tagline: 'Curved monsoon coastal ramp with wet grip limits and hydroplane puddles.',
    accent: '#2dd4bf',
  },
  'indore-corridor': {
    id: 'indore-corridor',
    name: 'Indore Super Corridor',
    city: 'Indore',
    lanes: 3,
    laneWidth: 3.6,
    curveAmp: 6,
    curveFreq: 0.007,
    baseMu: 0.94,
    speedLimitKmh: 80,
    tagline: 'Wide urban avenue ideal for smoothness, jerk comfort, and roundabout tests.',
    accent: '#38bdf8',
  },
  'agra-lucknow': {
    id: 'agra-lucknow',
    name: 'Agra–Lucknow Expressway',
    city: 'Agra–Lucknow',
    lanes: 3,
    laneWidth: 3.75,
    curveAmp: 4,
    curveFreq: 0.0045,
    baseMu: 0.88,
    speedLimitKmh: 110,
    tagline: 'High-speed corridor testing winter fog dropouts, braking distance, and TTC.',
    accent: '#f59e0b',
  },
  'sector-09': {
    id: 'sector-09',
    name: 'Sector-09 Test Loop',
    city: 'Sector-09',
    lanes: 3,
    laneWidth: 3.5,
    curveAmp: 16,
    curveFreq: 0.015,
    baseMu: 0.9,
    speedLimitKmh: 75,
    tagline: 'Tight chicane proving loop built for A* search and NEAT evolution.',
    accent: '#a78bfa',
  },
  'nh-909': {
    id: 'nh-909',
    name: 'NH-909 Chaos Gauntlet',
    city: 'NH-909',
    lanes: 4,
    laneWidth: 3.5,
    curveAmp: 14,
    curveFreq: 0.01,
    baseMu: 0.72,
    speedLimitKmh: 90,
    tagline: 'Mixed Indian highway with stalled trucks, auto cut-ins, and wrong-way scooters.',
    accent: '#f43f5e',
  },
};

export const CORRIDOR_LIST: CorridorMeta[] = Object.values(CORRIDORS);

/**
 * Evaluate centerline geometry at arc-parameter s (metres).
 * Road runs along +X in world space with lateral sinusoidal S-curves along Y.
 */
export function sampleRoad(corridorId: CorridorId, s: number): RoadSample {
  const meta = CORRIDORS[corridorId];
  const a = meta.curveAmp;
  const w = meta.curveFreq;
  // Blend gently from straight launch (s < 35m) into sweeping curves
  const env = s <= 0 ? 0 : Math.min(1, s / 45);
  const y = env * a * Math.sin(w * s);
  const dy = env * a * w * Math.cos(w * s) + (env < 1 && s > 0 ? (1 / 45) * a * Math.sin(w * s) : 0);
  const d2y = -env * a * w * w * Math.sin(w * s);
  const yaw = Math.atan(dy);
  const denom = Math.pow(1 + dy * dy, 1.5);
  const curvature = d2y / Math.max(1e-6, denom);
  return { s, x: s, y, yaw, curvature };
}

/**
 * Convert Frenet coordinates (s, d) into world coordinates (x, y, yaw).
 * Positive d points to the right of the travel direction.
 */
export function frenetToWorld(
  corridorId: CorridorId,
  s: number,
  d: number
): { x: number; y: number; yaw: number; curvature: number } {
  const c = sampleRoad(corridorId, s);
  const nx = -Math.sin(c.yaw);
  const ny = Math.cos(c.yaw);
  return {
    x: c.x + nx * d,
    y: c.y + ny * d,
    yaw: c.yaw,
    curvature: c.curvature,
  };
}

/**
 * Compute lateral offset d (cross-track error) of a world point relative to corridor at s.
 */
export function worldToFrenetOffset(corridorId: CorridorId, x: number, y: number): { s: number; d: number; yaw: number; curvature: number } {
  const s = x;
  const c = sampleRoad(corridorId, s);
  const nx = -Math.sin(c.yaw);
  const ny = Math.cos(c.yaw);
  const d = (x - c.x) * nx + (y - c.y) * ny;
  return { s, d, yaw: c.yaw, curvature: c.curvature };
}

/** Return lane center lateral offsets d for a corridor with N lanes. */
export function getLaneCenters(corridorId: CorridorId): number[] {
  const { lanes, laneWidth } = CORRIDORS[corridorId];
  const halfSpan = ((lanes - 1) * laneWidth) / 2;
  const out: number[] = [];
  for (let i = 0; i < lanes; i++) {
    out.push(-halfSpan + i * laneWidth);
  }
  return out;
}

/** Road half-width including slight shoulder margin (m). */
export function getRoadHalfWidth(corridorId: CorridorId): number {
  const { lanes, laneWidth } = CORRIDORS[corridorId];
  return (lanes * laneWidth) / 2;
}
