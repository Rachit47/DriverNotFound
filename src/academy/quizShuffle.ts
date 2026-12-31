import { Mulberry32, hashStringToSeed } from '../core/prng.ts';

/**
 * Deterministic, seeded Fisher-Yates shuffle for quiz options.
 * Keyed on (unitId, checkIndex) so option order stays stable across re-renders
 * and distributes correct answers evenly across all positions (including 4th).
 * Zero Math.random().
 */
export function shuffleQuizOptions<T>(options: readonly T[], seedKey: string): T[] {
  const out = [...options];
  const rng = new Mulberry32(hashStringToSeed(`dnf-quiz-${seedKey}`));
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
