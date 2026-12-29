import type { CorridorId, LensMode, PolicyId, WeatherId } from '../core/types.ts';

export interface ReplayUrlParams {
  seed: number;
  mode: 'campaign' | 'battle' | 'daily' | 'manual';
  preset: CorridorId;
  weather?: WeatherId;
  focus: PolicyId;
  lens: LensMode;
}

const VALID_MODES = new Set(['campaign', 'battle', 'daily', 'manual']);
const VALID_CORRIDORS = new Set<CorridorId>([
  'hyderabad-orr',
  'bengaluru-orr',
  'mumbai-sea-link',
  'indore-corridor',
  'agra-lucknow',
  'sector-09',
  'nh-909',
]);
const VALID_WEATHERS = new Set<WeatherId>(['dry', 'wet', 'fog', 'monsoon']);
const VALID_POLICIES = new Set<PolicyId>(['math', 'neat', 'clone', 'rl', 'manual']);

/** Encode simulation parameters into shareable URL query string. */
export function encodeReplayParams(p: ReplayUrlParams): string {
  const sp = new URLSearchParams();
  sp.set('seed', String(p.seed >>> 0));
  sp.set('mode', p.mode);
  sp.set('preset', p.preset);
  if (p.weather) sp.set('weather', p.weather);
  sp.set('focus', p.focus);
  sp.set('lens', p.lens);
  return `?${sp.toString()}`;
}

/** Parse shareable URL query string back into typed parameters. */
export function decodeReplayParams(search: string): Partial<ReplayUrlParams> {
  const sp = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const out: Partial<ReplayUrlParams> = {};
  const seedRaw = sp.get('seed');
  if (seedRaw !== null && /^\d+$/.test(seedRaw)) {
    out.seed = Number(seedRaw) >>> 0;
  }
  const modeRaw = sp.get('mode');
  if (modeRaw && VALID_MODES.has(modeRaw)) {
    out.mode = modeRaw as ReplayUrlParams['mode'];
  }
  const presetRaw = sp.get('preset') as CorridorId | null;
  if (presetRaw && VALID_CORRIDORS.has(presetRaw)) {
    out.preset = presetRaw;
  }
  const weatherRaw = sp.get('weather') as WeatherId | null;
  if (weatherRaw && VALID_WEATHERS.has(weatherRaw)) {
    out.weather = weatherRaw;
  }
  const focusRaw = sp.get('focus') as PolicyId | null;
  if (focusRaw && VALID_POLICIES.has(focusRaw)) {
    out.focus = focusRaw;
  }
  const lensRaw = sp.get('lens');
  if (lensRaw === 'plain' || lensRaw === 'engineer') {
    out.lens = lensRaw;
  }
  return out;
}
