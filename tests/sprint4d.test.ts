import { describe, expect, it } from 'vitest';
import { ALL_MODULES } from '../src/academy/curriculum.ts';
import { BENCH_LEGENDS, getBenchLegend } from '../src/academy/benchLegends.ts';

const BANNED_UI_JARGON =
  /\b(frontend|backend|client-side|server-side|database|indexeddb|localstorage|web worker)\b/i;

const NON_CAR_UNITS = [
  '2.2', '2.3', '2.4', '2.5', '2.6', '2.7',
  '3.1', '3.5',
  '4.1', '4.2', '4.3', '4.4', '4.5', '4.6',
  '5.1', '5.2', '5.3', '5.4', '5.5', '5.6', '5.7',
];

describe('Sprint 4D — Dynamic Legends & Plain-English Hygiene', () => {
  it('1. All 35 Academy units have unique, non-generic ? Symbols legends', () => {
    const allUnits = ALL_MODULES.flatMap((m) => m.units);
    expect(allUnits.length).toBe(35);

    const seenSignatures = new Set<string>();
    for (const unit of allUnits) {
      const items = BENCH_LEGENDS[unit.id];
      expect(items, `Missing legend for unit ${unit.id}`).toBeDefined();
      expect(items.length, `Legend for ${unit.id} should have >= 2 items`).toBeGreaterThanOrEqual(2);
      const sig = items.map((i) => i.label).join('|');
      expect(seenSignatures.has(sig), `Duplicate legend signature on unit ${unit.id}: ${sig}`).toBe(false);
      seenSignatures.add(sig);

      expect(getBenchLegend(unit.id)).toEqual(items);
    }
  });

  it('2. Non-car benches never display FRONT CAR / Amber Car legend copy', () => {
    for (const unitId of NON_CAR_UNITS) {
      const text = JSON.stringify(getBenchLegend(unitId));
      expect(text, `Non-car bench ${unitId} leaked FRONT CAR`).not.toMatch(/front car|amber car/i);
    }
  });

  it('3. BENCH_LEGENDS contains zero banned developer jargon', () => {
    const allText = JSON.stringify(BENCH_LEGENDS);
    expect(allText).not.toMatch(BANNED_UI_JARGON);
    expect(allText).not.toMatch(/\bSPA\b|\bAPI\b/);
  });

  it('4. Fallback legend returns safe plain-English items for unknown unit IDs', () => {
    const fallback = getBenchLegend('unknown-9.9');
    expect(fallback.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(fallback)).not.toMatch(BANNED_UI_JARGON);
  });
});
