import type { PolicyId } from './types.ts';

export type AutonomousDriverId = Exclude<PolicyId, 'manual'>;

export interface DriverRegistryEntry {
  id: AutonomousDriverId;
  shortLabel: string;
  pairedLabel: string;
  fullLabel: string;
  plainEnglishSummary: string;
  needsTraining: string;
  strength: string;
  weakness: string;
  order: number;
  color: string;
  shape: 'square' | 'diamond' | 'triangle' | 'circle';
  shapeGlyph: '■' | '◆' | '▲' | '●';
  isNeural: boolean;
}

/**
 * Single canonical source of truth for Option A driver personas.
 * Internal policy IDs ('math' | 'clone' | 'neat' | 'rl') remain unchanged
 * so saved models and .dnf backups stay 100% compatible.
 * Manual Control is strictly separate and never listed here.
 */
export const DRIVER_REGISTRY: Record<AutonomousDriverId, DriverRegistryEntry> = {
  math: {
    id: 'math',
    shortLabel: 'Atlas',
    pairedLabel: 'Atlas · Rule-Based',
    fullLabel: 'Atlas — Rule-Based Driver',
    plainEnglishSummary: 'Uses fixed physics equations, rules, and safety checks — no AI training.',
    needsTraining: 'No',
    strength: 'Predictable on known hazards and explains every rule clearly.',
    weakness: 'Can struggle on unusual chaos no rule writer planned for.',
    order: 1,
    color: '#38bdf8',
    shape: 'square',
    shapeGlyph: '■',
    isNeural: false,
  },
  clone: {
    id: 'clone',
    shortLabel: 'Echo',
    pairedLabel: 'Echo · Behaviour Cloning',
    fullLabel: 'Echo — Behaviour Cloning Driver',
    plainEnglishSummary: 'Learns by copying human driving examples and rescue corrections (DAgger).',
    needsTraining: 'Yes (Clone Lab)',
    strength: 'Picks up smooth, familiar habits directly from examples.',
    weakness: 'Small drifts compound on unfamiliar roads without rescue cards.',
    order: 2,
    color: '#f4f7fb',
    shape: 'diamond',
    shapeGlyph: '◆',
    isNeural: true,
  },
  neat: {
    id: 'neat',
    shortLabel: 'Darwin',
    pairedLabel: 'Darwin · NEAT',
    fullLabel: 'Darwin — NEAT-Evolved Driver',
    plainEnglishSummary: 'Grows and improves its own neural wiring across generations of trial and error.',
    needsTraining: 'Built-in sample or Evolution Lab',
    strength: 'Discovers compact lane-weaving wiring without human examples.',
    weakness: 'Hard to explain step-by-step; sensitive to unseen road mixes.',
    order: 3,
    color: '#a78bfa',
    shape: 'triangle',
    shapeGlyph: '▲',
    isNeural: true,
  },
  rl: {
    id: 'rl',
    shortLabel: 'Nova',
    pairedLabel: 'Nova · PPO',
    fullLabel: 'Nova — PPO Reinforcement Learning Driver',
    plainEnglishSummary: 'Learns through repeated driving trials using rewards and penalties.',
    needsTraining: 'Built-in sample or Evolution Lab',
    strength: 'Balances long-term trade-offs like pace, comfort, and safety.',
    weakness: 'Can exploit poorly tuned rewards or stall if under-trained.',
    order: 4,
    color: '#2dd4bf',
    shape: 'circle',
    shapeGlyph: '●',
    isNeural: true,
  },
};

export const AUTONOMOUS_DRIVER_IDS: readonly AutonomousDriverId[] = ['math', 'clone', 'neat', 'rl'];

export function getDriverLabel(
  id: PolicyId,
  variant: 'short' | 'paired' | 'full' = 'paired'
): string {
  if (id === 'manual') {
    return variant === 'short' ? 'Manual' : variant === 'paired' ? 'Manual Control' : 'Manual Control (You)';
  }
  const entry = DRIVER_REGISTRY[id];
  if (variant === 'short') return entry.shortLabel;
  if (variant === 'full') return entry.fullLabel;
  return entry.pairedLabel;
}

/** Honest count of autonomous drivers currently ready to drive without training Echo first. */
export function getReadyDriversLabel(hasCloneModel: boolean): string {
  return hasCloneModel ? '4 ready' : '3 ready — train Echo to add the 4th';
}
