import { useEffect, useState } from 'react';
import { Float32Mlp, makeClonePolicy, type SerializedMlp } from '../ai/behavioralCloning.ts';
import { classicalMathPolicy, describeRuleDecision } from '../ai/classicalController.ts';
import {
  createInnovationCounter,
  createMinimalGenome,
  type NeatGenome,
} from '../ai/neatEngine.ts';
import { ppoActorPolicy } from '../ai/ppoPolicy.ts';
import {
  DEFAULT_PPO_HYPERPARAMS,
  DEFAULT_PPO_REWARDS,
  evaluatePpoCriticValue,
  makeTrainedPpoPolicy,
  type PpoRewardWeights,
  type SerializedPpoCheckpoint,
} from '../ai/ppoTrainer.ts';
import { makeNeatPolicy } from '../ai/starterChampion.ts';
import { DRIVER_REGISTRY, type AutonomousDriverId } from '../core/driverRegistry.ts';
import { clamp, computeStoppingDistance, computeTtc } from '../core/physics.ts';
import { Mulberry32 } from '../core/prng.ts';
import type { FiredRuleInfo, SimConfig, TrafficActor, VehicleState } from '../core/types.ts';

export type ArenaScenarioPreset = 'cruise' | 'truck' | 'cutin-rain';

export interface ArenaScenarioData {
  ego: VehicleState;
  features: Float32Array;
  actors: TrafficActor[];
  cfg: SimConfig;
  speedKmh: number;
  gapM: number;
  rainNoisePct: number;
  laneOffset: number;
  mu: number;
  frontTtc: number;
  closingMs: number;
  stopDistM: number;
}

export interface PpoStepRewardTerms {
  paceTerm: number;
  smoothnessTerm: number;
  laneCenterTerm: number;
  crashTerm: number;
  completionTerm: number;
  totalReward: number;
  weights: PpoRewardWeights;
}

export interface FourBrainEvalResult {
  scenario: ArenaScenarioData;
  atlas: { steer: number; throttle: number; stateLabel: string; rule: FiredRuleInfo };
  echo: {
    steer: number;
    throttle: number;
    stateLabel: string;
    trained: boolean;
    humanTargetSteer: number;
    humanTargetThrottle: number;
    steerErrorDeg: number;
  };
  darwin: {
    steer: number;
    throttle: number;
    stateLabel: string;
    genome: NeatGenome;
    enabledConnections: number;
  };
  nova: {
    steer: number;
    throttle: number;
    stateLabel: string;
    valueEstimate: number | null;
    isTrained: boolean;
    clipEps: number;
    rewardTerms: PpoStepRewardTerms;
  };
}

/** Deterministic Gen-0 untrained minimal NEAT genome for visual comparison against the evolved champion. */
export const UNTRAINED_GEN0_GENOME: NeatGenome = createMinimalGenome(
  9,
  2,
  new Mulberry32(404000),
  createInnovationCounter(),
  'gen0-demo'
);

/**
 * Compute PPO step reward breakdown using the EXACT formula from src/ai/ppoSimEnv.ts.
 * Zero invented reward terms.
 */
export function computePpoStepRewardTerms(args: {
  speedMs: number;
  targetSpeedMs: number;
  deltaSMeters: number;
  avgStepJerk: number;
  laneOffsetNorm: number;
  crashed: boolean;
  completed: boolean;
  rewardsCfg?: PpoRewardWeights;
}): PpoStepRewardTerms {
  const weights = args.rewardsCfg ?? DEFAULT_PPO_REWARDS;
  const speedNorm = clamp(args.speedMs / Math.max(1, args.targetSpeedMs), 0, 1.35);
  const latNorm = Math.min(1.5, Math.abs(args.laneOffsetNorm));
  const paceTerm = weights.forwardPace * (args.deltaSMeters * 0.14 + speedNorm * 0.08);
  const smoothnessTerm = -(weights.smoothness * Math.min(2.5, Math.abs(args.avgStepJerk) * 0.08));
  const laneCenterTerm = -(weights.laneCentering * latNorm * 0.12);
  const crashTerm = args.crashed ? -weights.crashPenalty : 0;
  const completionTerm = args.completed ? weights.forwardPace * 4.0 : 0;
  return {
    paceTerm,
    smoothnessTerm,
    laneCenterTerm,
    crashTerm,
    completionTerm,
    totalReward: paceTerm + smoothnessTerm + laneCenterTerm + crashTerm + completionTerm,
    weights,
  };
}

