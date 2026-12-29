import { MODULE_1, MODULE_2, type ModuleSpec, type UnitSpec } from './module12.ts';
import { MODULE_3, MODULE_4, MODULE_5 } from './module345.ts';
import { BENCH_FIDELITY_BY_UNIT, DEEP_LESSONS_BY_UNIT } from './deepLessonLookup.ts';

export type { ModuleSpec, UnitSpec };

function enrichModule(mod: ModuleSpec): ModuleSpec {
  return {
    ...mod,
    units: mod.units.map((u) => ({
      ...u,
      benchFidelity: u.benchFidelity ?? BENCH_FIDELITY_BY_UNIT[u.id] ?? 'simplified-model',
      deepLesson: u.deepLesson ?? DEEP_LESSONS_BY_UNIT[u.id],
    })),
  };
}

export const ALL_MODULES: ModuleSpec[] = [MODULE_1, MODULE_2, MODULE_3, MODULE_4, MODULE_5].map(enrichModule);

export function getModuleBySlug(slug: string): ModuleSpec {
  return ALL_MODULES.find((m) => m.slug === slug) ?? ALL_MODULES[0];
}

export function getUnitById(id: string): UnitSpec | undefined {
  for (const m of ALL_MODULES) {
    const found = m.units.find((u) => u.id === id);
    if (found) return found;
  }
  return undefined;
}
