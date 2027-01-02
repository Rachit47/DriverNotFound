import shippedNeatJson from './shippedNeatChampion.json';
import shippedPpoJson from './shippedPpoCheckpoint.json';
import shippedEval200Json from './shippedEval200.json';
import type { NeatGenome } from './neatEngine.ts';
import type { SerializedPpoCheckpoint } from './ppoTrainer.ts';
import type { PolicyId } from '../core/types.ts';

export interface CanonicalModeEval {
  totalSeeds: number;
  finishedCount: number;
  crashedCount: number;
  timedOutCount: number;
  completionRatePct: number;
  crashRatePct: number;
  crashFreePct: number;
  timeoutRatePct: number;
  completionCi95: { lowPct: number; highPct: number };
  crashFreeCi95: { lowPct: number; highPct: number };
  timeoutCi95: { lowPct: number; highPct: number };
  medianMinTtc: number | null;
  noConflictRuns: number;
  avgNormalRmsJerk: number | null;
  avgEmergencyRmsJerk: number | null;
  avgRmsJerk: number;
  avgSpeedKmh: number;
  supervisorOverridePct: number;
  supervisorInterventions: number;
  totalFrames: number;
}

export interface CanonicalDriverEvalEntry {
  checkpointId: string | null;
  shipped: boolean;
  lockedReason?: string;
  native: CanonicalModeEval | null;
  commonSupervisor: CanonicalModeEval | null;
}

export interface ShippedEval200Artifact {
  schemaVersion: number;
  generatedAt: string;
  physicsModel: string;
  durationMeters: number;
  maxSteps: number;
  seedCount: number;
  trainEvalOverlapCount: number;
  seeds: Array<{
    seed: number;
    corridorId: string;
    weather: string;
    chaosRate: number;
    trafficCount: number;
  }>;
  drivers: Record<Exclude<PolicyId, 'manual'>, CanonicalDriverEvalEntry>;
}

/** SINGLE canonical 200-road held-out evaluation artifact for all shipped drivers. */
export const SHIPPED_EVAL_200 = shippedEval200Json as ShippedEval200Artifact;

export function getShippedEvalSummary(
  id: Exclude<PolicyId, 'manual'>,
  mode: 'native' | 'commonSupervisor' = 'native'
): CanonicalModeEval | null {
  const entry = SHIPPED_EVAL_200.drivers[id];
  if (!entry || !entry.shipped) return null;
  return entry[mode];
}

export interface ShippedNeatHistoryEntry {
  gen: number;
  bestFitness: number;
  meanFitness: number;
  speciesCount: number;
  nodes: number;
  enabledConnections: number;
}

export interface ShippedNeatArtifact {
  schemaVersion: number;
  seed: number;
  popSize: number;
  generations: number;
  trainSeeds: number[];
  evalSeeds: number[];
  genome: NeatGenome;
  generationHistory: ShippedNeatHistoryEntry[];
  evalSummary: {
    episodes: number;
    finished: number;
    crashed: number;
    completionRatePct: number;
    crashRatePct: number;
    avgSpeedKmh: number;
  };
}

export interface ShippedPpoCurveEntry {
  iteration: number;
  avgReward: number;
  avgSpeedKmh: number;
  crashRatePct: number;
  shieldOverridePct: number;
  policyLoss: number;
  valueLoss: number;
}

export interface ShippedPpoArtifact {
  schemaVersion: number;
  seed: number;
  shipped: boolean;
  passBar: {
    minCompletionRatePct: number;
    maxCrashRatePct: number;
    maxShieldOverridePct: number;
  };
  lockReason: string | null;
  trainSeeds: number[];
  evalSeeds: number[];
  rewardCurve: ShippedPpoCurveEntry[];
  evalSummary: {
    episodes: number;
    completionRatePct: number;
    crashRatePct: number;
    avgReward: number;
    avgSpeedKmh: number;
    shieldOverridePct: number;
  };
  checkpoint: SerializedPpoCheckpoint | null;
}

export const SHIPPED_NEAT_ARTIFACT = shippedNeatJson as ShippedNeatArtifact;
export const SHIPPED_NEAT_CHAMPION: NeatGenome = SHIPPED_NEAT_ARTIFACT.genome;

export const SHIPPED_PPO_ARTIFACT = shippedPpoJson as unknown as ShippedPpoArtifact;
export const SHIPPED_PPO_CHECKPOINT: SerializedPpoCheckpoint | null =
  SHIPPED_PPO_ARTIFACT.shipped ? SHIPPED_PPO_ARTIFACT.checkpoint : null;

import { DRIVER_REGISTRY } from '../core/driverRegistry.ts';

export interface DriverDisplaySpec {
  id: Exclude<PolicyId, 'manual'>;
  name: string;
  shortLabel: string;
  pairedLabel: string;
  fullLabel: string;
  order: number;
  color: string;
  shape: 'square' | 'diamond' | 'triangle' | 'circle';
  shapeGlyph: '■' | '◆' | '▲' | '●';
  whatIsIt: string;
  whyItExists: string;
  howItDecides: string;
  goodAt: string;
  failsAt: string;
  howMade: string;
  isNeural: boolean;
}

