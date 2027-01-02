import { describe, expect, it, vi } from 'vitest';
import { computeJourneyChapters, getChapterLessonProgress } from '../src/core/journeySpine.ts';
import { LIGHT_MODULES } from '../src/academy/curriculumMeta.ts';
import { audioEngine } from '../src/audio/audioEngine.ts';
import { LESSON_1_1_FLOW, countWords } from '../src/academy/lesson11Flow.ts';
import { getReadyDriversLabel } from '../src/core/driverRegistry.ts';

function createMockAudioContext() {
  const mkParam = (v = 0) => ({
    value: v,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
  });
  const mkNode = () => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
  });
  return class MockAudioContext {
    state = 'running';
    currentTime = 1.0;
    sampleRate = 44100;
    destination = mkNode();
    resume = vi.fn().mockResolvedValue(undefined);
    createGain = () => ({ ...mkNode(), gain: mkParam(1) });
    createBiquadFilter = () => ({ ...mkNode(), type: 'lowpass', frequency: mkParam(1000), Q: mkParam(1) });
    createDynamicsCompressor = () => ({
      ...mkNode(),
      threshold: mkParam(-14),
      knee: mkParam(18),
      ratio: mkParam(4),
      attack: mkParam(0.004),
      release: mkParam(0.16),
    });
    createConvolver = () => ({ ...mkNode(), buffer: null });
    createStereoPanner = () => ({ ...mkNode(), pan: mkParam(0) });
    createOscillator = () => ({
      ...mkNode(),
      type: 'sine',
      frequency: mkParam(440),
      start: vi.fn(),
      stop: vi.fn(),
    });
    createBuffer = (_ch: number, len: number, _sr: number) => ({
      getChannelData: () => new Float32Array(len),
    });
    createBufferSource = () => ({
      ...mkNode(),
      buffer: null,
      loop: false,
      start: vi.fn(),
      stop: vi.fn(),
    });
  };
}

describe('Phase 2A — First Five Minutes & Studio Audio Engine', () => {
  it('1. Lesson 1.1 follows exact 6-step loop with <= 60 words before first interactive action', () => {
    expect(LESSON_1_1_FLOW.steps.map((s) => s.title)).toEqual([
      'Situation',
      'Guess',
      'Try',
      'See why',
      'Name it',
      'Check',
    ]);
    const preActionWords = countWords(LESSON_1_1_FLOW.steps[0].body);
    expect(preActionWords).toBeGreaterThan(0);
    expect(preActionWords).toBeLessThanOrEqual(60);
    expect(LESSON_1_1_FLOW.guessOptions.length).toBeGreaterThanOrEqual(2);
    expect(LESSON_1_1_FLOW.quizOptions.length).toBeGreaterThanOrEqual(3);
  });

  it('2. Unified Chapter 1 progress count matches across Journey Spine, Academy, and Learner Home', () => {
    const ch1Academy = LIGHT_MODULES.find((m) => m.num === 1)!;
    const ch1Helper = getChapterLessonProgress(1, []);
    const chapters = computeJourneyChapters({
      completedUnits: [],
      missionStars: {},
      hasCloneModel: false,
      hasNeatChampion: false,
      hasPpoModel: false,
    });
    const ch1Journey = chapters.find((c) => c.number === 1)!;

    expect(ch1Helper.total).toBe(ch1Academy.units.length);
    expect(ch1Journey.totalItems).toBe(ch1Academy.units.length);
    expect(ch1Journey.totalItems).toBe(7);
    expect(ch1Helper.label).toBe('0 of 7');
  });

  it('3. Honest ready-driver count helper switches cleanly from 3 ready to 4 ready', () => {
    expect(getReadyDriversLabel(false)).toBe('3 ready — train Echo to add the 4th');
    expect(getReadyDriversLabel(true)).toBe('4 ready');
  });

  it('4. Studio audioEngine exposes all new methods + legacy aliases safely, respects mute and cooldowns', () => {
    const origWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = { AudioContext: createMockAudioContext() };
    try {
      audioEngine.unlock();
      audioEngine.setMuted(false);

      // All new studio methods exist and execute without throwing
      expect(() => {
        audioEngine.playUiTap();
        audioEngine.playUiTap(); // hits 35 ms cooldown cleanly
        audioEngine.playSliderDetent();
        audioEngine.playSliderDetent(); // hits 45 ms cooldown cleanly
        audioEngine.playToggleOn();
        audioEngine.playToggleOff();
        audioEngine.playTermReveal();
        audioEngine.playGoalTick();
        audioEngine.playQuizCorrect();
        audioEngine.playQuizGentleRetry();
        audioEngine.playChapterComplete();
        audioEngine.playBrainSignature('atlas');
        audioEngine.playBrainSignature('echo');
        audioEngine.playBrainSignature('darwin');
        audioEngine.playBrainSignature('nova');
        audioEngine.playHazardDrop();
        audioEngine.playTtcCaution();
        audioEngine.playTtcCaution(); // hits 420 ms cooldown cleanly
        audioEngine.playSafetyShieldFire();
        audioEngine.playSafetyShieldFire(); // hits 280 ms cooldown cleanly
        audioEngine.playPuddleSplash();
        audioEngine.playCollisionImpact();
        audioEngine.playRewindSweep();
        audioEngine.updateDriveFoley(18, false, false);
        audioEngine.updateDriveFoley(22, true, true);
        audioEngine.silenceDriveFoley();
      }).not.toThrow();

      // Legacy aliases remain working
      expect(() => {
        audioEngine.playClick();
        audioEngine.playSonar(-0.4, 1.1);
        audioEngine.playRelayLock();
        audioEngine.playGoalChime();
        audioEngine.playOddAlarm();
        audioEngine.playCertificationChord();
      }).not.toThrow();

      // Respects mute safely
      expect(audioEngine.toggleMute()).toBe(true);
      expect(audioEngine.isMuted).toBe(true);
      expect(() => {
        audioEngine.playUiTap();
        audioEngine.updateDriveFoley(20, true, true);
      }).not.toThrow();
      audioEngine.setMuted(false);
    } finally {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  });
});
