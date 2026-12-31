import type { ActorKind, PolicyId, WeatherId } from './types.ts';

export type SimEventKind =
  | 'collision'
  | 'off-road'
  | 'mission-passed'
  | 'near-miss'
  | 'skid-warning'
  | 'safe-avoidance';

export interface SimulationEvent {
  id: string;
  kind: SimEventKind;
  severity: 'info' | 'warning' | 'critical' | 'success';
  timeSec: number;
  tick: number;
  policy: PolicyId;
  title: string;
  whatHappened: string;
  whyItHappened: string;
  keyMetricLabel: string;
  keyMetricValue: string;
  whatVehicleDid: string;
  tryNext: string;
  linkedUnitPath: string;
  linkedUnitTitle: string;
}

const ACTOR_PLAIN_NAME: Record<ActorKind, string> = {
  sedan: 'sedan',
  bus: 'tall city bus',
  auto: 'auto-rickshaw',
  scooter: 'scooter',
  'truck-stalled': 'stalled truck',
  'wrong-way-scooter': 'wrong-way scooter',
  cone: 'road cone',
  puddle: 'monsoon water puddle',
  cow: 'cow',
};

export function plainActorName(kind: ActorKind): string {
  return ACTOR_PLAIN_NAME[kind] ?? kind;
}

export function buildCollisionEvent(args: {
  id: string;
  tick: number;
  timeSec: number;
  policy: PolicyId;
  actorKind: ActorKind;
  speedKmh: number;
  preImpactTtc: number;
  mu: number;
  weather: WeatherId;
  slipping: boolean;
  shieldActive: boolean;
  throttle: number;
  frontGapM: number;
}): SimulationEvent {
  const actorLabel = plainActorName(args.actorKind);
  const ttcText = Number.isFinite(args.preImpactTtc) && args.preImpactTtc < 30 ? `${args.preImpactTtc.toFixed(2)} s` : '< 0.2 s';
  const wetNote =
    args.mu < 0.65
      ? ` The ${args.weather} road lowered tyre grip to μ = ${args.mu.toFixed(2)}, lengthening stopping distance.`
      : '';
  const slipNote = args.slipping
    ? ' Combined steering and braking exceeded the tyre grip circle, causing a skid.'
    : '';
  const brakeNote =
    args.throttle < -0.35
      ? 'Braking was already active, but began too late for the closing speed.'
      : 'Braking did not ramp up hard enough before the gap vanished.';

  const isWrongWay = args.actorKind === 'wrong-way-scooter';
  const isStalled = args.actorKind === 'truck-stalled';
  const isAuto = args.actorKind === 'auto';

  const linked = isWrongWay
    ? { path: '/academy/module-1?unit=1.1', title: 'Unit 1.1 · Relative Speed & Wrong-Way Traffic' }
    : isStalled
      ? { path: '/academy/module-1?unit=1.3', title: 'Unit 1.3 · Stopping Distance & TTC' }
      : args.slipping || args.mu < 0.65
        ? { path: '/academy/module-1?unit=1.5', title: 'Unit 1.5 · Friction Circle & Wet Grip' }
        : isAuto
          ? { path: '/academy/module-2?unit=2.1', title: 'Unit 2.1 · Blind Spots & Sudden Cut-Ins' }
          : { path: '/academy/module-1?unit=1.3', title: 'Unit 1.3 · Stopping Distance & TTC' };

  return {
    id: args.id,
    kind: 'collision',
    severity: 'critical',
    timeSec: args.timeSec,
    tick: args.tick,
    policy: args.policy,
    title: `Collision with ${actorLabel}`,
    whatHappened: `Hit a ${actorLabel} at ${args.speedKmh.toFixed(0)} km/h (gap ${Math.max(0, args.frontGapM).toFixed(1)} m).`,
    whyItHappened: `${brakeNote}${wetNote}${slipNote}${isWrongWay ? ' Head-on traffic adds speeds together, slashing reaction time.' : ''}`,
    keyMetricLabel: 'Pre-Impact TTC',
    keyMetricValue: ttcText,
    whatVehicleDid: args.shieldActive
      ? 'Safety shield intervened and commanded braking, but speed/grip left no margin.'
      : `Commanded ${args.throttle < 0 ? `${Math.round(Math.abs(args.throttle) * 100)}% brake` : `${Math.round(args.throttle * 100)}% throttle`} at impact.`,
    tryNext: 'Rewind 5 seconds in slow motion to watch the exact moment the warning ray turned amber/red, then retry with a fresh or fixed seed.',
    linkedUnitPath: linked.path,
    linkedUnitTitle: linked.title,
  };
}

