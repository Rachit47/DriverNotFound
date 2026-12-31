import type { JourneyStep } from './journeySpine.ts';

export type DirectorTriggerId =
  | 'shield-off-crash'
  | 'noisy-weather-crash'
  | 'wet-crash'
  | 'first-play'
  | 'manual-drive-recorded'
  | 'ppo-timid-parker'
  | 'stack-compared'
  | 'exam-complete'
  | 'unit-completed'
  | 'home-idle'
  | 'generic-continue';

export interface DirectorContext {
  route: string;
  currentStep: JourneyStep;
  isFirstPlayVisit?: boolean;
  manualMode?: boolean;
  hasTrainedDriver?: boolean;
  crashed?: boolean;
  weather?: 'dry' | 'wet' | 'fog' | 'monsoon';
  shieldOff?: boolean;
  perceptionMode?: 'ground-truth' | 'raw-noisy' | 'fused-kalman' | 'degraded';
  justCompletedUnitName?: string | null;
  recordedSamplesCount?: number;
  ppoTimidParker?: boolean;
  stackComparisonDone?: boolean;
  examSurvivalPct?: number | null;
}

export interface DirectorMessage {
  id: DirectorTriggerId;
  text: string;
  actionLabel: string;
  actionRoute?: string;
  actionKind: 'route' | 'replay' | 'shield-on' | 'kalman' | 'train-clone' | 'dismiss';
  tone: 'warm' | 'cyan' | 'emerald' | 'amber';
}

/**
 * Deterministic, zero-cost, plain-English Professor Easimov Director.
 * Evaluates real simulation and learning state — never generic filler.
 */
export function getDirectorMessage(ctx: DirectorContext): DirectorMessage {
  // 1. Crash with Safety Shield OFF
  if (ctx.crashed && ctx.shieldOff) {
    return {
      id: 'shield-off-crash',
      text: "You turned off the Safety Shield and the car couldn't brake in time. Turn it back ON and replay to see the difference.",
      actionLabel: 'Turn Shield ON',
      actionKind: 'shield-on',
      tone: 'amber',
    };
  }

  // 2. Crash with Raw/Noisy Sensors in Rain/Fog
  if (
    ctx.crashed &&
    ctx.perceptionMode === 'raw-noisy' &&
    (ctx.weather === 'wet' || ctx.weather === 'monsoon' || ctx.weather === 'fog')
  ) {
    return {
      id: 'noisy-weather-crash',
      text: 'Rain and fog made the raw sensors jitter. Switch to Kalman Filter to clean the noise and retry.',
      actionLabel: 'Switch to Kalman',
      actionKind: 'kalman',
      tone: 'cyan',
    };
  }

  // 3. Crash with low grip (Wet/Monsoon)
  if (ctx.crashed && (ctx.weather === 'wet' || ctx.weather === 'monsoon')) {
    return {
      id: 'wet-crash',
      text: 'Unit 404 skidded because wet roads cut tyre grip in half. Replay at a lower speed—or check Unit 1.5.',
      actionLabel: 'Open Unit 1.5 (Grip)',
      actionRoute: '/academy/module-1?unit=1.5',
      actionKind: 'route',
      tone: 'amber',
    };
  }

  // 4. PPO Timid Parker / excessive stops
  if (ctx.ppoTimidParker) {
    return {
      id: 'ppo-timid-parker',
      text: 'Your AI learned to stop too often to avoid crashes. Raise the speed reward slightly and retrain.',
      actionLabel: 'Open Advanced Settings',
      actionKind: 'dismiss',
      tone: 'amber',
    };
  }

  // 5. First manual drive recorded in Clone Lab
  if (ctx.recordedSamplesCount && ctx.recordedSamplesCount > 0 && ctx.route.startsWith('/clone')) {
    return {
      id: 'manual-drive-recorded',
      text: `Great drive! You recorded ${ctx.recordedSamplesCount} examples. Now tap Train AI Twin to watch a neural network copy your style.`,
      actionLabel: 'Train AI Twin',
      actionKind: 'train-clone',
      tone: 'emerald',
    };
  }

  // 6. 100-Road Exam completed
  if (typeof ctx.examSurvivalPct === 'number' && ctx.route.startsWith('/exam')) {
    const subject = ctx.hasTrainedDriver ? 'Your trained driver' : 'The tested rule driver';
    return {
      id: 'exam-complete',
      text: `${subject} avoided crashes on ${ctx.examSurvivalPct.toFixed(0)}% of unseen roads. Tap any red tile to inspect the recorded failure.`,
      actionLabel: 'Got It',
      actionKind: 'dismiss',
      tone: 'emerald',
    };
  }

  // 7. First Stack Studio comparison completed
  if (ctx.stackComparisonDone && ctx.route.startsWith('/stack')) {
    return {
      id: 'stack-compared',
      text: 'Look at the gap between your custom build and the baseline. Try swapping one more stage or head back to your Journey.',
      actionLabel: 'Back to Journey',
      actionRoute: '/home',
      actionKind: 'route',
      tone: 'cyan',
    };
  }

  // 8. Academy unit completed
  if (ctx.justCompletedUnitName) {
    return {
      id: 'unit-completed',
      text: `Nice work finishing ${ctx.justCompletedUnitName}! Ready for ${ctx.currentStep.stepTitle}?`,
      actionLabel: `Next: ${ctx.currentStep.ctaLabel}`,
      actionRoute: ctx.currentStep.route,
      actionKind: 'route',
      tone: 'emerald',
    };
  }

  // 9. First visit to /play (never show AI ray hints in manual mode)
  if (ctx.isFirstPlayVisit && ctx.route.startsWith('/play')) {
    if (ctx.manualMode) {
      return {
        id: 'first-play',
        text: 'You are driving Unit 404. Use the arrow keys, WASD, or touch pedals to steer and brake safely.',
        actionLabel: 'Got It',
        actionKind: 'dismiss',
        tone: 'warm',
      };
    }
    return {
      id: 'first-play',
      text: "Watch the blue car's green sensor rays. Tap + Stalled Car below and tap the road ahead to test its reflexes.",
      actionLabel: 'Got It',
      actionKind: 'dismiss',
      tone: 'warm',
    };
  }

  // 10. Idle/Lost on /home
  if (ctx.route === '/home') {
    return {
      id: 'home-idle',
      text: `Pick up right where you left off: ${ctx.currentStep.stepTitle}.`,
      actionLabel: `${ctx.currentStep.ctaLabel} →`,
      actionRoute: ctx.currentStep.route,
      actionKind: 'route',
      tone: 'warm',
    };
  }

  return {
    id: 'generic-continue',
    text: `Next up on your path: ${ctx.currentStep.stepTitle}.`,
    actionLabel: ctx.currentStep.ctaLabel,
    actionRoute: ctx.currentStep.route,
    actionKind: 'route',
    tone: 'cyan',
  };
}
