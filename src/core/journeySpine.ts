import { LIGHT_MODULES } from '../academy/curriculumMeta.ts';

export type JourneyStepType = 'lesson' | 'drive' | 'stack' | 'clone' | 'evolve' | 'exam';

export interface JourneyProgressInput {
  completedUnits: readonly string[];
  missionStars: Record<string, number>;
  hasCloneModel: boolean;
  hasNeatChampion: boolean;
  hasPpoModel: boolean;
  hasStackTested?: boolean;
  hasExamDone?: boolean;
}

export interface JourneyStep {
  id: string;
  chapterNumber: number;
  chapterTitle: string;
  stepTitle: string;
  stepType: JourneyStepType;
  route: string;
  whyItMatters: string;
  ctaLabel: string;
  percentComplete: number;
  nextStepPreview: string;
}

export interface JourneyChapterSummary {
  number: number;
  title: string;
  subtitle: string;
  route: string;
  totalItems: number;
  completedItems: number;
  isCurrent: boolean;
  isComplete: boolean;
  accent: string;
}

interface SpineItem {
  id: string;
  chapterNumber: number;
  chapterTitle: string;
  stepTitle: string;
  stepType: JourneyStepType;
  route: string;
  whyItMatters: string;
  ctaLabel: string;
  isDone: (p: JourneyProgressInput) => boolean;
}

function buildSpineItems(): SpineItem[] {
  const items: SpineItem[] = [];

  const pushModuleUnits = (
    moduleNum: number,
    chapterNumber: number,
    chapterTitle: string,
    slug: string
  ) => {
    const mod = LIGHT_MODULES.find((m) => m.num === moduleNum);
    if (!mod) return;
    for (const u of mod.units) {
      items.push({
        id: `unit-${u.id}`,
        chapterNumber,
        chapterTitle,
        stepTitle: `Unit ${u.id}: ${u.shortTitle}`,
        stepType: 'lesson',
        route: `/academy/${slug}?unit=${u.id}`,
        whyItMatters: `Hands-on bench in ${u.city} (~${u.durationMin} min).`,
        ctaLabel: `Open Unit ${u.id}`,
        isDone: (p) => p.completedUnits.includes(u.id),
      });
    }
  };

  // Chapter 1: Motion & Control
  pushModuleUnits(1, 1, 'Motion & Control', 'module-1');
  items.push({
    id: 'ch1-drive',
    chapterNumber: 1,
    chapterTitle: 'Motion & Control',
    stepTitle: 'First Drive: Missions 01–02',
    stepType: 'drive',
    route: '/play?preset=hyderabad-orr',
    whyItMatters: 'Test speed, steering, and smooth braking on a live road.',
    ctaLabel: 'Start First Drive',
    isDone: (p) => (p.missionStars.m1 ?? 0) >= 1 && (p.missionStars.m2 ?? 0) >= 1,
  });

  // Chapter 2: Eyes in the Storm
  pushModuleUnits(2, 2, 'Eyes in the Storm', 'module-2');
  items.push({
    id: 'ch2-monsoon',
    chapterNumber: 2,
    chapterTitle: 'Eyes in the Storm',
    stepTitle: 'Monsoon & Fog Test',
    stepType: 'drive',
    route: '/play?preset=mumbai-sea-link&weather=monsoon',
    whyItMatters: 'See how rain and fog affect sensors and stopping grip.',
    ctaLabel: 'Run Monsoon Test',
    isDone: (p) => (p.missionStars.m3 ?? 0) >= 1 || (p.missionStars.m4 ?? 0) >= 1,
  });

  // Chapter 3: Smart Planning
  pushModuleUnits(3, 3, 'Smart Planning', 'module-3');
  items.push({
    id: 'ch3-stack',
    chapterNumber: 3,
    chapterTitle: 'Smart Planning',
    stepTitle: 'Car Brain Builder: Eyes & Planner',
    stepType: 'stack',
    route: '/stack',
    whyItMatters: 'Swap sensors, planners, and steering blocks on the exact same road.',
    ctaLabel: 'Open Car Brain Builder',
    isDone: (p) => Boolean(p.hasStackTested),
  });

  // Chapter 4: Teaching & Evolving AI
  pushModuleUnits(4, 4, 'Teaching & Evolving AI', 'module-4');
  items.push({
    id: 'ch4-clone',
    chapterNumber: 4,
    chapterTitle: 'Teaching & Evolving AI',
    stepTitle: 'Clone Lab: Train Echo · Behaviour Cloning',
    stepType: 'clone',
    route: '/clone',
    whyItMatters: 'Train a small neural network by showing driving flashcards.',
    ctaLabel: 'Train Echo',
    isDone: (p) => p.hasCloneModel,
  });
  items.push({
    id: 'ch4-evolve',
    chapterNumber: 4,
    chapterTitle: 'Teaching & Evolving AI',
    stepTitle: 'Evolution Lab: NEAT & PPO',
    stepType: 'evolve',
    route: '/evolve',
    whyItMatters: 'Grow and train a driving brain through trial and error.',
    ctaLabel: 'Open Evolution Lab',
    isDone: (p) => p.hasNeatChampion || p.hasPpoModel,
  });

  // Chapter 5: Safety & Indian Roads
  pushModuleUnits(5, 5, 'Safety & Indian Roads', 'module-5');
  items.push({
    id: 'ch5-exam',
    chapterNumber: 5,
    chapterTitle: 'Safety & Indian Roads',
    stepTitle: '100-Road Final Exam',
    stepType: 'exam',
    route: '/exam',
    whyItMatters: 'Compare all four driving brains fairly on unseen highways.',
    ctaLabel: 'Take 100-Road Exam',
    isDone: (p) => Boolean(p.hasExamDone),
  });

  return items;
}

