/**
 * Backward-compatible re-export for Phase 2A imports & unit tests.
 * The canonical 6-step flows for ALL Chapter 1 units (1.1–1.7) live in ./chapter1Flows.ts.
 */
export {
  LESSON_1_1_FLOW,
  countWords,
  type LessonFlowStepMeta as Lesson11StepMeta,
  type LessonFlowOption as Lesson11GuessOption,
  type LessonFlowOption as Lesson11QuizOption,
} from './chapter1Flows.ts';
