import { GuidedLessonCard, type GuidedLessonCardProps } from './GuidedLessonCard.tsx';

type Lesson11CardProps = Omit<GuidedLessonCardProps, 'unitId' | 'flow'>;

/**
 * Backward-compatible wrapper around GuidedLessonCard pinned to Unit 1.1.
 */
export function Lesson11Card(props: Lesson11CardProps) {
  return <GuidedLessonCard unitId="1.1" {...props} />;
}