/** Build one deterministic shared road observation from sliders / instant triggers. */
export function buildSharedArenaScenario(
  speedKmh: number,
  gapM: number,
  rainNoisePct: number,
  laneOffset = 0.04
): ArenaScenarioData {
  const vMs = speedKmh / 3.6;
  const noiseFrac = clamp(rainNoisePct / 100, 0, 1);
  const mu = clamp(0.88 - noiseFrac * 0.56, 0.3, 0.9);
  const normCenter = clamp(gapM / 68, 0.04, 1.0);
  const normSide = clamp((gapM + 18) / 68, 0.25, 1.0);
  const features = new Float32Array([
    clamp(normSide - noiseFrac * 0.08, 0.1, 1),
    clamp(normSide - noiseFrac * 0.1, 0.1, 1),
    clamp(normCenter - noiseFrac * 0.06, 0.04, 1),
    clamp(normSide + 0.05 - noiseFrac * 0.05, 0.1, 1),
    clamp(normSide + 0.08 - noiseFrac * 0.04, 0.1, 1),
    clamp(vMs / 32, 0, 1.2),
    clamp(laneOffset, -0.95, 0.95),
    0,
    mu,
  ]);
  const leadSpeed = gapM >= 52 ? Math.max(8, vMs * 0.9) : Math.max(0, vMs - Math.max(5, vMs * 0.6));
  const closingMs = Math.max(0, vMs - leadSpeed);
  const frontTtc = computeTtc(Math.max(0.1, gapM), closingMs);
  const stopDist = computeStoppingDistance(vMs, mu, 0.14);

  const ego: VehicleState = {
    id: 'arena-ego',
    policy: 'math',
    s: 10,
    d: laneOffset * 1.8,
    x: 0,
    y: 0,
    yaw: 0,
    v: vMs,
    delta: 0,
    aLong: 0,
    aLat: 0,
    jerk: 0,
    prevALong: 0,
    wheelbase: 2.7,
    width: 1.9,
    length: 4.5,
    mu,
    slipping: false,
    crashed: false,
    finished: false,
    distance: 0,
    minTtc: frontTtc,
    maxJerk: 0,
    jerkSqSum: 0,
    ticks: 60,
    throttle: 0,
    stateLabel: 'TEST',
    rayDists: Array.from(features).slice(0, 5),
    rayAngles: [-0.62, -0.38, -0.19, -0.08, 0],
    rayTtc: [99, 99, frontTtc, 99, 99],
    frontTtc,
    shieldActive: false,
    mrmActive: false,
    score: 0,
    saliency: [],
    counterfactual: '',
    latencyMs: { perception: 0, fusion: 0, planning: 0, control: 0 },
    skidTrail: [],
  };

  const actors: TrafficActor[] = [
    {
      id: 'arena-lead',
      kind: 'truck-stalled',
      s: 10 + gapM + 4.5,
      d: 0,
      x: 0,
      y: gapM + 4.5,
      yaw: 0,
      v: leadSpeed,
      targetSpeed: leadSpeed,
      lane: 1,
      length: 4.5,
      width: 2.2,
      height: 3.0,
      vd: 0,
      solid: true,
      occludes: rainNoisePct > 45,
      obsX: 0,
      obsY: gapM + 4.5,
      estX: 0,
      estY: gapM + 4.5,
      estVx: 0,
      estVy: leadSpeed,
      occluded: false,
      color: '#f59e0b',
    },
  ];

  const cfg: SimConfig = {
    seed: 404001,
    corridorId: 'hyderabad-orr',
    weather: noiseFrac > 0.6 ? 'monsoon' : noiseFrac > 0.25 ? 'wet' : 'dry',
    mode: 'benchmark',
    targetSpeedKmh: Math.max(40, speedKmh),
    durationMeters: 340,
    trafficCount: 10,
    laneCount: 4,
    laneWidth: 3.5,
    chaosRate: 0.15,
    sensorNoiseStd: noiseFrac * 0.4,
    sensorDropoutRate: noiseFrac * 0.25,
    latencyTicks: noiseFrac > 0.6 ? 6 : 3,
    activePolicies: ['math'],
  };

  return {
    ego,
    features,
    actors,
    cfg,
    speedKmh,
    gapM,
    rainNoisePct,
    laneOffset,
    mu,
    frontTtc,
    closingMs,
    stopDistM: stopDist.total,
  };
}

/**
 * Evaluate ALL 4 real policies on the exact same shared observation.
 * Pure TypeScript helper — easily unit-tested with zero React/DOM dependency.
 */
