import { DEEP_LESSON_1_1, DEEP_LESSON_1_2 } from './deepLessons12.ts';
import { DEEP_LESSONS_M1 } from './deepLessonsM1.ts';
import { DEEP_LESSONS_M2 } from './deepLessonsM2.ts';
import { DEEP_LESSONS_M3 } from './deepLessonsM3.ts';
import { DEEP_LESSONS_M4 } from './deepLessonsM4.ts';
import { DEEP_LESSONS_M5 } from './deepLessonsM5.ts';
import type { BenchFidelity, DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_BY_UNIT: Record<string, DeepLessonContent> = {
  '1.1': DEEP_LESSON_1_1,
  '1.2': DEEP_LESSON_1_2,
  ...DEEP_LESSONS_M1,
  ...DEEP_LESSONS_M2,
  ...DEEP_LESSONS_M3,
  ...DEEP_LESSONS_M4,
  ...DEEP_LESSONS_M5,
};

/**
 * Explicit honest fidelity classification for ALL 35 interactive benches.
 * Units 4.2, 4.3, 4.7, and 5.1 were upgraded in Sprint 4 to execute REAL algorithms live.
 */
export const BENCH_FIDELITY_BY_UNIT: Record<string, BenchFidelity> = {
  // Module 1: Dynamics & Control
  '1.1': 'real-algorithm',
  '1.2': 'simplified-model',
  '1.3': 'real-algorithm',
  '1.4': 'real-algorithm',
  '1.5': 'real-algorithm',
  '1.6': 'real-algorithm',
  '1.7': 'real-algorithm',
  // Module 2: Perception & Fusion
  '2.1': 'real-algorithm',
  '2.2': 'simplified-model',
  '2.3': 'real-algorithm',
  '2.4': 'real-algorithm',
  '2.5': 'real-algorithm',
  '2.6': 'simplified-model',
  '2.7': 'simplified-model',
  // Module 3: Algorithms & Classical Planning
  '3.1': 'real-algorithm',
  '3.2': 'real-algorithm',
  '3.3': 'simplified-model',
  '3.4': 'real-algorithm',
  '3.5': 'real-algorithm',
  '3.6': 'real-algorithm',
  '3.7': 'real-algorithm',
  // Module 4: Neural & Evolution (4.2, 4.3, 4.7 now REAL algorithms!)
  '4.1': 'real-algorithm',
  '4.2': 'real-algorithm',
  '4.3': 'real-algorithm',
  '4.4': 'simplified-model',
  '4.5': 'illustration',
  '4.6': 'simplified-model',
  '4.7': 'real-algorithm',
  // Module 5: Trust, Forensics & Frontier (5.1 now REAL live perturbation!)
  '5.1': 'real-algorithm',
  '5.2': 'simplified-model',
  '5.3': 'illustration',
  '5.4': 'real-algorithm',
  '5.5': 'illustration',
  '5.6': 'simplified-model',
  '5.7': 'illustration',
};
