import {
  runStackHeadless,
  validateStackConfig,
  type AutonomyStackConfig,
  type StackBrainExtras,
} from './autonomyStack.ts';
import { wilsonInterval95, type ConfidenceInterval } from './stats.ts';
import type { WeatherId } from './types.ts';

export interface ExperimentConfigEntry {
  id: string;
  label: string;
  stack: AutonomyStackConfig;
}

export interface ExperimentSeedOutcome {
  seed: number;
  weather: WeatherId;
  crashed: boolean;
  finished: boolean;
  minTtc: number;
  avgSpeedKmh: number;
  rmsJerk: number;
  excessiveStop: boolean;
  shieldOverrides: number;
  failureCause: 'none' | 'occlusion' | 'hydroplane' | 'cutin' | 'wrong-way' | 'box-in';
}

export interface ExperimentWeatherRow {
  weather: WeatherId;
  total: number;
  survived: number;
  survivalPct: number;
}

export interface ExperimentAggregatedResult {
  configId: string;
  label: string;
  stack: AutonomyStackConfig;
  totalSeeds: number;
  survivalPct: number;
  completionPct: number;
  survivalCi95: ConfidenceInterval | null;
  completionCi95: ConfidenceInterval | null;
  smallSampleWarning: boolean;
  avgSpeedKmh: number;
  avgMinTtc: number;
  avgJerk: number;
  excessiveStopPct: number;
  totalShieldOverrides: number;
  weatherBreakdown: ExperimentWeatherRow[];
  failureBreakdown: Record<string, number>;
  seedOutcomes: ExperimentSeedOutcome[];
}

export function generateExperimentSeeds(baseSeed: number, count: number): number[] {
  const safeBase = Number.isFinite(baseSeed) ? Math.max(1, Math.round(baseSeed)) : 404100;
  const safeCount = Math.max(2, Math.min(40, Math.round(count)));
  const out: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    out.push(safeBase + i * 137);
  }
  return out;
}

export function validateExperimentConfigs(configs: unknown): {
  valid: boolean;
  errors: string[];
  cleaned: ExperimentConfigEntry[];
} {
  const errors: string[] = [];
  if (!Array.isArray(configs)) {
    return { valid: false, errors: ['Configurations must be a list.'], cleaned: [] };
  }
  if (configs.length < 2) errors.push('Add at least 2 configurations to compare fairly.');
  if (configs.length > 4) errors.push('Compare at most 4 configurations at once.');

  const cleaned: ExperimentConfigEntry[] = [];
  for (const item of configs.slice(0, 4)) {
    if (!item || typeof item !== 'object') {
      errors.push('Invalid configuration entry.');
      continue;
    }
    const o = item as Record<string, unknown>;
    const stack = validateStackConfig(o.stack);
    if (!stack) {
      errors.push(`Invalid stack settings for "${String(o.label ?? 'Config')}".`);
      continue;
    }
    cleaned.push({
      id: typeof o.id === 'string' && o.id ? o.id.slice(0, 48) : `cfg-${cleaned.length + 1}`,
      label: typeof o.label === 'string' && o.label.trim() ? o.label.trim().slice(0, 40) : `Config ${cleaned.length + 1}`,
      stack,
    });
  }

  return { valid: errors.length === 0 && cleaned.length >= 2, errors, cleaned };
}

export function runExperimentSingleSeed(
  entry: ExperimentConfigEntry,
  seed: number,
  extras?: StackBrainExtras
): ExperimentSeedOutcome {
  const res = runStackHeadless({ ...entry.stack, seed }, extras);
  return {
    seed,
    weather: entry.stack.weather,
    crashed: res.crashed,
    finished: res.finished,
    minTtc: res.minTtc,
    avgSpeedKmh: res.avgSpeedKmh,
    rmsJerk: res.rmsJerk,
    excessiveStop: res.excessiveStop,
    shieldOverrides: res.shieldOverrides,
    failureCause: res.failureCause,
  };
}

export function aggregateExperimentOutcomes(
  entry: ExperimentConfigEntry,
  outcomes: ExperimentSeedOutcome[]
): ExperimentAggregatedResult {
  const n = Math.max(1, outcomes.length);
  const survivedCount = outcomes.filter((o) => !o.crashed).length;
  const finishedCount = outcomes.filter((o) => o.finished && !o.crashed).length;
  const stopCount = outcomes.filter((o) => o.excessiveStop).length;
  const avgSpeedKmh = outcomes.reduce((a, b) => a + b.avgSpeedKmh, 0) / n;
  const avgMinTtc = outcomes.reduce((a, b) => a + Math.min(20, b.minTtc), 0) / n;
  const avgJerk = outcomes.reduce((a, b) => a + b.rmsJerk, 0) / n;
  const totalShieldOverrides = outcomes.reduce((a, b) => a + b.shieldOverrides, 0);

  const weatherMap = new Map<WeatherId, { total: number; survived: number }>();
  const failureBreakdown: Record<string, number> = {};
  for (const o of outcomes) {
    const w = weatherMap.get(o.weather) ?? { total: 0, survived: 0 };
    w.total += 1;
    if (!o.crashed) w.survived += 1;
    weatherMap.set(o.weather, w);
    if (o.crashed && o.failureCause !== 'none') {
      failureBreakdown[o.failureCause] = (failureBreakdown[o.failureCause] ?? 0) + 1;
    }
  }

  const smallSampleWarning = outcomes.length < 15;
  return {
    configId: entry.id,
    label: entry.label,
    stack: entry.stack,
    totalSeeds: outcomes.length,
    survivalPct: Number(((survivedCount / n) * 100).toFixed(1)),
    completionPct: Number(((finishedCount / n) * 100).toFixed(1)),
    survivalCi95: outcomes.length >= 15 ? wilsonInterval95(survivedCount, outcomes.length) : null,
    completionCi95: outcomes.length >= 15 ? wilsonInterval95(finishedCount, outcomes.length) : null,
    smallSampleWarning,
    avgSpeedKmh: Number(avgSpeedKmh.toFixed(1)),
    avgMinTtc: Number(avgMinTtc.toFixed(2)),
    avgJerk: Number(avgJerk.toFixed(2)),
    excessiveStopPct: Number(((stopCount / n) * 100).toFixed(1)),
    totalShieldOverrides,
    weatherBreakdown: Array.from(weatherMap.entries()).map(([weather, st]) => ({
      weather,
      total: st.total,
      survived: st.survived,
      survivalPct: Number(((st.survived / Math.max(1, st.total)) * 100).toFixed(1)),
    })),
    failureBreakdown,
    seedOutcomes: outcomes,
  };
}

export function serializeExperimentCsv(results: ExperimentAggregatedResult[], seeds: number[]): string {
  const header = [
    'config',
    'perception',
    'planner',
    'controller',
    'safety',
    'weather',
    'target_speed_kmh',
    'seeds',
    'survival_pct',
    'completion_pct',
    'avg_speed_kmh',
    'avg_min_ttc_s',
    'avg_jerk_ms3',
    'excessive_stop_pct',
    'shield_overrides',
  ].join(',');
  const rows = results.map((r) =>
    [
      `"${r.label.replace(/"/g, '""')}"`,
      r.stack.perception,
      r.stack.planner,
      r.stack.controller,
      r.stack.safety,
      r.stack.weather,
      r.stack.targetSpeedKmh,
      seeds.length,
      r.survivalPct,
      r.completionPct,
      r.avgSpeedKmh,
      r.avgMinTtc,
      r.avgJerk,
      r.excessiveStopPct,
      r.totalShieldOverrides,
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
