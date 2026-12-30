import type { SimulationEvent } from '../core/events.ts';

export type SkillId =
  | 'motion-control'
  | 'vehicle-dynamics'
  | 'sensors-fusion'
  | 'localization'
  | 'path-planning'
  | 'neural-imitation'
  | 'neuroevolution'
  | 'reinforcement-learning'
  | 'safety-verification';

export interface SkillDefinition {
  id: SkillId;
  title: string;
  unitIds: string[];
  color: string;
  capabilityBadge: string;
  recallPrompt: string;
  reviewPath: string;
}

export const SKILL_DEFINITIONS: SkillDefinition[] = [
  {
    id: 'motion-control',
    title: 'Motion & Control',
    unitIds: ['1.1', '1.2', '1.6', '1.7'],
    color: '#38bdf8',
    capabilityBadge: 'Can tune PID cruise & Pure Pursuit steering smoothly',
    recallPrompt: 'Why does jerk (da/dt), not steady highway speed, spill a dashboard chai cup?',
    reviewPath: '/academy/module-1?unit=1.2',
  },
  {
    id: 'vehicle-dynamics',
    title: 'Vehicle Dynamics',
    unitIds: ['1.3', '1.4', '1.5'],
    color: '#38bdf8',
    capabilityBadge: 'Can explain stopping distance (v²) & friction-circle skids',
    recallPrompt: 'Doubling highway speed multiplies braking distance by roughly what factor?',
    reviewPath: '/academy/module-1?unit=1.3',
  },
  {
    id: 'sensors-fusion',
    title: 'Sensors & Fusion',
    unitIds: ['2.1', '2.2', '2.3', '2.4', '2.5'],
    color: '#34d399',
    capabilityBadge: 'Can fuse noisy Camera, LiDAR & Radar with Kalman2D',
    recallPrompt: 'When heavy rain widens sensor noise R, does Kalman Gain K rise or fall?',
    reviewPath: '/academy/module-2?unit=2.4',
  },
  {
    id: 'localization',
    title: 'Localization & Tracking',
    unitIds: ['2.6', '2.7'],
    color: '#34d399',
    capabilityBadge: 'Can track crossing traffic through occlusion & drift',
    recallPrompt: 'How does a tunnel pillar landmark collapse a drifting particle cloud?',
    reviewPath: '/academy/module-2?unit=2.6',
  },
  {
    id: 'path-planning',
    title: 'Path Planning',
    unitIds: ['3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7'],
    color: '#38bdf8',
    capabilityBadge: 'Can route with A*, IDM, MOBIL (LHT) & Frenet lanes',
    recallPrompt: 'In MOBIL, what happens to lane changes when politeness p = 0?',
    reviewPath: '/academy/module-3?unit=3.3',
  },
  {
    id: 'neural-imitation',
    title: 'Neural Networks & Imitation',
    unitIds: ['4.1', '4.2', '4.3', '4.4'],
    color: '#a78bfa',
    capabilityBadge: 'Can train a Float32 MLP & rescue drift with DAgger',
    recallPrompt: 'Why must Left↔Right mirroring happen AFTER the 80/20 Train/Val split?',
    reviewPath: '/academy/module-4?unit=4.3',
  },
  {
    id: 'neuroevolution',
    title: 'Neuroevolution',
    unitIds: ['4.5'],
    color: '#a78bfa',
    capabilityBadge: 'Can evolve cycle-free speciated NEAT DAG brains',
    recallPrompt: 'Why does NEAT run a DFS reachability check before adding a new wire?',
    reviewPath: '/academy/module-4?unit=4.5',
  },
  {
    id: 'reinforcement-learning',
    title: 'Reinforcement Learning',
    unitIds: ['4.6', '4.7'],
    color: '#2dd4bf',
    capabilityBadge: 'Can shape rewards & prevent Timid Parker exploits in PPO',
    recallPrompt: 'What exploit happens if an RL agent gets zero reward for forward progress?',
    reviewPath: '/academy/module-4?unit=4.6',
  },
  {
    id: 'safety-verification',
    title: 'Safety & Verification',
    unitIds: ['5.1', '5.2', '5.3', '5.4', '5.5', '5.6', '5.7'],
    color: '#d98a4a',
    capabilityBadge: 'Can audit XAI saliency, SOTIF risk, ODD & 100-road CDFs',
    recallPrompt: 'On a Min TTC CDF curve, is a lower or higher curve at 1.0 s safer?',
    reviewPath: '/academy/module-5?unit=5.5',
  },
];

