import { describe, expect, it } from 'vitest';
import { CHAPTER1_FLOWS, CHAPTER1_UNIT_IDS } from '../src/academy/chapter1Flows.ts';
import { MODULE_1 } from '../src/academy/module12.ts';
import {
  GRAVITY,
  computeChaiJerk,
  computeClosingSpeed,
  computeStoppingDistance,
  computeTtc,
  turningRadius,
} from '../src/core/physics.ts';

describe('Phase 5 — Chapter 1 (Units 1.1–1.7) Mathematical & Quiz Content Audit', () => {
  it('1. Unit 1.1 (Relative Velocity & Ego Frame): signs, km/h -> m/s, and quiz key match physics', () => {
    expect(computeClosingSpeed(90, 90, 0)).toBeCloseTo(0, 6);
    expect(computeClosingSpeed(90, 70, 0)).toBeCloseTo(20, 6);
    expect(computeClosingSpeed(60, -30, 0)).toBeCloseTo(90, 6);
    expect(90 / 3.6).toBeCloseTo(25, 6);
    expect(20 / 3.6).toBeCloseTo(5.5556, 3);
    // Merge angle reduces along-lane component via cos(theta)
    expect(computeClosingSpeed(80, 40, 60)).toBeCloseTo(60, 4);

    // Module 1.1 quiz key
    const u1 = MODULE_1.units.find((u) => u.id === '1.1')!;
    expect(u1.clearanceOptions[u1.clearanceCorrectIdx]).toContain('0 km/h');
    // Guided flow 1.1 quiz key
    expect(CHAPTER1_FLOWS['1.1'].quizOptions.find((o) => o.correct)?.label).toContain('90 km/h');
  });

  it('2. Unit 1.2 (Rate of Change / Jerk): j = Δa/Δt scaling & comfort threshold', () => {
    // Worked examples: -8 m/s² over 0.4 s vs 4.0 s
    expect(Math.abs(-8 / 0.4)).toBeCloseTo(20, 6);
    expect(Math.abs(-8 / 4.0)).toBeCloseTo(2, 6);
    expect(Math.abs(-8 / 4.0) / Math.abs(-8 / 0.4)).toBeCloseTo(0.1, 6);

    const harsh = computeChaiJerk(85, 1);
    const gentle = computeChaiJerk(85, 10);
    expect(harsh.peakJerk).toBeGreaterThan(3.5);
    expect(harsh.spilled).toBe(true);
    expect(gentle.peakJerk).toBeLessThanOrEqual(3.5);
    expect(gentle.spilled).toBe(false);

    const u2 = MODULE_1.units.find((u) => u.id === '1.2')!;
    expect(u2.clearanceOptions[u2.clearanceCorrectIdx]).toContain('Jerk');
    expect(CHAPTER1_FLOWS['1.2'].quizOptions.find((o) => o.correct)?.label).toContain('10× smaller');
  });

  it('3. Unit 1.3 (Stopping Distance & TTC): quadratic v² law, latency, and worked examples', () => {
    expect(GRAVITY).toBeCloseTo(9.81, 4);
    const s50 = computeStoppingDistance(50 / 3.6, 0.85, 0.15);
    const s100 = computeStoppingDistance(100 / 3.6, 0.85, 0.15);

    // Worked Example 1: 50 km/h (13.89 m/s), 0.15 s delay, μ=0.85 -> ~2.1 + 11.6 = 13.7 m
    expect(s50.reaction).toBeCloseTo(2.08, 1);
    expect(s50.braking).toBeCloseTo(11.57, 1);
    expect(s50.total).toBeCloseTo(13.65, 1);

    // Worked Example 2: 100 km/h (27.78 m/s) -> reaction doubles, braking quadruples!
    expect(s100.reaction / s50.reaction).toBeCloseTo(2, 4);
    expect(s100.braking / s50.braking).toBeCloseTo(4, 4);
    expect(s100.total).toBeCloseTo(50.45, 1);

    // TTC check: d = 30 m, Δv = 15 m/s -> 2.0 s
    expect(computeTtc(30, 15)).toBeCloseTo(2.0, 6);
    // Quiz check: 30 m/s * 0.2 s = 6.0 m
    expect(30 * 0.2).toBeCloseTo(6.0, 6);

    const u3 = MODULE_1.units.find((u) => u.id === '1.3')!;
    expect(u3.clearanceOptions[u3.clearanceCorrectIdx]).toBe('4×');
    expect(CHAPTER1_FLOWS['1.3'].quizOptions.find((o) => o.correct)?.label).toContain('6.0 m');
  });

  it('4. Unit 1.4 (Bicycle Steering & ICR): R = L / tan(δ) scaling and worked examples', () => {
    const rCar = turningRadius(2.7, (20 * Math.PI) / 180);
    const rBus = turningRadius(5.4, (20 * Math.PI) / 180);
    expect(rCar).toBeCloseTo(7.42, 1);
    expect(rBus).toBeCloseTo(14.84, 1);
    expect(rBus / rCar).toBeCloseTo(2, 5);

    const rGentle = turningRadius(2.7, (2 * Math.PI) / 180);
    expect(rGentle).toBeCloseTo(77.32, 1);

    const u4 = MODULE_1.units.find((u) => u.id === '1.4')!;
    expect(u4.clearanceOptions[u4.clearanceCorrectIdx]).toBe('Doubles it');
    expect(CHAPTER1_FLOWS['1.4'].quizOptions.find((o) => o.correct)?.label).toContain('Fixed rear tyres');
  });

  it('5. Unit 1.5 (Friction Circle): μg traction bounds & Pythagorean combined acceleration', () => {
    expect(0.9 * GRAVITY).toBeCloseTo(8.83, 1);
    expect(0.38 * GRAVITY).toBeCloseTo(3.73, 1);
    // Puddle loss = (8.829 - 3.7278) / 8.829 ≈ 57.8% (claimed "nearly 58%")
    expect((0.9 - 0.38) / 0.9).toBeCloseTo(0.578, 2);

    // Worked Example 2: sqrt(3.5^2 + 4.5^2) = 5.70 m/s² > 5.0 m/s²
    const combined = Math.hypot(3.5, 4.5);
    expect(combined).toBeCloseTo(5.70, 2);
    expect(combined).toBeGreaterThan(5.0);

    const u5 = MODULE_1.units.find((u) => u.id === '1.5')!;
    expect(u5.clearanceOptions[u5.clearanceCorrectIdx]).toContain('μg');
    expect(CHAPTER1_FLOWS['1.5'].quizOptions.find((o) => o.correct)?.label).toContain('5.7 m/s²');
  });

  it('6. Unit 1.6 (PID Control): P-only droop, derivative slope damping, and quiz keys', () => {
    // Worked Example 1: e = 70 - 64 = +6; Kp = 0.5 -> u_P = 3.0
    expect(0.5 * (70 - 64)).toBeCloseTo(3.0, 6);
    // Worked Example 2: de/dt = (4 - 6)/0.2 = -10; Kd = 0.4 -> u_D = -4.0
    const dedt = (4 - 6) / 0.2;
    expect(dedt).toBeCloseTo(-10, 6);
    expect(0.4 * dedt).toBeCloseTo(-4.0, 6);

    const u6 = MODULE_1.units.find((u) => u.id === '1.6')!;
    expect(u6.clearanceOptions[u6.clearanceCorrectIdx]).toContain('Derivative (D)');
    expect(CHAPTER1_FLOWS['1.6'].quizOptions.find((o) => o.correct)?.label).toContain('Slightly below target');
  });

  it('7. Unit 1.7 (Pure Pursuit & Stanley): curvature, steering angle, speed scaling & quiz keys', () => {
    const L = 2.7;
    const sinA = Math.sin((15 * Math.PI) / 180);
    const dShort = (Math.atan((2 * L * sinA) / 6) * 180) / Math.PI;
    const dLong = (Math.atan((2 * L * sinA) / 18) * 180) / Math.PI;
    expect(dShort).toBeCloseTo(13.11, 1);
    expect(dLong).toBeCloseTo(4.44, 1);
    expect(dShort / dLong).toBeCloseTo(2.95, 1);

    // Stanley Example 2: k=1.4, e_ct=0.5, eps=1.5 at 5 m/s vs 25 m/s
    const sSlow = (Math.atan((1.4 * 0.5) / (5 + 1.5)) * 180) / Math.PI;
    const sFast = (Math.atan((1.4 * 0.5) / (25 + 1.5)) * 180) / Math.PI;
    expect(sSlow).toBeCloseTo(6.15, 1);
    expect(sFast).toBeCloseTo(1.51, 1);
    expect(sSlow / sFast).toBeCloseTo(4.06, 1);

    // Pure Pursuit curvature κ = 2 sin(α) / Ld
    expect((2 * sinA) / 10).toBeCloseTo(0.05176, 4);

    const u7 = MODULE_1.units.find((u) => u.id === '1.7')!;
    expect(u7.clearanceOptions[u7.clearanceCorrectIdx]).toContain('corner-cutting');
    expect(CHAPTER1_FLOWS['1.7'].quizOptions.find((o) => o.correct)?.label).toContain('divides lane error by speed');
  });

  it('8. Every Chapter 1 unit has exactly one correct quiz option in guided flow', () => {
    for (const id of CHAPTER1_UNIT_IDS) {
      const correctCount = CHAPTER1_FLOWS[id].quizOptions.filter((o) => o.correct).length;
      expect(correctCount, `Unit ${id} must have exactly 1 correct quiz option`).toBe(1);
    }
  });
});