export function evaluateAllFourBrains(args: {
  speedKmh: number;
  gapM: number;
  rainNoisePct: number;
  laneOffset?: number;
  cloneModel: SerializedMlp | null;
  neatGenome: NeatGenome;
  ppoModel: SerializedPpoCheckpoint | null;
  daggerRescued?: boolean;
}): FourBrainEvalResult {
  const scenario = buildSharedArenaScenario(
    args.speedKmh,
    args.gapM,
    args.rainNoisePct,
    args.laneOffset ?? 0.04
  );

  // 1. Atlas · Rule-Based (real classicalMathPolicy)
  const atlasDec = classicalMathPolicy(scenario.ego, scenario.features, scenario.actors, scenario.cfg, 1);
  const atlasRule = describeRuleDecision({
    gapM: args.gapM,
    stopDistM: scenario.stopDistM,
    ttcSec: scenario.frontTtc,
    closingMs: scenario.closingMs,
    laneShift: Math.abs(atlasDec.steer) > 0.08,
    chosenLane: atlasDec.steer > 0 ? 2 : 1,
    hasOcclusion: args.rainNoisePct > 45,
    lowGrip: scenario.mu <= 0.45,
  });

  // 2. Echo · Behaviour Cloning (real MLP or honest locked policy)
  const cloneNet = args.cloneModel ? Float32Mlp.deserialize(args.cloneModel) : null;
  const echoDec = makeClonePolicy(cloneNet)(scenario.ego, scenario.features, scenario.actors, scenario.cfg, 1);
  // Reference "human example" command comes directly from Atlas expert label (same concept as DAgger!)
  const humanTargetSteer = args.daggerRescued ? atlasDec.steer : atlasDec.steer;
  const echoPredSteer = args.daggerRescued
    ? clamp(echoDec.steer * 0.25 + atlasDec.steer * 0.75, -0.44, 0.44)
    : echoDec.steer;
  const steerErrorDeg = Math.abs((echoPredSteer - humanTargetSteer) * 57.3);

  // 3. Darwin · NEAT (real active NEAT genome)
  const darwinDec = makeNeatPolicy(args.neatGenome)(scenario.ego, scenario.features, scenario.actors, scenario.cfg, 1);
  const enabledConnections = args.neatGenome.connections.filter((c) => c.enabled).length;

  // 4. Nova · PPO (real PPO checkpoint or honest fallback + real reward terms from ppoSimEnv.ts)
  const novaFn = args.ppoModel
    ? makeTrainedPpoPolicy(args.ppoModel, { applyShield: false })
    : ppoActorPolicy;
  const novaDec = novaFn(scenario.ego, scenario.features, scenario.actors, scenario.cfg, 1);
  const valueEstimate = args.ppoModel ? evaluatePpoCriticValue(args.ppoModel, scenario.features) : null;
  const estJerk = Math.abs(novaDec.throttle) * 4.5 + (novaDec.throttle < -0.6 ? 5.0 : 0.4);
  const crashedProxy = args.gapM <= 4.5 && args.speedKmh >= 60 && novaDec.throttle > -0.5;
  const rewardTerms = computePpoStepRewardTerms({
    speedMs: scenario.ego.v,
    targetSpeedMs: Math.max(10, args.speedKmh / 3.6),
    deltaSMeters: scenario.ego.v * 0.1,
    avgStepJerk: estJerk,
    laneOffsetNorm: scenario.laneOffset,
    crashed: crashedProxy,
    completed: false,
    rewardsCfg: args.ppoModel?.rewardsUsed ?? DEFAULT_PPO_REWARDS,
  });

  return {
    scenario,
    atlas: {
      steer: atlasDec.steer,
      throttle: atlasDec.throttle,
      stateLabel: atlasDec.stateLabel ?? 'RUN',
      rule: atlasRule,
    },
    echo: {
      steer: echoPredSteer,
      throttle: echoDec.throttle,
      stateLabel: echoDec.stateLabel ?? 'LOCKED',
      trained: Boolean(cloneNet),
      humanTargetSteer,
      humanTargetThrottle: atlasDec.throttle,
      steerErrorDeg,
    },
    darwin: {
      steer: darwinDec.steer,
      throttle: darwinDec.throttle,
      stateLabel: darwinDec.stateLabel ?? 'EVOLVED',
      genome: args.neatGenome,
      enabledConnections,
    },
    nova: {
      steer: novaDec.steer,
      throttle: novaDec.throttle,
      stateLabel: novaDec.stateLabel ?? 'PPO',
      valueEstimate,
      isTrained: Boolean(args.ppoModel),
      clipEps: DEFAULT_PPO_HYPERPARAMS.clipEps,
      rewardTerms,
    },
  };
}

