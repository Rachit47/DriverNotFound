import { MODULE_1, MODULE_2, type ModuleSpec, type UnitSpec } from './module12.ts';
import { MODULE_3, MODULE_4, MODULE_5 } from './module345.ts';

export type { ModuleSpec, UnitSpec };

export const ALL_MODULES: ModuleSpec[] = [MODULE_1, MODULE_2, MODULE_3, MODULE_4, MODULE_5];

export function getModuleBySlug(slug: string): ModuleSpec {
  return ALL_MODULES.find((m) => m.slug === slug) ?? MODULE_1;
}

export function getUnitById(id: string): UnitSpec | undefined {
  for (const m of ALL_MODULES) {
    const found = m.units.find((u) => u.id === id);
    if (found) return found;
  }
  return undefined;
}
