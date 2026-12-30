import { clamp } from './physics.ts';
import { CORRIDORS } from './roadSpline.ts';
import type {
  ChaosKind,
  CorridorId,
  PerceptionQualityMode,
  PolicyId,
  SimConfig,
  WeatherId,
} from './types.ts';

export interface PlacedHazard {
  kind: ChaosKind;
  offsetM: number; // distance ahead of start [30..800]
  lane: number; // 0..3
}

export interface CustomScenario {
  id: string;
  name: string;
  corridorId: CorridorId;
  weather: WeatherId;
  trafficCount: number;
  targetSpeedKmh: number;
  durationMeters: number;
  seed: number;
  perceptionMode: PerceptionQualityMode;
  sensorNoiseStd: number;
  sensorDropoutRate: number;
  latencyTicks: number;
  policy: PolicyId;
  hazards: PlacedHazard[];
  createdAt: string;
}

export const MAX_SCENARIO_URL_BYTES = 1800;

const VALID_CORRIDORS = new Set<string>(Object.keys(CORRIDORS));
const VALID_WEATHERS = new Set<WeatherId>(['dry', 'wet', 'fog', 'monsoon']);
const VALID_MODES = new Set<PerceptionQualityMode>(['ground-truth', 'raw-noisy', 'fused-kalman', 'degraded']);
const VALID_POLICIES = new Set<PolicyId>(['math', 'neat', 'clone', 'rl', 'manual']);
const VALID_HAZARDS = new Set<ChaosKind>(['stalled-car', 'auto-cutin', 'wrong-way', 'puddle', 'cone']);

export function makeDefaultScenario(): CustomScenario {
  return {
    id: `forge-${Date.now()}`,
    name: 'Monsoon Bus Ambush',
    corridorId: 'mumbai-sea-link',
    weather: 'monsoon',
    trafficCount: 16,
    targetSpeedKmh: 76,
    durationMeters: 520,
    seed: 404777,
    perceptionMode: 'fused-kalman',
    sensorNoiseStd: 0.35,
    sensorDropoutRate: 0.08,
    latencyTicks: 4,
    policy: 'math',
    hazards: [
      { kind: 'puddle', offsetM: 120, lane: 1 },
      { kind: 'stalled-car', offsetM: 220, lane: 2 },
      { kind: 'auto-cutin', offsetM: 320, lane: 0 },
    ],
    createdAt: new Date().toISOString(),
  };
}

/** Strictly validate an untrusted CustomScenario object (zero code execution). */
export function validateCustomScenario(raw: unknown): CustomScenario | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const corridorId = typeof o.corridorId === 'string' && VALID_CORRIDORS.has(o.corridorId)
    ? (o.corridorId as CorridorId)
    : null;
  if (!corridorId) return null;

  const weather = VALID_WEATHERS.has(o.weather as WeatherId) ? (o.weather as WeatherId) : 'dry';
  const perceptionMode = VALID_MODES.has(o.perceptionMode as PerceptionQualityMode)
    ? (o.perceptionMode as PerceptionQualityMode)
    : 'fused-kalman';
  const policy = VALID_POLICIES.has(o.policy as PolicyId) ? (o.policy as PolicyId) : 'math';
  const maxLane = Math.max(0, CORRIDORS[corridorId].lanes - 1);

  const hazards: PlacedHazard[] = [];
  if (Array.isArray(o.hazards)) {
    for (const h of o.hazards.slice(0, 24)) {
      if (!h || typeof h !== 'object') continue;
      const ho = h as Record<string, unknown>;
      if (!VALID_HAZARDS.has(ho.kind as ChaosKind)) continue;
      const offsetM = typeof ho.offsetM === 'number' && Number.isFinite(ho.offsetM) ? clamp(Math.round(ho.offsetM), 30, 900) : 120;
      const lane = typeof ho.lane === 'number' && Number.isFinite(ho.lane) ? clamp(Math.round(ho.lane), 0, maxLane) : 0;
      hazards.push({ kind: ho.kind as ChaosKind, offsetM, lane });
    }
  }

  return {
    id: typeof o.id === 'string' ? o.id.slice(0, 64) : `forge-${Date.now()}`,
    name: typeof o.name === 'string' ? o.name.trim().slice(0, 56) || 'Custom Scenario' : 'Custom Scenario',
    corridorId,
    weather,
    trafficCount: typeof o.trafficCount === 'number' && Number.isFinite(o.trafficCount) ? clamp(Math.round(o.trafficCount), 2, 36) : 14,
    targetSpeedKmh: typeof o.targetSpeedKmh === 'number' && Number.isFinite(o.targetSpeedKmh) ? clamp(Math.round(o.targetSpeedKmh), 30, 120) : 76,
    durationMeters: typeof o.durationMeters === 'number' && Number.isFinite(o.durationMeters) ? clamp(Math.round(o.durationMeters), 220, 1400) : 520,
    seed: typeof o.seed === 'number' && Number.isFinite(o.seed) ? clamp(Math.round(o.seed), 1, 9999999) : 404777,
    perceptionMode,
    sensorNoiseStd: typeof o.sensorNoiseStd === 'number' && Number.isFinite(o.sensorNoiseStd) ? clamp(o.sensorNoiseStd, 0, 1.2) : 0.25,
    sensorDropoutRate: typeof o.sensorDropoutRate === 'number' && Number.isFinite(o.sensorDropoutRate) ? clamp(o.sensorDropoutRate, 0, 0.45) : 0.05,
    latencyTicks: typeof o.latencyTicks === 'number' && Number.isFinite(o.latencyTicks) ? clamp(Math.round(o.latencyTicks), 0, 12) : 3,
    policy,
    hazards,
    createdAt: typeof o.createdAt === 'string' ? o.createdAt.slice(0, 40) : new Date().toISOString(),
  };
}

