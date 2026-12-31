import shippedNeatJson from './shippedNeatChampion.json';
import shippedPpoJson from './shippedPpoCheckpoint.json';
import type { NeatGenome } from './neatEngine.ts';
import type { SerializedPpoCheckpoint } from './ppoTrainer.ts';
import type { PolicyId } from '../core/types.ts';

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

export interface DriverDisplaySpec {
  id: Exclude<PolicyId, 'manual'>;
  name: string;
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
    name: 'Rule Driver',
    order: 1,
    color: '#38bdf8',
    shape: 'square',
    shapeGlyph: '■',
    whatIsIt: 'A driver built from clear if-then rules.',
    whyItExists: 'To act predictably and explain every brake with plain numbers.',
    howItDecides: 'Checks gap, speed, and grip with physics math.',
    goodAt: 'Known hazards like stopped trucks and cows ahead.',
    failsAt: 'Surprise chaos that no rule writer thought of yet.',
    howMade: 'Hand-written in classicalController.ts (no AI training).',
    isNeural: false,
  },
  clone: {
    id: 'clone',
    name: 'Copy Driver',
    order: 2,
    color: '#f4f7fb',
    shape: 'diamond',
    shapeGlyph: '◆',
    whatIsIt: 'A small neural network trained to copy your own driving.',
    whyItExists: 'To learn driving habits from human examples instead of hand-written rules.',
    howItDecides: 'Passes 9 road readings through learned weights; we can show which inputs changed its output most.',
    goodAt: 'Copying smooth, consistent habits you showed it often.',
    failsAt: 'New situations missing from your recorded drives (error piles up).',
    howMade: 'Trained from your recorded drives in Clone Lab (LOCKED until you train it).',
    isNeural: true,
  },
  neat: {
    id: 'neat',
    name: 'Evolved Driver',
    order: 3,
    color: '#a78bfa',
    shape: 'triangle',
    shapeGlyph: '▲',
    whatIsIt: 'A neural wiring diagram evolved across generations by trial and error.',
    whyItExists: 'To discover steering wiring without human driving examples or calculus backprop.',
    howItDecides: 'Sends 9 road readings through its evolved DAG weights; we can show which inputs changed its output most.',
    goodAt: 'Adapting across multiple lanes when rewarded for safe progress.',
    failsAt: 'Unseen edge cases outside its training seeds; hard to explain step-by-step.',
    howMade: `Offline NEAT evolution (seed ${SHIPPED_NEAT_ARTIFACT.seed}, ${SHIPPED_NEAT_ARTIFACT.generations} gens, ${SHIPPED_NEAT_ARTIFACT.evalSummary.completionRatePct}% unseen completion).`,
    isNeural: true,
  },
  rl: {
    id: 'rl',
    name: 'Reward Driver',
    order: 4,
    color: '#2dd4bf',
    shape: 'circle',
    shapeGlyph: '●',
    whatIsIt: 'A neural policy trained by reinforcement learning (PPO) using rewards and crash penalties.',
    whyItExists: 'To learn long-term trade-offs between speed, smoothness, and staying safe.',
    howItDecides: 'Reads 9 road signals and picks steering/throttle; we can show which inputs changed its output most.',
    goodAt: 'Balancing competing goals when given a well-designed reward.',
    failsAt: 'Reward hacking (parking to avoid crashes) or failing when under-trained.',
    howMade: SHIPPED_PPO_ARTIFACT.shipped
      ? `Offline PPO (seed ${SHIPPED_PPO_ARTIFACT.seed}, ${SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct}% unseen completion).`
      : `LOCKED — offline PPO (seed ${SHIPPED_PPO_ARTIFACT.seed}) hit ${SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct}% unseen completion without a safety shield. Train your own in Evolution Lab.`,
    isNeural: true,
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