const SPINE_ITEMS: readonly SpineItem[] = buildSpineItems();

export function getCurrentJourneyStep(state: JourneyProgressInput): JourneyStep {
  const doneCount = SPINE_ITEMS.filter((it) => it.isDone(state)).length;
  const pct = Math.round((doneCount / Math.max(1, SPINE_ITEMS.length)) * 100);
  const firstPendingIdx = SPINE_ITEMS.findIndex((it) => !it.isDone(state));

  if (firstPendingIdx === -1) {
    const last = SPINE_ITEMS[SPINE_ITEMS.length - 1];
    return {
      id: last.id,
      chapterNumber: 5,
      chapterTitle: 'Safety & Indian Roads',
      stepTitle: 'All 5 Chapters Complete — Free Lab Mastery',
      stepType: 'exam',
      route: '/exam',
      whyItMatters: 'Replay your hardest roads or test custom builds in Car Brain Builder.',
      ctaLabel: 'Open Final Exam',
      percentComplete: 100,
      nextStepPreview: 'Try comparing custom builds in Car Brain Builder.',
    };
  }

  const cur = SPINE_ITEMS[firstPendingIdx];
  const next = SPINE_ITEMS[firstPendingIdx + 1];
  return {
    id: cur.id,
    chapterNumber: cur.chapterNumber,
    chapterTitle: cur.chapterTitle,
    stepTitle: cur.stepTitle,
    stepType: cur.stepType,
    route: cur.route,
    whyItMatters: cur.whyItMatters,
    ctaLabel: cur.ctaLabel,
    percentComplete: pct,
    nextStepPreview: next ? next.stepTitle : 'Journey complete!',
  };
}

export function getNextStepAfter(currentRoute: string, state: JourneyProgressInput): JourneyStep {
  const clean = currentRoute.trim();
  const idx = SPINE_ITEMS.findIndex(
    (it) => it.route === clean || (clean.length > 1 && it.route.startsWith(clean))
  );
  if (idx >= 0 && idx + 1 < SPINE_ITEMS.length) {
    const next = SPINE_ITEMS[idx + 1];
    const afterNext = SPINE_ITEMS[idx + 2];
    const doneCount = SPINE_ITEMS.filter((it) => it.isDone(state)).length;
    return {
      id: next.id,
      chapterNumber: next.chapterNumber,
      chapterTitle: next.chapterTitle,
      stepTitle: next.stepTitle,
      stepType: next.stepType,
      route: next.route,
      whyItMatters: next.whyItMatters,
      ctaLabel: next.ctaLabel,
      percentComplete: Math.round((doneCount / Math.max(1, SPINE_ITEMS.length)) * 100),
      nextStepPreview: afterNext ? afterNext.stepTitle : 'Journey complete!',
    };
  }
  return getCurrentJourneyStep(state);
}

const CHAPTER_META = [
  { number: 1, title: 'Motion & Control', subtitle: 'Academy M1 → First Drive', accent: '#38bdf8' },
  { number: 2, title: 'Eyes in the Storm', subtitle: 'Academy M2 → Monsoon & Fog', accent: '#34d399' },
  { number: 3, title: 'Smart Planning', subtitle: 'Academy M3 → Car Brain Builder', accent: '#38bdf8' },
  { number: 4, title: 'Teaching & Evolving AI', subtitle: 'Academy M4 → Clone & Evolution', accent: '#a78bfa' },
  { number: 5, title: 'Safety & Indian Roads', subtitle: 'Academy M5 → 100-Road Exam', accent: '#d98a4a' },
];

/** Single canonical lesson count helper shared by Journey Spine, Academy, and Learner Home. */
export function getChapterLessonProgress(
  chapterNumber: number,
  completedUnits: readonly string[]
): { completed: number; total: number; label: string } {
  const mod = LIGHT_MODULES.find((m) => m.num === chapterNumber);
  if (!mod) return { completed: 0, total: 0, label: '0 of 0' };
  const completed = mod.units.filter((u) => completedUnits.includes(u.id)).length;
  const total = mod.units.length;
  return { completed, total, label: `${completed} of ${total}` };
}

export function computeJourneyChapters(state: JourneyProgressInput): JourneyChapterSummary[] {
  const current = getCurrentJourneyStep(state);
  return CHAPTER_META.map((ch) => {
    const chItems = SPINE_ITEMS.filter((it) => it.chapterNumber === ch.number);
    const lessonProg = getChapterLessonProgress(ch.number, state.completedUnits);
    const firstPending = chItems.find((it) => !it.isDone(state));
    return {
      number: ch.number,
      title: ch.title,
      subtitle: ch.subtitle,
      route: firstPending ? firstPending.route : chItems[0]?.route ?? '/home',
      totalItems: lessonProg.total,
      completedItems: lessonProg.completed,
      isCurrent: current.chapterNumber === ch.number,
      isComplete: lessonProg.total > 0 && lessonProg.completed === lessonProg.total,
      accent: ch.accent,
    };
  });
}