export function scenarioToSimConfig(sc: CustomScenario): SimConfig {
  const c = CORRIDORS[sc.corridorId];
  return {
    seed: sc.seed,
    corridorId: sc.corridorId,
    weather: sc.weather,
    mode: sc.policy === 'manual' ? 'manual' : 'campaign',
    targetSpeedKmh: sc.targetSpeedKmh,
    durationMeters: sc.durationMeters,
    trafficCount: sc.trafficCount,
    laneCount: c.lanes,
    laneWidth: c.laneWidth,
    chaosRate: 0.25,
    sensorNoiseStd: sc.sensorNoiseStd,
    sensorDropoutRate: sc.sensorDropoutRate,
    latencyTicks: sc.latencyTicks,
    activePolicies: [sc.policy],
    perceptionMode: sc.perceptionMode,
  };
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const padLen = (4 - (token.length % 4)) % 4;
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Encode a CustomScenario into a compact base64url string (enforced < 1.8 KB). */
export function encodeScenarioUrlToken(sc: CustomScenario): string | null {
  const compact = JSON.stringify({
    v: 1,
    n: sc.name,
    c: sc.corridorId,
    w: sc.weather,
    t: sc.trafficCount,
    spd: sc.targetSpeedKmh,
    d: sc.durationMeters,
    s: sc.seed,
    pm: sc.perceptionMode,
    ns: sc.sensorNoiseStd,
    dr: sc.sensorDropoutRate,
    lt: sc.latencyTicks,
    p: sc.policy,
    h: sc.hazards.map((x) => [x.kind, x.offsetM, x.lane]),
  });
  const tok = toBase64Url(compact);
  if (tok.length > MAX_SCENARIO_URL_BYTES) return null;
  return tok;
}

export function decodeScenarioUrlToken(token: string): CustomScenario | null {
  try {
    if (!token || token.length > MAX_SCENARIO_URL_BYTES) return null;
    const obj = JSON.parse(fromBase64Url(token)) as Record<string, unknown>;
    if (obj.v !== 1) return null;
    const hazards = Array.isArray(obj.h)
      ? obj.h
          .filter((x): x is [string, number, number] => Array.isArray(x) && x.length === 3)
          .map(([kind, offsetM, lane]) => ({ kind, offsetM, lane }))
      : [];
    return validateCustomScenario({
      id: `url-${Date.now()}`,
      name: obj.n,
      corridorId: obj.c,
      weather: obj.w,
      trafficCount: obj.t,
      targetSpeedKmh: obj.spd,
      durationMeters: obj.d,
      seed: obj.s,
      perceptionMode: obj.pm,
      sensorNoiseStd: obj.ns,
      sensorDropoutRate: obj.dr,
      latencyTicks: obj.lt,
      policy: obj.p,
      hazards,
    });
  } catch {
    return null;
  }
}