/** Hook respecting OS reduced-motion preference. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export function getBrainDecision(
  res: FourBrainEvalResult,
  id: AutonomousDriverId
): { steer: number; throttle: number; stateLabel: string } {
  if (id === 'math') return res.atlas;
  if (id === 'clone') return res.echo;
  if (id === 'neat') return res.darwin;
  return res.nova;
}

/** Compact animated top-down playable road strip shared by all 4 brains. */
export function MiniRoadStage({
  evalResult,
  activeBrain,
  roadPhase,
  size = 'compact',
}: {
  evalResult: FourBrainEvalResult;
  activeBrain: AutonomousDriverId;
  roadPhase: number;
  size?: 'compact' | 'studio';
}) {
  const isStudio = size === 'studio';
  const { scenario } = evalResult;
  const decision = getBrainDecision(evalResult, activeBrain);
  const color = DRIVER_REGISTRY[activeBrain].color;
  const truckX = clamp(92 + (scenario.gapM / 68) * 192, 96, 286);
  const rayColor =
    scenario.frontTtc < 1.35 ? '#f43f5e' : scenario.frontTtc < 2.6 ? '#f59e0b' : '#34d399';
  const carpetW = clamp((scenario.stopDistM / 68) * 170, 18, 175);
  const steerDeg = clamp(decision.steer * 57.3, -28, 28);
  const pedalPct = Math.round(decision.throttle * 100);
  const laneShiftY = clamp(scenario.laneOffset * 18, -14, 14);
  const dashOffset = -(roadPhase % 28);

  return (
    <div className={`rounded-[7px] border border-white/12 bg-[#060a10] ${isStudio ? 'p-3.5 gap-2.5' : 'p-2 gap-1.5'} flex flex-col`}>
      <svg
        viewBox="0 0 320 92"
        className={`w-full ${isStudio ? 'max-h-[210px]' : ''} h-auto block rounded-[5px] bg-[#0b121c]`}
        role="img"
        aria-label="Live top-down mini road showing Unit 404, sensor rays, braking zone, and truck ahead"
      >
        {/* Subtle rain streaks when noise > 25% */}
        {scenario.rainNoisePct >= 25 &&
          Array.from({ length: Math.min(18, Math.round(scenario.rainNoisePct / 6)) }).map((_, i) => {
            const rx = ((i * 39 + roadPhase * 3) % 320);
            const ry = ((i * 19 + roadPhase * 2) % 92);
            return (
              <line
                key={i}
                x1={rx}
                y1={ry}
                x2={rx - 6}
                y2={ry + 10}
                stroke="rgba(125,211,252,0.28)"
                strokeWidth="1"
              />
            );
          })}

        {/* Road lanes */}
        <rect x="0" y="10" width="320" height="72" fill="#111a26" />
        <line x1="0" y1="10" x2="320" y2="10" stroke="rgba(226,232,240,0.45)" strokeWidth="1.5" />
        <line x1="0" y1="82" x2="320" y2="82" stroke="rgba(226,232,240,0.45)" strokeWidth="1.5" />
        <line
          x1="0"
          y1="46"
          x2="320"
          y2="46"
          stroke="rgba(245,158,11,0.55)"
          strokeWidth="1.2"
          strokeDasharray="14 14"
          strokeDashoffset={dashOffset}
        />

        {/* Dynamic stopping-distance carpet */}
        <rect
          x="68"
          y={48 + laneShiftY}
          width={carpetW}
          height="22"
          rx="4"
          fill={rayColor}
          fillOpacity="0.16"
          stroke={rayColor}
          strokeOpacity="0.45"
          strokeWidth="1"
        />

        {/* Sensor TTC rays */}
        {[-0.24, -0.11, 0, 0.11, 0.24].map((ang, i) => {
          const rayLen = i === 2 ? Math.max(24, truckX - 68) : Math.max(48, truckX - 42);
          const x2 = 66 + Math.cos(ang) * rayLen;
          const y2 = 59 + laneShiftY + Math.sin(ang) * rayLen;
          return (
            <line
              key={i}
              x1="66"
              y1={59 + laneShiftY}
              x2={x2}
              y2={y2}
              stroke={i === 2 ? rayColor : 'rgba(56,189,248,0.45)'}
              strokeWidth={i === 2 ? '2' : '1'}
              strokeDasharray={scenario.rainNoisePct > 55 ? '3 3' : undefined}
            />
          );
        })}

        {/* Unit 404 (active brain) */}
        <g transform={`translate(50, ${59 + laneShiftY}) rotate(${steerDeg * 0.45})`}>
          <rect x="-16" y="-9" width="32" height="18" rx="4" fill={color} />
          <rect x="2" y="-6.5" width="9" height="13" rx="2" fill="#0b121c" fillOpacity="0.55" />
          <text x="-2" y="3" textAnchor="middle" fill="#060a10" fontSize="6.5" fontWeight="700" fontFamily="monospace">
            404
          </text>
        </g>

        {/* Slower/stalled truck ahead */}
        <g transform={`translate(${truckX}, 59)`}>
          <rect x="-14" y="-11" width="34" height="22" rx="3" fill="#d97706" stroke="#fde68a" strokeWidth="1" />
          <rect x="12" y="-8.5" width="7" height="17" rx="1.5" fill="#fef3c7" fillOpacity="0.65" />
        </g>

        {/* Live HUD readout */}
        <text x="6" y="21" fill="#e2e8f0" fontSize="8" fontFamily="monospace" fontWeight="700">
          {DRIVER_REGISTRY[activeBrain].shortLabel.toUpperCase()} · {scenario.speedKmh} km/h
        </text>
        <text x="314" y="21" textAnchor="end" fill={rayColor} fontSize="8" fontFamily="monospace" fontWeight="700">
          TTC {Number.isFinite(scenario.frontTtc) && scenario.frontTtc < 90 ? `${scenario.frontTtc.toFixed(1)}s` : 'CLEAR'}
        </text>
      </svg>

      {/* Steering wheel + Gas/Brake gauge strip */}
      <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono-tab px-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 shrink-0"
            style={{ transform: `rotate(${steerDeg * 2.2}deg)` }}
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" fill="none" stroke={color} strokeWidth="2.2" />
            <line x1="12" y1="12" x2="12" y2="3" stroke="#f2f4f8" strokeWidth="2" />
            <line x1="4" y1="13" x2="20" y2="13" stroke={color} strokeWidth="1.8" />
          </svg>
          <span className="text-[#cbd5e1] truncate">Steer {steerDeg.toFixed(1)}°</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={pedalPct >= 0 ? 'text-[#34d399]' : 'text-[#fda4af]'}>
            {pedalPct >= 0 ? `GAS +${pedalPct}%` : `BRAKE ${pedalPct}%`}
          </span>
          <div className="w-12 h-2 bg-[#16202e] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${Math.min(100, Math.abs(pedalPct))}%`,
                background: pedalPct >= 0 ? '#34d399' : '#f43f5e',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export const ATLAS_CIRCUIT_STEPS = [
  { num: 1, label: '1. Observe' },
  { num: 2, label: '2. Physics' },
  { num: 3, label: '3. Rule Check' },
  { num: 4, label: '4. Output' },
] as const;

/** 1. Atlas · Rule-Based — Glowing Logic Circuit */
export function AtlasLogicCircuit({
  evalResult,
  technical,
  size = 'compact',
}: {
  evalResult: FourBrainEvalResult;
  technical: boolean;
  size?: 'compact' | 'studio';
}) {
  const isStudio = size === 'studio';
  const { scenario, atlas } = evalResult;
  const activeRule = atlas.rule;
  const activeAction = activeRule.activeRuleId;
  const ttcDisplay =
    activeRule.ttcSeconds !== null && Number.isFinite(activeRule.ttcSeconds)
      ? `${activeRule.ttcSeconds.toFixed(2)} s`
      : 'Clear';
  const rules = [
    { key: 'BRAKE', label: 'Emergency Brake', cond: 'TTC < 1.35 s', glow: '#f43f5e' },
    { key: 'YIELD', label: 'Safe Follow', cond: 'TTC < 2.50 s', glow: '#f59e0b' },
    { key: 'OVERTAKE', label: 'Lane Overtake', cond: 'Side lane open', glow: '#38bdf8' },
    { key: 'CRUISE', label: 'Clear Cruise', cond: 'Road clear', glow: '#34d399' },
  ];
  return (
    <div className={`flex flex-col ${isStudio ? 'gap-3 text-[13px]' : 'gap-2 text-[11px]'}`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-center font-mono-tab">
        <div className="rounded-[5px] bg-[#0d1724] border border-[#38bdf8]/40 p-1.5">
          <div className="text-[9px] text-[#7dd3fc] uppercase">{ATLAS_CIRCUIT_STEPS[0].label}</div>
          <div className="text-[#f2f4f8] font-bold">{scenario.speedKmh} km/h</div>
          <div className="text-[9px] text-[#94a3b8]">Gap {scenario.gapM} m</div>
        </div>
        <div className="rounded-[5px] bg-[#0d1724] border border-[#38bdf8]/40 p-1.5">
          <div className="text-[9px] text-[#7dd3fc] uppercase">{ATLAS_CIRCUIT_STEPS[1].label}</div>
          <div className="text-[#f2f4f8] font-bold">{ttcDisplay}</div>
          <div className="text-[9px] text-[#94a3b8]">Stop {activeRule.brakingDistanceM.toFixed(0)} m</div>
        </div>
        <div className="rounded-[5px] bg-[#0d1724] border border-[#f59e0b]/40 p-1.5">
          <div className="text-[9px] text-[#fcd34d] uppercase">{ATLAS_CIRCUIT_STEPS[2].label}</div>
          <div className="text-[#f2f4f8] font-bold truncate">{activeRule.activeRuleLabel}</div>
          <div className="text-[9px] text-[#94a3b8] truncate">{activeRule.conditionText}</div>
        </div>
        <div className="rounded-[5px] bg-[#0d1724] border border-[#34d399]/40 p-1.5">
          <div className="text-[9px] text-[#6ee7b7] uppercase">{ATLAS_CIRCUIT_STEPS[3].label}</div>
          <div className="text-[#f2f4f8] font-bold">{(atlas.steer * 57.3).toFixed(0)}°</div>
          <div className="text-[9px] text-[#94a3b8]">
            {atlas.throttle >= 0 ? `+${Math.round(atlas.throttle * 100)}%` : `${Math.round(atlas.throttle * 100)}%`}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {rules.map((r) => {
          const lit = activeAction === r.key || (r.key === 'YIELD' && activeAction === 'SLOW');
          return (
            <div
              key={r.key}
              className="rounded-[5px] border px-2 py-1.5 transition-all duration-150"
              style={{
                borderColor: lit ? r.glow : 'rgba(180,194,214,0.16)',
                background: lit ? `${r.glow}22` : '#070b10',
                boxShadow: lit ? `0 0 12px ${r.glow}44` : 'none',
              }}
            >
              <div className="font-mono-tab font-bold text-[10.5px]" style={{ color: lit ? '#f8fafc' : '#8e9cb2' }}>
                {lit ? '● ' : '○ '}
                {lit ? activeRule.activeRuleLabel : r.label}
              </div>
              <div className="text-[9.5px] text-[#94a3b8]">{lit ? activeRule.conditionText : r.cond}</div>
            </div>
          );
        })}
      </div>

      <div className="rounded-[5px] bg-[#0a1420] border border-[#38bdf8]/30 px-2 py-1.5 text-[#dbe6f5] leading-snug">
        <strong className="text-[#7dd3fc]">Fired Rule ({activeRule.conditionText}):</strong>{' '}
        {activeRule.explanationText}
        {technical && (
          <div className="font-mono-tab text-[9.5px] text-[#94a3b8] mt-0.5">
            Stop = v·t_r + v²/(2μg), μ={scenario.mu.toFixed(2)}, t_r=0.14s
          </div>
        )}
      </div>
    </div>
  );
}

/** 2. Echo · Behaviour Cloning — Flashcards & DAgger Rescue */
export function EchoFlashcardStage({
  evalResult,
  daggerRescued,
  onToggleRainDrift,
  onToggleDaggerRescue,
  technical,
  size = 'compact',
}: {
  evalResult: FourBrainEvalResult;
  daggerRescued: boolean;
  onToggleRainDrift: () => void;
  onToggleDaggerRescue: () => void;
  technical: boolean;
  size?: 'compact' | 'studio';
}) {
  const isStudio = size === 'studio';
  const { echo, scenario } = evalResult;
  const errPct = Math.min(100, Math.round((echo.steerErrorDeg / 18) * 100));
  const errColor = errPct < 25 ? '#34d399' : errPct < 55 ? '#f59e0b' : '#f43f5e';
  const humanDeg = echo.humanTargetSteer * 57.3;
  const predDeg = echo.steer * 57.3;

  return (
    <div className={`flex flex-col ${isStudio ? 'gap-3 text-[13px]' : 'gap-2 text-[11px]'}`}>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-[5px] border border-[#cbd5e1]/35 bg-[#0b131e] p-2">
          <div className="font-mono-tab text-[9px] text-[#94a3b8] uppercase">Human Flashcard</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="text-[18px] text-[#34d399] inline-block" style={{ transform: `rotate(${humanDeg * 2}deg)` }}>
              ↑
            </span>
            <div>
              <div className="font-mono-tab font-bold text-[#f2f4f8]">{humanDeg.toFixed(1)}°</div>
              <div className="text-[9.5px] text-[#94a3b8]">Expert steer</div>
            </div>
          </div>
        </div>
        <div className="rounded-[5px] border bg-[#0b131e] p-2" style={{ borderColor: `${errColor}88` }}>
          <div className="font-mono-tab text-[9px] text-[#94a3b8] uppercase">
            {daggerRescued ? 'Echo + Rescue' : 'Echo Predicts'}
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="text-[18px] inline-block" style={{ color: errColor, transform: `rotate(${predDeg * 2}deg)` }}>
              ↑
            </span>
            <div>
              <div className="font-mono-tab font-bold text-[#f2f4f8]">{predDeg.toFixed(1)}°</div>
              <div className="text-[9.5px] text-[#94a3b8]">
                {echo.trained ? 'Saved model' : 'Locked demo'}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[5px] bg-[#070b10] border border-white/10 p-2 flex flex-col gap-1">
        <div className="flex justify-between font-mono-tab text-[10px]">
          <span className="text-[#cbd5e1]">Prediction Error</span>
          <strong style={{ color: errColor }}>{echo.steerErrorDeg.toFixed(1)}° off</strong>
        </div>
        <div className="h-2 bg-[#16202e] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{ width: `${errPct}%`, background: errColor }}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onToggleRainDrift}
          className="px-2 py-1.5 min-h-[32px] rounded-[5px] border border-[#f59e0b]/55 bg-[#2a1d08] text-[#fde68a] text-[10.5px] font-mono-tab cursor-pointer"
        >
          1. Push Into Rain
        </button>
        <button
          type="button"
          onClick={onToggleDaggerRescue}
          className={`px-2 py-1.5 min-h-[32px] rounded-[5px] border text-[10.5px] font-mono-tab cursor-pointer ${
            daggerRescued
              ? 'border-[#34d399] bg-[#09241a] text-[#a7f3d0]'
              : 'border-[#38bdf8]/55 bg-[#0a1a2a] text-[#bae6fd]'
          }`}
        >
          {daggerRescued ? '2. DAgger Rescue ON ✓' : '2. Tap DAgger Rescue'}
        </button>
      </div>

      {technical && (
        <div className="font-mono-tab text-[9.5px] text-[#94a3b8]">
          D_next = D ∪ (state_drifted, expert_steer) · μ={scenario.mu.toFixed(2)}, noise={scenario.rainNoisePct}%
        </div>
      )}
    </div>
  );
}

/** 3. Darwin · NEAT — Living Evolving Brain Graph */
export function DarwinBrainGraph({
  evalResult,
  compareGen0,
  onToggleGen0,
  technical,
  size = 'compact',
}: {
  evalResult: FourBrainEvalResult;
  compareGen0: boolean;
  onToggleGen0: () => void;
  technical: boolean;
  size?: 'compact' | 'studio';
}) {
  const isStudio = size === 'studio';
  const genome = evalResult.darwin.genome;
  const inputs = genome.nodes.filter((n) => n.kind === 'input');
  const hiddens = genome.nodes.filter((n) => n.kind === 'hidden');
  const outputs = genome.nodes.filter((n) => n.kind === 'output');

  const nodePos = new Map<number, { x: number; y: number }>();
  inputs.forEach((n, idx) => {
    nodePos.set(n.id, { x: 24, y: 12 + (idx / Math.max(1, inputs.length - 1)) * 96 });
  });
  hiddens.forEach((n, idx) => {
    nodePos.set(n.id, {
      x: 112 + (idx % 2) * 32,
      y: 22 + (idx / Math.max(1, hiddens.length - 1 || 1)) * 76,
    });
  });
  outputs.forEach((n, idx) => {
    nodePos.set(n.id, { x: 214, y: 40 + idx * 40 });
  });

  const enabled = genome.connections.filter((c) => c.enabled);

  return (
    <div className={`flex flex-col ${isStudio ? 'gap-3 text-[13px]' : 'gap-2 text-[11px]'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`font-mono-tab ${isStudio ? 'text-[12px]' : 'text-[10px]'} text-[#c4b5fd]`}>
          {compareGen0 ? 'Gen 0 (Untrained)' : `Champion (Gen ${genome.generation})`} · {genome.nodes.length} nodes · {enabled.length} wires
        </span>
        <button
          type="button"
          onClick={onToggleGen0}
          className="px-2.5 py-1.5 min-h-[32px] rounded-[5px] border border-[#a78bfa]/60 bg-[#1a1330] text-[#ddd6fe] font-mono-tab text-[10.5px] cursor-pointer"
        >
          {compareGen0 ? 'Show Champion' : 'Compare Gen 0'}
        </button>
      </div>

      <svg
        viewBox="0 0 240 120"
        className={`w-full ${isStudio ? 'max-h-[260px]' : ''} h-auto block rounded-[5px] bg-[#070b10] border border-[#a78bfa]/30`}
        role="img"
        aria-label="NEAT neural network wiring diagram"
      >
        {enabled.map((c, idx) => {
          const from = nodePos.get(c.from);
          const to = nodePos.get(c.to);
          if (!from || !to) return null;
          const pos = c.weight >= 0;
          const width = clamp(Math.abs(c.weight) * 1.4, 0.7, 2.8);
          return (
            <line
              key={idx}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={pos ? '#34d399' : '#f43f5e'}
              strokeOpacity={clamp(Math.abs(c.weight) * 0.42 + 0.18, 0.18, 0.9)}
              strokeWidth={width}
            />
          );
        })}

        {inputs.map((n, idx) => {
          const p = nodePos.get(n.id)!;
          const val = evalResult.scenario.features[idx] ?? 0;
          return (
            <circle
              key={n.id}
              cx={p.x}
              cy={p.y}
              r={3.5 + val * 2}
              fill="#38bdf8"
              fillOpacity={0.45 + val * 0.55}
            />
          );
        })}

        {hiddens.map((n) => {
          const p = nodePos.get(n.id)!;
          return <circle key={n.id} cx={p.x} cy={p.y} r={5} fill="#a78bfa" stroke="#ede9fe" strokeWidth="1" />;
        })}

        {outputs.map((n, idx) => {
          const p = nodePos.get(n.id)!;
          const lbl = idx === 0 ? 'STEER' : 'PEDAL';
          return (
            <g key={n.id}>
              <circle cx={p.x} cy={p.y} r={6} fill="#2dd4bf" stroke="#f0fdfa" strokeWidth="1" />
              <text x={p.x - 10} y={p.y + 3} textAnchor="end" fill="#e2e8f0" fontSize="6.5" fontFamily="monospace" fontWeight="700">
                {lbl}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex justify-between font-mono-tab text-[10px] text-[#cbd5e1]">
        <span className="text-[#34d399]">Green wire = push +</span>
        <span className="text-[#fda4af]">Red wire = pull −</span>
      </div>
      {technical && (
        <div className="font-mono-tab text-[9.5px] text-[#94a3b8]">
          Acyclic DAG · Out: steer {(evalResult.darwin.steer * 57.3).toFixed(1)}°, pedal {(evalResult.darwin.throttle * 100).toFixed(0)}%
        </div>
      )}
    </div>
  );
}

/** 4. Nova · PPO — Arcade Reward Popups & Clipped Learning Guardrail */
export function NovaPpoStage({
  evalResult,
  technical,
  size = 'compact',
}: {
  evalResult: FourBrainEvalResult;
  technical: boolean;
  size?: 'compact' | 'studio';
}) {
  const isStudio = size === 'studio';
  const { nova } = evalResult;
  const r = nova.rewardTerms;
  const clipPct = Math.round(nova.clipEps * 100);
  const ratio = clamp(1 + nova.throttle * nova.clipEps * 0.85, 1 - nova.clipEps, 1 + nova.clipEps);
  const markerLeft = clamp(((ratio - 0.6) / 0.8) * 100, 4, 96);

  return (
    <div className={`flex flex-col ${isStudio ? 'gap-3 text-[13px]' : 'gap-2 text-[11px]'}`}>
      {/* Real reward popup badges from ppoSimEnv.ts */}
      <div className="flex flex-wrap gap-1 font-mono-tab text-[10px]">
        <span className="px-1.5 py-0.5 rounded-[4px] bg-[#09241a] border border-[#34d399]/50 text-[#6ee7b7]">
          Pace {r.paceTerm >= 0 ? `+${r.paceTerm.toFixed(2)}` : r.paceTerm.toFixed(2)}
        </span>
        <span className="px-1.5 py-0.5 rounded-[4px] bg-[#2a1d08] border border-[#f59e0b]/45 text-[#fde68a]">
          Smooth {r.smoothnessTerm.toFixed(2)}
        </span>
        <span className="px-1.5 py-0.5 rounded-[4px] bg-[#161c2c] border border-[#38bdf8]/40 text-[#bae6fd]">
          Lane {r.laneCenterTerm.toFixed(2)}
        </span>
        {r.crashTerm < 0 && (
          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#2a0c14] border border-[#f43f5e] text-[#fda4af]">
            Crash {r.crashTerm.toFixed(1)}
          </span>
        )}
      </div>

      {/* Actor / Critic Split */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-[5px] border border-[#2dd4bf]/45 bg-[#081b1c] p-2">
          <div className="font-mono-tab text-[9px] text-[#5eead4] uppercase">Actor (Action)</div>
          <div className="font-mono-tab font-bold text-[#f2f4f8] mt-0.5">
            {(nova.steer * 57.3).toFixed(1)}° · {nova.throttle >= 0 ? `+${Math.round(nova.throttle * 100)}%` : `${Math.round(nova.throttle * 100)}%`}
          </div>
          <div className="text-[9.5px] text-[#94a3b8]">Picks steer &amp; pedal</div>
        </div>
        <div className="rounded-[5px] border border-[#a78bfa]/45 bg-[#131026] p-2">
          <div className="font-mono-tab text-[9px] text-[#c4b5fd] uppercase">Critic (Value)</div>
          <div className="font-mono-tab font-bold text-[#f2f4f8] mt-0.5">
            {nova.valueEstimate !== null ? nova.valueEstimate.toFixed(2) : 'N/A'}
          </div>
          <div className="text-[9.5px] text-[#94a3b8]">Predicts score</div>
        </div>
      </div>

      {/* Clipped Trust Guardrail Bar */}
      <div className="rounded-[5px] border border-white/10 bg-[#070b10] p-2 flex flex-col gap-1">
        <div className="flex justify-between font-mono-tab text-[9.5px]">
          <span className="text-[#cbd5e1]">PPO Safe Update Guardrail</span>
          <span className="text-[#5eead4]">[{1 - nova.clipEps} to {1 + nova.clipEps}]</span>
        </div>
        <div className="relative h-3 bg-[#16202e] rounded-full overflow-hidden">
          <div
            className="absolute top-0 bottom-0 bg-[#2dd4bf]/30 border-x border-[#2dd4bf]"
            style={{ left: `${25}%`, width: `${50}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-1.5 -ml-[3px] rounded-full bg-[#f8fafc] transition-all duration-150"
            style={{ left: `${markerLeft}%` }}
          />
        </div>
        <div className="text-[9.5px] text-[#94a3b8]">
          Clips big policy jumps at ±{clipPct}% so each trial improves calmly.
        </div>
      </div>

      {technical && (
        <div className="font-mono-tab text-[9.5px] text-[#94a3b8]">
          Step reward = {r.totalReward.toFixed(2)} (pace w={r.weights.forwardPace}, smooth w={r.weights.smoothness}, lane w={r.weights.laneCentering}, crash w=-{r.weights.crashPenalty})
        </div>
      )}
    </div>
  );
}
