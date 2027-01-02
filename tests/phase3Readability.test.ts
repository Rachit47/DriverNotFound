import { describe, expect, it } from 'vitest';
import {
  buildExamSummarySentences,
  intervalsOverlap,
  wilsonInterval95,
} from '../src/core/stats.ts';
import { SHIPPED_EVAL_200 } from '../src/ai/shippedDrivers.ts';
import { simulateFirstBrakeRun } from '../src/components/FirstBrakeChallenge.tsx';

describe('Phase 3 — Honest Exam CI Summary & FirstBrakeChallenge Physics Integrity', () => {
  it('1. intervalsOverlap detects overlapping vs. cleanly separated Wilson 95% CIs', () => {
    expect(intervalsOverlap({ lowPct: 66.5, highPct: 78.7 }, { lowPct: 76.6, highPct: 87.1 })).toBe(true);
    expect(intervalsOverlap({ lowPct: 50.0, highPct: 60.0 }, { lowPct: 60.0, highPct: 70.0 })).toBe(true);
    expect(intervalsOverlap({ lowPct: 39.2, highPct: 52.9 }, { lowPct: 76.6, highPct: 87.1 })).toBe(false);
  });

  it('2. buildExamSummarySentences avoids claiming a false winner when 200-road Common Supervisor CIs overlap', () => {
    const mathCs = SHIPPED_EVAL_200.drivers.math.commonSupervisor!;
    const rlCs = SHIPPED_EVAL_200.drivers.rl.commonSupervisor!;
    const neatCs = SHIPPED_EVAL_200.drivers.neat.commonSupervisor!;
    const sentences = buildExamSummarySentences(
      [
        {
          name: 'Atlas',
          crashFreePct: mathCs.crashFreePct,
          crashFreeCi95: mathCs.crashFreeCi95,
          completionRatePct: mathCs.completionRatePct,
          completionCi95: mathCs.completionCi95,
          supervisorOverridePct: mathCs.supervisorOverridePct,
        },
        {
          name: 'Nova',
          crashFreePct: rlCs.crashFreePct,
          crashFreeCi95: rlCs.crashFreeCi95,
          completionRatePct: rlCs.completionRatePct,
          completionCi95: rlCs.completionCi95,
          supervisorOverridePct: rlCs.supervisorOverridePct,
        },
        {
          name: 'Darwin',
          crashFreePct: neatCs.crashFreePct,
          crashFreeCi95: neatCs.crashFreeCi95,
          completionRatePct: neatCs.completionRatePct,
          completionCi95: neatCs.completionCi95,
          supervisorOverridePct: neatCs.supervisorOverridePct,
        },
      ],
      { totalSeeds: SHIPPED_EVAL_200.seedCount, commonSupervisor: true }
    );

    expect(sentences).toHaveLength(3);
    expect(sentences[0]).toMatch(/No single winner on crash-free rate/i);
    expect(sentences[0]).toContain('76.6–87.1%');
    expect(sentences[0]).toContain('66.5–78.7%');
    expect(sentences[1]).toMatch(/Atlas leads full route completion/i);
    expect(sentences[2]).toMatch(/Common Safety Supervisor/i);
    expect(sentences[2]).toContain('Darwin');
  });

  it('3. buildExamSummarySentences names a clear leader when Native 200-road CIs do NOT overlap', () => {
    const mathNat = SHIPPED_EVAL_200.drivers.math.native!;
    const rlNat = SHIPPED_EVAL_200.drivers.rl.native!;
    const neatNat = SHIPPED_EVAL_200.drivers.neat.native!;
    const sentences = buildExamSummarySentences(
      [
        {
          name: 'Atlas',
          crashFreePct: mathNat.crashFreePct,
          crashFreeCi95: mathNat.crashFreeCi95,
          completionRatePct: mathNat.completionRatePct,
          completionCi95: mathNat.completionCi95,
        },
        {
          name: 'Nova',
          crashFreePct: rlNat.crashFreePct,
          crashFreeCi95: rlNat.crashFreeCi95,
          completionRatePct: rlNat.completionRatePct,
          completionCi95: rlNat.completionCi95,
        },
        {
          name: 'Darwin',
          crashFreePct: neatNat.crashFreePct,
          crashFreeCi95: neatNat.crashFreeCi95,
          completionRatePct: neatNat.completionRatePct,
          completionCi95: neatNat.completionCi95,
        },
      ],
      { totalSeeds: SHIPPED_EVAL_200.seedCount, commonSupervisor: false }
    );

    expect(sentences).toHaveLength(3);
    expect(sentences[0]).toMatch(/Atlas leads crash-free rate/i);
    expect(sentences[0]).not.toMatch(/No single winner/i);
    expect(sentences[1]).toMatch(/Atlas leads full route completion/i);
    expect(sentences[2]).toMatch(/Native Policy mode/i);
    expect(wilsonInterval95(165, 200).lowPct).toBe(76.6);
  });

  it('4. FirstBrakeChallenge physics calculation remains exact and deterministic across dry vs. monsoon rain', () => {
    const dry = simulateFirstBrakeRun({ surface: 'dry', brakeDelaySec: 0.75 });
    const rain = simulateFirstBrakeRun({ surface: 'rain', brakeDelaySec: 0.75 });

    // v0 = 54 km/h = 15 m/s; reaction = 15 * 0.75 = 11.25 -> 11.3 m; dry stopping < rain stopping
    expect(dry.outcome.speedAtBrakeKmh).toBe(54);
    expect(dry.outcome.gapAtBrakeM).toBe(32.5);
    expect(dry.outcome.reactionM).toBe(11.3);
    expect(dry.outcome.brakingM).toBeLessThan(rain.outcome.brakingM);
    expect(dry.outcome.neededM).toBeLessThan(rain.outcome.neededM);
    expect(dry.outcome.stopped).toBe(true);
    expect(rain.outcome.crashed).toBe(true);
    expect(dry.frames.length).toBeGreaterThan(10);
    expect(rain.frames.length).toBeGreaterThan(10);
  });
});