export const DRIVER_DISPLAY: Record<Exclude<PolicyId, 'manual'>, DriverDisplaySpec> = {
  math: {
    id: 'math',
    name: DRIVER_REGISTRY.math.pairedLabel,
    shortLabel: DRIVER_REGISTRY.math.shortLabel,
    pairedLabel: DRIVER_REGISTRY.math.pairedLabel,
    fullLabel: DRIVER_REGISTRY.math.fullLabel,
    order: DRIVER_REGISTRY.math.order,
    color: DRIVER_REGISTRY.math.color,
    shape: DRIVER_REGISTRY.math.shape,
    shapeGlyph: DRIVER_REGISTRY.math.shapeGlyph,
    whatIsIt: DRIVER_REGISTRY.math.plainEnglishSummary,
    whyItExists: 'To act predictably and explain every brake with plain numbers.',
    howItDecides: 'Checks gap, speed, and grip with physics math.',
    goodAt: 'Known hazards like stopped trucks and cows ahead.',
    failsAt: 'Surprise chaos that no rule writer thought of yet.',
    howMade: 'Rule-based controller with fixed physics equations (no AI training).',
    isNeural: DRIVER_REGISTRY.math.isNeural,
  },
  clone: {
    id: 'clone',
    name: DRIVER_REGISTRY.clone.pairedLabel,
    shortLabel: DRIVER_REGISTRY.clone.shortLabel,
    pairedLabel: DRIVER_REGISTRY.clone.pairedLabel,
    fullLabel: DRIVER_REGISTRY.clone.fullLabel,
    order: DRIVER_REGISTRY.clone.order,
    color: DRIVER_REGISTRY.clone.color,
    shape: DRIVER_REGISTRY.clone.shape,
    shapeGlyph: DRIVER_REGISTRY.clone.shapeGlyph,
    whatIsIt: DRIVER_REGISTRY.clone.plainEnglishSummary,
    whyItExists: 'To learn driving habits from human examples instead of hand-written rules.',
    howItDecides: 'Passes 9 road readings through learned weights; we can show which inputs changed its output most.',
    goodAt: 'Copying smooth, consistent habits you showed it often.',
    failsAt: 'New situations missing from your recorded drives (error piles up).',
    howMade: 'Trained from your recorded drives in Clone Lab (LOCKED until you train it).',
    isNeural: DRIVER_REGISTRY.clone.isNeural,
  },
  neat: {
    id: 'neat',
    name: DRIVER_REGISTRY.neat.pairedLabel,
    shortLabel: DRIVER_REGISTRY.neat.shortLabel,
    pairedLabel: DRIVER_REGISTRY.neat.pairedLabel,
    fullLabel: DRIVER_REGISTRY.neat.fullLabel,
    order: DRIVER_REGISTRY.neat.order,
    color: DRIVER_REGISTRY.neat.color,
    shape: DRIVER_REGISTRY.neat.shape,
    shapeGlyph: DRIVER_REGISTRY.neat.shapeGlyph,
    whatIsIt: DRIVER_REGISTRY.neat.plainEnglishSummary,
    whyItExists: 'To discover steering wiring without human driving examples or calculus backprop.',
    howItDecides: 'Sends 9 road readings through its evolved DAG weights; we can show which inputs changed its output most.',
    goodAt: 'Adapting across multiple lanes when rewarded for safe progress.',
    failsAt: 'Unseen edge cases outside its training seeds; hard to explain step-by-step.',
    howMade: `Built-in NEAT sample (seed ${SHIPPED_NEAT_ARTIFACT.seed}, ${SHIPPED_NEAT_ARTIFACT.generations} gens, ${SHIPPED_EVAL_200.drivers.neat.native?.completionRatePct ?? 0}% across ${SHIPPED_EVAL_200.seedCount} unseen roads).`,
    isNeural: DRIVER_REGISTRY.neat.isNeural,
  },
  rl: {
    id: 'rl',
    name: DRIVER_REGISTRY.rl.pairedLabel,
    shortLabel: DRIVER_REGISTRY.rl.shortLabel,
    pairedLabel: DRIVER_REGISTRY.rl.pairedLabel,
    fullLabel: DRIVER_REGISTRY.rl.fullLabel,
    order: DRIVER_REGISTRY.rl.order,
    color: DRIVER_REGISTRY.rl.color,
    shape: DRIVER_REGISTRY.rl.shape,
    shapeGlyph: DRIVER_REGISTRY.rl.shapeGlyph,
    whatIsIt: DRIVER_REGISTRY.rl.plainEnglishSummary,
    whyItExists: 'To learn long-term trade-offs between speed, smoothness, and staying safe.',
    howItDecides: 'Reads 9 road signals and picks steering/throttle; we can show which inputs changed its output most.',
    goodAt: 'Balancing competing goals when given a well-designed reward.',
    failsAt: 'Reward hacking (parking to avoid crashes) or failing when under-trained.',
    howMade: SHIPPED_PPO_ARTIFACT.shipped
      ? `Built-in PPO sample (seed ${SHIPPED_PPO_ARTIFACT.seed}, ${SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0}% across ${SHIPPED_EVAL_200.seedCount} unseen roads, no safety shield).`
      : `LOCKED — built-in PPO sample (seed ${SHIPPED_PPO_ARTIFACT.seed}) missed the unseen pass bar. Train your own in Evolution Lab.`,
    isNeural: DRIVER_REGISTRY.rl.isNeural,
  },
};

export function isDriverLocked(
  id: Exclude<PolicyId, 'manual'>,
  opts: { hasCloneModel: boolean; hasPpoModel: boolean }
): boolean {
  if (id === 'clone') return !opts.hasCloneModel;
  if (id === 'rl') return !opts.hasPpoModel && !SHIPPED_PPO_ARTIFACT.shipped;
  return false;
}
