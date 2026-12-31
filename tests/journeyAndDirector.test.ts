import { describe, expect, it } from 'vitest';
import { ALL_MODULES } from '../src/academy/curriculum.ts';
import { getDirectorMessage } from '../src/core/directorRules.ts';
import {
  computeJourneyChapters,
  getCurrentJourneyStep,
  getNextStepAfter,
} from '../src/core/journeySpine.ts';

const ALL_UNIT_IDS = ALL_MODULES.flatMap((m) => m.units.map((u) => u.id));

describe('Craft Pass 1 — One-Spine Journey & Professor Easimov Director', () => {
  it('1. journeySpine progresses deterministically from 0% → mid-course → 100%', () => {
    const empty = {
      completedUnits: [] as string[],
      missionStars: {},
      hasCloneModel: false,
      hasNeatChampion: false,
      hasPpoModel: false,
    };
    const start = getCurrentJourneyStep(empty);
    expect(start.chapterNumber).toBe(1);
    expect(start.percentComplete).toBe(0);
    expect(start.route).toBe('/academy/module-1?unit=1.1');

    const after11 = getNextStepAfter('/academy/module-1?unit=1.1', empty);
    expect(after11.route).toBe('/academy/module-1?unit=1.2');

    // Mid-course: finish Module 1 + missions 1 & 2 → lands on Chapter 2 Unit 2.1
    const m1Units = ALL_MODULES[0].units.map((u) => u.id);
    const mid = getCurrentJourneyStep({
      ...empty,
      completedUnits: m1Units,
      missionStars: { m1: 2, m2: 1 },
    });
    expect(mid.chapterNumber).toBe(2);
    expect(mid.route).toBe('/academy/module-2?unit=2.1');
    expect(mid.percentComplete).toBeGreaterThan(15);

    const chapters = computeJourneyChapters({
      ...empty,
      completedUnits: m1Units,
      missionStars: { m1: 2, m2: 1 },
    });
    expect(chapters[0].isComplete).toBe(true);
    expect(chapters[1].isCurrent).toBe(true);

    // 100% completion
    const done = getCurrentJourneyStep({
      completedUnits: ALL_UNIT_IDS,
      missionStars: { m1: 3, m2: 3, m3: 3, m4: 2 },
      hasCloneModel: true,
      hasNeatChampion: true,
      hasPpoModel: true,
      hasStackTested: true,
      hasExamDone: true,
    });
    expect(done.percentComplete).toBe(100);
  });

  it('2. directorRules fires exact contextual messages with zero banned CS jargon', () => {
    const step = getCurrentJourneyStep({
      completedUnits: [],
      missionStars: {},
      hasCloneModel: false,
      hasNeatChampion: false,
      hasPpoModel: false,
    });

    const cases = [
      getDirectorMessage({ route: '/play', currentStep: step, crashed: true, shieldOff: true }),
      getDirectorMessage({ route: '/play', currentStep: step, crashed: true, perceptionMode: 'raw-noisy', weather: 'monsoon' }),
      getDirectorMessage({ route: '/play', currentStep: step, crashed: true, weather: 'wet' }),
      getDirectorMessage({ route: '/play', currentStep: step, isFirstPlayVisit: true }),
      getDirectorMessage({ route: '/clone', currentStep: step, recordedSamplesCount: 42 }),
      getDirectorMessage({ route: '/evolve', currentStep: step, ppoTimidParker: true }),
      getDirectorMessage({ route: '/stack', currentStep: step, stackComparisonDone: true }),
      getDirectorMessage({ route: '/exam', currentStep: step, examSurvivalPct: 84 }),
      getDirectorMessage({ route: '/academy/module-1?unit=1.1', currentStep: step, justCompletedUnitName: 'Unit 1.1: Frames' }),
      getDirectorMessage({ route: '/home', currentStep: step }),
    ];

    expect(cases[0].id).toBe('shield-off-crash');
    expect(cases[1].id).toBe('noisy-weather-crash');
    expect(cases[2].id).toBe('wet-crash');
    expect(cases[3].id).toBe('first-play');
    expect(cases[4].id).toBe('manual-drive-recorded');
    expect(cases[4].text).toContain('42');
    expect(cases[5].id).toBe('ppo-timid-parker');
    expect(cases[6].id).toBe('stack-compared');
    expect(cases[7].id).toBe('exam-complete');
    expect(cases[7].text).toContain('84%');
    expect(cases[8].id).toBe('unit-completed');
    expect(cases[9].id).toBe('home-idle');

    const banned = /\b(frontend|backend|client-side|server-side|database|SPA|API|IndexedDB|localStorage|Web Worker)\b/i;
    for (const msg of cases) {
      expect(banned.test(msg.text), `Jargon found in ${msg.id}: ${msg.text}`).toBe(false);
      expect(banned.test(msg.actionLabel)).toBe(false);
    }
  });
});
