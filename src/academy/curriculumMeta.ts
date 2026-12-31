import { MODULE_1, MODULE_2, type ModuleSpec, type UnitSpec } from './module12.ts';
import { MODULE_3, MODULE_4, MODULE_5 } from './module345.ts';

export type { ModuleSpec, UnitSpec };

/**
 * Lightweight curriculum index WITHOUT deepLesson prose/quizzes.
 * Keeps TopBar, Home, and Landing free of the ~242 KB deepLessons bundle.
 */
export const LIGHT_MODULES: ModuleSpec[] = [MODULE_1, MODULE_2, MODULE_3, MODULE_4, MODULE_5];