export function buildOffRoadEvent(args: {
  id: string;
  tick: number;
  timeSec: number;
  policy: PolicyId;
  lateralOffsetM: number;
  halfWidthM: number;
  speedKmh: number;
  mu: number;
  slipping: boolean;
}): SimulationEvent {
  const side = args.lateralOffsetM < 0 ? 'left' : 'right';
  return {
    id: args.id,
    kind: 'off-road',
    severity: 'critical',
    timeSec: args.timeSec,
    tick: args.tick,
    policy: args.policy,
    title: `Left the ${side} edge of the road`,
    whatHappened: `Drifted ${Math.abs(args.lateralOffsetM).toFixed(1)} m from center (road edge is ${args.halfWidthM.toFixed(1)} m) at ${args.speedKmh.toFixed(0)} km/h.`,
    whyItHappened: args.slipping
      ? `Tyre grip dropped to μ = ${args.mu.toFixed(2)} and the car understeered wide outside the friction circle.`
      : 'Steering corrected too late or pushed too sharply away from the lane curve.',
    keyMetricLabel: 'Lateral Offset',
    keyMetricValue: `${Math.abs(args.lateralOffsetM).toFixed(1)} m`,
    whatVehicleDid: args.slipping
      ? 'Tyres lost sideways grip during cornering or sudden swerving.'
      : 'Heading wandered past the painted kerb margin.',
    tryNext: 'Try entering curves slightly slower or rewind 5 seconds to inspect where the steering angle drifted.',
    linkedUnitPath: args.slipping ? '/academy/module-1?unit=1.5' : '/academy/module-1?unit=1.7',
    linkedUnitTitle: args.slipping
      ? 'Unit 1.5 · Friction Circle & Wet Grip'
      : 'Unit 1.7 · Pure Pursuit & Stanley Steering',
  };
}

export function buildMissionPassedEvent(args: {
  id: string;
  tick: number;
  timeSec: number;
  policy: PolicyId;
  distanceM: number;
  avgSpeedKmh: number;
  rmsJerk: number;
  minTtc: number;
  starsEarned?: number;
  maxJerkTarget?: number;
  minAvgKmhTarget?: number;
}): SimulationEvent {
  let tryNext = 'Try Dynamic Traffic for a fresh layout or test another AI driver brain on the exact same seed.';
  if (args.starsEarned !== undefined && args.starsEarned < 3) {
    if (args.maxJerkTarget !== undefined && args.rmsJerk > args.maxJerkTarget) {
      tryNext = `To earn the smoothness star, keep RMS jerk at or below ${args.maxJerkTarget.toFixed(1)} m/s³ (this run was ${args.rmsJerk.toFixed(1)} m/s³).`;
    } else if (args.minAvgKmhTarget !== undefined && args.avgSpeedKmh < args.minAvgKmhTarget) {
      tryNext = `To earn the pace star, maintain at least ${args.minAvgKmhTarget} km/h average speed (this run was ${args.avgSpeedKmh.toFixed(0)} km/h).`;
    }
  }

  return {
    id: args.id,
    kind: 'mission-passed',
    severity: 'success',
    timeSec: args.timeSec,
    tick: args.tick,
    policy: args.policy,
    title: `Corridor completed (${Math.round(args.distanceM)} m)`,
    whatHappened: `Finished safely in ${args.timeSec.toFixed(1)} s averaging ${args.avgSpeedKmh.toFixed(0)} km/h with no collisions.`,
    whyItHappened: `Kept a closest TTC margin of ${args.minTtc > 30 ? '∞' : `${args.minTtc.toFixed(2)} s`} and smoothness (RMS jerk) of ${args.rmsJerk.toFixed(1)} m/s³.`,
    keyMetricLabel: 'RMS Jerk',
    keyMetricValue: `${args.rmsJerk.toFixed(1)} m/s³`,
    whatVehicleDid: 'Balanced lane following, hazard spacing, and steering smoothness to the finish line.',
    tryNext,
    linkedUnitPath: '/academy/module-1?unit=1.2',
    linkedUnitTitle: 'Unit 1.2 · Smoothness & Chai Cup Jerk',
  };
}