export interface MasteryEvidenceInput {
  completedUnits: readonly string[];
  missionStars: Record<string, number>;
  hasCloneModel: boolean;
  hasNeatChampion: boolean;
  hasPpoModel: boolean;
  recordedSessionsCount: number;
  notebookCount: number;
}

export interface SkillMasteryStatus {
  skill: SkillDefinition;
  unitsDone: number;
  unitsTotal: number;
  evidenceBonus: number;
  pct: number;
  level: 'Mastered' | 'Practicing' | 'Exploring';
}

/**
 * Multi-evidence Skill Mastery computation.
 * Never marks a skill mastered from a single unit click — requires both
 * unit completion AND practical lab/mission evidence where applicable.
 */
export function computeSkillMastery(input: MasteryEvidenceInput): SkillMasteryStatus[] {
  const doneSet = new Set(input.completedUnits);
  const totalStars = Object.values(input.missionStars).reduce((a, b) => a + b, 0);

  return SKILL_DEFINITIONS.map((skill) => {
    const unitsDone = skill.unitIds.filter((id) => doneSet.has(id)).length;
    const unitsTotal = skill.unitIds.length;
    const unitRatio = unitsDone / Math.max(1, unitsTotal);

    // Extra practical evidence keeps mastery honest
    let bonus = 0;
    if (skill.id === 'motion-control' || skill.id === 'vehicle-dynamics') {
      bonus = totalStars >= 6 ? 1 : totalStars >= 2 ? 0.5 : 0;
    } else if (skill.id === 'neural-imitation') {
      bonus = (input.hasCloneModel ? 0.6 : 0) + (input.recordedSessionsCount > 0 ? 0.4 : 0);
    } else if (skill.id === 'neuroevolution') {
      bonus = input.hasNeatChampion ? 1 : 0;
    } else if (skill.id === 'reinforcement-learning') {
      bonus = input.hasPpoModel ? 1 : 0;
    } else if (skill.id === 'safety-verification') {
      bonus = input.notebookCount >= 2 ? 1 : input.notebookCount >= 1 ? 0.5 : 0;
    } else {
      bonus = totalStars >= 10 ? 1 : totalStars >= 3 ? 0.5 : 0;
    }

    const pct = Math.round(Math.min(100, unitRatio * 75 + bonus * 25));
    const level: SkillMasteryStatus['level'] =
      pct >= 85 && unitsDone === unitsTotal ? 'Mastered' : pct >= 35 ? 'Practicing' : 'Exploring';

    return { skill, unitsDone, unitsTotal, evidenceBonus: bonus, pct, level };
  });
}

/**
 * Calm, non-punishing "Quick 2-Minute Revision" queue (zero guilt streaks).
 */
export function buildRevisionQueue(statuses: SkillMasteryStatus[], limit = 3): SkillMasteryStatus[] {
  return [...statuses]
    .filter((s) => s.level !== 'Mastered')
    .sort((a, b) => a.pct - b.pct)
    .slice(0, limit);
}

/**
 * Grounded contextual coaching note for Professor Easimov based strictly on
 * real simulation events and weak skill history (never invents metrics).
 */
export function buildContextualCoachTip(
  lastEvent: SimulationEvent | null,
  weakestSkill: SkillMasteryStatus | null
): string {
  if (lastEvent) {
    if (lastEvent.kind === 'collision') {
      return `Last run hit a hazard at ${lastEvent.timeSec.toFixed(1)}s. Run a same-seed counterfactual (Speed −20 km/h or Kalman vs. Noisy) to test one change at a time.`;
    }
    if (lastEvent.kind === 'off-road') {
      return `Vehicle left the lane at ${lastEvent.timeSec.toFixed(1)}s. Check wet grip μ and lookahead steering in Unit 1.5 / 1.7.`;
    }
    if (lastEvent.kind === 'mission-passed') {
      return `Clean run finished at ${lastEvent.timeSec.toFixed(1)}s! Try harder weather or inspect a worst seed in the 100-Road Exam.`;
    }
  }
  if (weakestSkill) {
    return `Good 2-minute revisit: ${weakestSkill.skill.title} (${weakestSkill.unitsDone}/${weakestSkill.unitsTotal} units). Try: “${weakestSkill.skill.recallPrompt}”`;
  }
  return 'All 9 core skills have strong evidence. Build a custom stress scenario in Scenario Forge and log your findings.';
}
