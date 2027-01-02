import { describe, expect, it } from 'vitest';
import { CHAPTER1_FLOWS, CHAPTER1_UNIT_IDS, countWords } from '../src/academy/chapter1Flows.ts';
import { MODULE_1 } from '../src/academy/module12.ts';
import { DEEP_LESSONS_BY_UNIT } from '../src/academy/deepLessonLookup.ts';
import { LESSON_1_1_FLOW } from '../src/academy/lesson11Flow.ts';

const BANNED_JARGON = /\b(frontend|backend|database|indexeddb|localstorage|api|web worker)\b/i;

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectStrings(v, out);
    }
  }
  return out;
}

describe('Phase 2B — Chapter 1 (Units 1.1–1.7) Guided 6-Step Flows', () => {
  it('1. Defines ALL 7 Chapter 1 units (1.1 through 1.7) and keeps lesson11Flow re-export identical', () => {
    expect(CHAPTER1_UNIT_IDS).toEqual(['1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7']);
    for (const id of CHAPTER1_UNIT_IDS) {
      expect(CHAPTER1_FLOWS[id], `Missing flow for unit ${id}`).toBeDefined();
      expect(CHAPTER1_FLOWS[id].unitId).toBe(id);
    }
    expect(LESSON_1_1_FLOW.unitId).toBe('1.1');
    expect(LESSON_1_1_FLOW.steps).toEqual(CHAPTER1_FLOWS['1.1'].steps);
  });

  it('2. Every unit 1.1–1.7 follows exact 6-step loop and stays <= 60 words before first action', () => {
    for (const id of CHAPTER1_UNIT_IDS) {
      const flow = CHAPTER1_FLOWS[id];
      expect(flow.steps.map((s) => s.title), `Step titles for ${id}`).toEqual([
        'Situation',
        'Guess',
        'Try',
        'See why',
        'Name it',
        'Check',
      ]);
      expect(flow.steps.map((s) => s.id), `Step IDs for ${id}`).toEqual([
        'situation',
        'guess',
        'try',
        'see-why',
        'name-it',
        'check',
      ]);
      const preActionWords = countWords(flow.steps[0].body);
      expect(preActionWords, `Unit ${id} Situation word count`).toBeGreaterThan(0);
      expect(preActionWords, `Unit ${id} Situation must be <= 60 words`).toBeLessThanOrEqual(60);

      expect(flow.guessOptions.length, `Unit ${id} guess options`).toBeGreaterThanOrEqual(2);
      expect(flow.guessOptions.length, `Unit ${id} guess options max`).toBeLessThanOrEqual(3);
      expect(flow.guessOptions.some((o) => o.correct), `Unit ${id} has correct guess`).toBe(true);

      expect(flow.quizOptions.length, `Unit ${id} quiz options`).toBeGreaterThanOrEqual(3);
      expect(flow.quizOptions.some((o) => o.correct), `Unit ${id} has correct quiz`).toBe(true);
      for (const opt of flow.quizOptions) {
        expect(opt.feedback.trim().length, `Unit ${id} quiz feedback for ${opt.id}`).toBeGreaterThan(10);
      }
    }
  });

  it('3. Zero banned developer jargon in any Chapter 1 guided flow', () => {
    for (const id of CHAPTER1_UNIT_IDS) {
      const flow = CHAPTER1_FLOWS[id];
      const allText = collectStrings(flow).join('\n');
      const match = allText.match(BANNED_JARGON);
      expect(match, `Banned jargon "${match?.[0]}" found in unit ${id}`).toBeNull();
    }
  });

  it('4. Every Try control ID matches a real control ID on that unit in module12.ts', () => {
    for (const id of CHAPTER1_UNIT_IDS) {
      const flow = CHAPTER1_FLOWS[id];
      const unitSpec = MODULE_1.units.find((u) => u.id === id);
      expect(unitSpec, `MODULE_1 missing unit ${id}`).toBeDefined();
      const realIds = new Set(unitSpec!.controls.map((c) => c.id));

      expect(flow.tryControls.length, `Unit ${id} has at least 1 Try control`).toBeGreaterThanOrEqual(1);
      for (const ctrl of flow.tryControls) {
        expect(realIds.has(ctrl.id), `Unit ${id} Try control "${ctrl.id}" missing from module12.ts`).toBe(true);
        const real = unitSpec!.controls.find((c) => c.id === ctrl.id)!;
        expect(ctrl.min, `Unit ${id}.${ctrl.id} min`).toBeGreaterThanOrEqual(real.min);
        expect(ctrl.max, `Unit ${id}.${ctrl.id} max`).toBeLessThanOrEqual(real.max);
      }
    }
  });

  it('5. Every Name it step links to a real deep lesson and KaTeX formula, and 1.1–1.6 chain forward', () => {
    for (const id of CHAPTER1_UNIT_IDS) {
      const flow = CHAPTER1_FLOWS[id];
      expect(flow.nameIt.formulaLatex.trim().length, `Unit ${id} formulaLatex`).toBeGreaterThan(0);
      expect(flow.nameIt.terms.length, `Unit ${id} formal terms`).toBeGreaterThanOrEqual(2);
      expect(DEEP_LESSONS_BY_UNIT[id], `Deep lesson missing for unit ${id}`).toBeDefined();
      expect(DEEP_LESSONS_BY_UNIT[id].workedExamples.length, `Worked examples for ${id}`).toBeGreaterThanOrEqual(1);

      const idx = CHAPTER1_UNIT_IDS.indexOf(id);
      if (idx < CHAPTER1_UNIT_IDS.length - 1) {
        expect(flow.nextUnitId).toBe(CHAPTER1_UNIT_IDS[idx + 1]);
      } else {
        expect(flow.nextUnitId).toBeNull();
      }
    }
  });
});
