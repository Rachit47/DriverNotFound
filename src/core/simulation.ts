import {
  buildCollisionEvent,
  buildMissionPassedEvent,
  buildOffRoadEvent,
  type SimulationEvent,
} from './events.ts';
import { getDriverLabel } from './driverRegistry.ts';
import {
  FIXED_DT,
  clamp,
  computeMinPathTtc,
  computePathTtc,
  stepBicycleVehicle,
  wrapAngle,
} from './physics.ts';
import { Mulberry32 } from './prng.ts';
import { Quadtree } from './quadtree.ts';
import {
  CORRIDORS,
  frenetToWorld,
  getLaneCenters,
  getRoadHalfWidth,
  sampleRoad,
  worldToFrenetOffset,
} from './roadSpline.ts';
import { WEATHER_META } from './scenarios.ts';
import { isPointOccludedByCircle } from './sensorsKalman.ts';
import { PerceptionFusionTracker } from './perception/fusionTracker.ts';
import { buildObservationV1 } from './perception/observationAdapter.ts';
import { sampleSensorSuite } from './perception/sensors.ts';
import { buildWorldModelSnapshot, type WorldModelSnapshot } from './perception/worldModel.ts';
import { computeIdmAccel, evaluateMobil } from './trafficIdmMobil.ts';
import type {
  ActorKind,
  ChaosKind,
  PolicyId,
  SimConfig,
  SimControlInput,
  SimSnapshot,
  TrafficActor,
  VehicleState,
} from './types.ts';

export type PolicyDecisionFn = (
  ego: VehicleState,
  features: Float32Array,
  actors: readonly TrafficActor[],
  config: SimConfig,
  simTimeSec: number
) => {
  steer: number;
  throttle: number;
  stateLabel?: string;
  shieldActive?: boolean;
  mrmActive?: boolean;
  counterfactual?: string;
  saliency?: number[];
};

const RAY_ANGLES = [-0.62, -0.38, -0.19, -0.08, 0, 0.08, 0.19, 0.38, 0.62];
const RAY_MAX_DIST = 68;

/** Create a clean initial vehicle state at the start of a corridor. */
function makeVehicle(policy: PolicyId, corridorId: SimConfig['corridorId'], laneIndex: number): VehicleState {
  const lanes = getLaneCenters(corridorId);
  const d = lanes[Math.min(lanes.length - 1, Math.max(0, laneIndex))];
  const pose = frenetToWorld(corridorId, 10, d);
  const baseMu = CORRIDORS[corridorId].baseMu;
  return {
    id: `ego-${policy}`,
    policy,
    s: 10,
    d,
    x: pose.x,
    y: pose.y,
    yaw: pose.yaw,
    v: 14,
    delta: 0,
    aLong: 0,
    aLat: 0,
    jerk: 0,
    prevALong: 0,
    wheelbase: 2.7,
    width: 1.9,
    length: 4.5,
    mu: baseMu,
    slipping: false,
    crashed: false,
    finished: false,
    distance: 0,
    minTtc: 99,
    maxJerk: 0,
    jerkSqSum: 0,
    normalJerkSqSum: 0,
    normalJerkTicks: 0,
    maxNormalJerk: 0,
    emergencyJerkSqSum: 0,
    emergencyJerkTicks: 0,
    maxEmergencyJerk: 0,
    ticks: 0,
    throttle: 0,
    stateLabel: 'CRUISE',
    rayDists: RAY_ANGLES.map(() => 1),
    rayAngles: [...RAY_ANGLES],
    rayTtc: RAY_ANGLES.map(() => 99),
    frontTtc: 99,
    shieldActive: false,
    mrmActive: false,
    score: 0,
    saliency: [0.1, 0.1, 0.1, 0.1, 0.25, 0.1, 0.1, 0.08, 0.07],
    counterfactual: 'Clear corridor ahead — cruising on target centerline.',
    latencyMs: { perception: 1.1, fusion: 0.4, planning: 0.8, control: 0.2 },
    skidTrail: [],
  };
}

/**
 * Deterministic multi-actor highway simulation engine.
 * Zero Math.random(), zero DOM/React imports.
 */
export class HighwaySimulation {
  readonly config: SimConfig;
  private rng: Mulberry32;
  private noiseRng: Mulberry32;
  tick = 0;
  timeSec = 0;
  egos: VehicleState[] = [];
  actors: TrafficActor[] = [];
  events: SimulationEvent[] = [];
  chaosEventsFired = 0;
  private quadtree: Quadtree<{ id: string; x: number; y: number; radius: number; actor: TrafficActor }>;
  private quadCenterX = 0;
  private policyFnMap: Partial<Record<PolicyId, PolicyDecisionFn>> = {};
  private actorSeq = 0;
  private eventSeq = 0;
  private lastSkidTick: Record<string, number> = {};
  private lastAvoidTick: Record<string, number> = {};
  private lastBrakeTick: Record<string, number> = {};
  private wasSlipping: Record<string, boolean> = {};
  private tightTtcSeen: Record<string, boolean> = {};
  private fusionTracker = new PerceptionFusionTracker();
  private lastWorldModel: WorldModelSnapshot | undefined = undefined;
  private perceptionRng: Mulberry32;

  constructor(config: SimConfig, policyFns?: Partial<Record<PolicyId, PolicyDecisionFn>>) {
    this.config = config;
    this.rng = new Mulberry32(config.seed);
    this.noiseRng = this.rng.fork(0x55aa1234);
    this.perceptionRng = this.rng.fork(0x99bb4321);
    if (policyFns) this.policyFnMap = policyFns;
    const span = Math.max(800, config.durationMeters + 300);
    this.quadCenterX = span * 0.5;
    this.quadtree = new Quadtree({ x: this.quadCenterX, y: 0, halfW: span, halfH: 220 });
    this.reset();
  }

  setPolicyFn(id: PolicyId, fn: PolicyDecisionFn): void {
    this.policyFnMap[id] = fn;
  }

  reset(): void {
    this.rng = new Mulberry32(this.config.seed);
    this.noiseRng = this.rng.fork(0x55aa1234);
    this.perceptionRng = this.rng.fork(0x99bb4321);
    this.fusionTracker.reset();
    this.lastWorldModel = undefined;
    this.tick = 0;
    this.timeSec = 0;
    this.chaosEventsFired = 0;
    this.actorSeq = 0;
    const laneCount = CORRIDORS[this.config.corridorId].lanes;
    const baseLane = Math.min(laneCount - 1, Math.floor(laneCount / 2));
    this.egos = this.config.activePolicies.map((p, idx) => {
      if (this.config.activePolicies.length === 1) {
        return makeVehicle(p, this.config.corridorId, baseLane);
      }
      const laneIdx = Math.min(laneCount - 1, idx % laneCount);
      const v = makeVehicle(p, this.config.corridorId, laneIdx);
      const row = Math.floor(idx / laneCount);
      const staggerM = this.config.raceMode === 'shared' ? idx * 14 : row * 9;
      if (staggerM > 0) {
        v.s += staggerM;
        const pose = frenetToWorld(this.config.corridorId, v.s, v.d);
        v.x = pose.x;
        v.y = pose.y;
        v.yaw = pose.yaw;
      }
      return v;
    });
    this.actors = [];
    this.events = [];
    this.eventSeq = 0;
    this.lastSkidTick = {};
    this.lastAvoidTick = {};
    this.lastBrakeTick = {};
    this.wasSlipping = {};
    this.tightTtcSeen = {};
    this.spawnInitialTraffic();
    this.rebuildQuadtree();
  }

  private getBaseMu(): number {
    return clamp(CORRIDORS[this.config.corridorId].baseMu * WEATHER_META[this.config.weather].muFactor, 0.34, 1.0);
  }

  private spawnActor(kind: ActorKind, s: number, lane: number, speedMs: number): TrafficActor {
    const lanes = getLaneCenters(this.config.corridorId);
    const lIdx = clamp(Math.round(lane), 0, lanes.length - 1);
    const d = lanes[lIdx];
    const pose = frenetToWorld(this.config.corridorId, s, d);
    const isWrongWay = kind === 'wrong-way-scooter';
    const spec: Record<ActorKind, { w: number; l: number; h: number; occ: boolean; solid: boolean; color: string; mu?: number }> = {
      sedan: { w: 1.9, l: 4.5, h: 1.5, occ: false, solid: true, color: '#64748b' },
      bus: { w: 2.55, l: 10.6, h: 3.4, occ: true, solid: true, color: '#475569' },
      auto: { w: 1.35, l: 2.8, h: 1.75, occ: false, solid: true, color: '#f59e0b' },
      scooter: { w: 0.85, l: 2.0, h: 1.35, occ: false, solid: true, color: '#94a3b8' },
      'truck-stalled': { w: 2.45, l: 7.4, h: 3.1, occ: true, solid: true, color: '#f43f5e' },
      'wrong-way-scooter': { w: 0.9, l: 2.0, h: 1.35, occ: false, solid: true, color: '#f43f5e' },
      cone: { w: 0.75, l: 0.75, h: 0.9, occ: false, solid: true, color: '#f59e0b' },
      puddle: { w: 3.4, l: 12.0, h: 0.02, occ: false, solid: false, color: '#38bdf8', mu: 0.38 },
      cow: { w: 1.5, l: 2.6, h: 1.45, occ: false, solid: true, color: '#f3ece0' },
    };
    const sp = spec[kind];
    return {
      id: `act-${++this.actorSeq}`,
      kind,
      s,
      d,
      x: pose.x,
      y: pose.y,
      yaw: isWrongWay ? wrapAngle(pose.yaw + Math.PI) : pose.yaw,
      v: speedMs,
      targetSpeed: speedMs,
      lane: lIdx,
      width: sp.w,
      length: sp.l,
      height: sp.h,
      vd: 0,
      occludes: sp.occ,
      solid: sp.solid,
      muOverride: sp.mu,
      obsX: pose.x,
      obsY: pose.y,
      estX: pose.x,
      estY: pose.y,
      estVx: Math.cos(pose.yaw) * speedMs,
      estVy: Math.sin(pose.yaw) * speedMs,
      occluded: false,
      color: sp.color,
      politeness: kind === 'auto' ? this.rng.range(0.05, 0.25) : kind === 'bus' ? this.rng.range(0.55, 0.85) : this.rng.range(0.28, 0.65),
      headwayT: kind === 'auto' ? this.rng.range(0.95, 1.25) : kind === 'bus' ? this.rng.range(1.6, 2.0) : this.rng.range(1.15, 1.65),
      laneChangeCooldown: 120,
      targetLane: lIdx,
    };
  }

  private pickCityActor(): { kind: ActorKind; speed: number } {
    const cid = this.config.corridorId;
    const roll = this.rng.next();
    const chaos = this.config.chaosRate;

    if (cid === 'bengaluru-orr') {
      if (roll < 0.24) return { kind: 'bus', speed: this.rng.range(7, 11) };
      if (roll < 0.48) return { kind: 'auto', speed: this.rng.range(6.5, 10.5) };
      if (roll < 0.64) return { kind: 'scooter', speed: this.rng.range(9, 14) };
      if (roll < 0.64 + chaos * 0.22 && this.config.weather !== 'dry') return { kind: 'puddle', speed: 0 };
      if (roll < 0.64 + chaos * 0.36) return { kind: 'truck-stalled', speed: 0 };
      return { kind: 'sedan', speed: this.rng.range(9, 14) };
    }

    if (cid === 'mumbai-sea-link') {
      if (roll < 0.16) return { kind: 'puddle', speed: 0 };
      if (roll < 0.30) return { kind: 'bus', speed: this.rng.range(9, 13) };
      if (roll < 0.46) return { kind: 'auto', speed: this.rng.range(8, 12) };
      if (roll < 0.46 + chaos * 0.22) return { kind: 'truck-stalled', speed: 0 };
      return { kind: 'sedan', speed: this.rng.range(11, 17.5) };
    }

    if (cid === 'agra-lucknow') {
      if (roll < 0.12) return { kind: 'bus', speed: this.rng.range(11, 15) };
      if (roll < 0.12 + chaos * 0.42) return { kind: 'truck-stalled', speed: 0 };
      if (roll < 0.28 + chaos * 0.3) return { kind: 'scooter', speed: this.rng.range(10, 14) };
      return { kind: 'sedan', speed: this.rng.range(14, 21) };
    }

    if (cid === 'sector-09') {
      if (roll < 0.22) return { kind: 'cone', speed: 0 };
      if (roll < 0.38) return { kind: 'auto', speed: this.rng.range(7.5, 11.5) };
      if (roll < 0.38 + chaos * 0.26) return { kind: 'truck-stalled', speed: 0 };
      if (roll < 0.56 + chaos * 0.2) return { kind: 'wrong-way-scooter', speed: -8.0 };
      return { kind: 'sedan', speed: this.rng.range(10, 15.5) };
    }

    if (cid === 'indore-corridor') {
      if (roll < 0.16) return { kind: 'auto', speed: this.rng.range(8, 12) };
      if (roll < 0.30) return { kind: 'scooter', speed: this.rng.range(10, 15) };
      if (roll < 0.42) return { kind: 'bus', speed: this.rng.range(9, 13) };
      if (roll < 0.42 + chaos * 0.18) return { kind: 'cone', speed: 0 };
      return { kind: 'sedan', speed: this.rng.range(11, 16) };
    }

    // Default / Hyderabad ORR / NH-909
    if (roll < 0.14) return { kind: 'bus', speed: this.rng.range(8, 12) };
    if (roll < 0.30) return { kind: 'auto', speed: this.rng.range(7, 11) };
    if (roll < 0.40) return { kind: 'scooter', speed: this.rng.range(11, 16) };
    if (roll < 0.40 + chaos * 0.25) return { kind: 'truck-stalled', speed: 0 };
    if (roll < 0.40 + chaos * 0.42 && this.config.weather !== 'dry') return { kind: 'puddle', speed: 0 };
    if (roll < 0.40 + chaos * 0.56) return { kind: 'wrong-way-scooter', speed: -8.5 };
    return { kind: 'sedan', speed: this.rng.range(10, 17) };
  }

  private spawnInitialTraffic(): void {
    const corridor = CORRIDORS[this.config.corridorId];
    const maxEgoS = this.egos.reduce((m, e) => Math.max(m, e.s), 10);
    const startClearS = Math.max(56, maxEgoS + 38);
    const span = this.config.endless ? Math.max(420, this.config.durationMeters) : this.config.durationMeters;
    const spacing = Math.max(22, (span - startClearS) / Math.max(4, this.config.trafficCount));
    for (let i = 0; i < this.config.trafficCount; i++) {
      const s = startClearS + i * spacing + this.rng.range(-6, 12);
      const lane = this.rng.int(0, corridor.lanes - 1);
      const picked = this.pickCityActor();
      this.actors.push(this.spawnActor(picked.kind, s, lane, picked.speed));
    }
    // Guarantee wet puddles on monsoon/wet corridors
    if (this.config.weather === 'monsoon' || this.config.weather === 'wet') {
      this.actors.push(this.spawnActor('puddle', 155, Math.min(corridor.lanes - 1, 1), 0));
      this.actors.push(this.spawnActor('puddle', 310, Math.min(corridor.lanes - 1, 2), 0));
    }
  }

  /** Inject a live Red-Team chaos event ahead of the leading vehicle. */
  injectChaos(kind: ChaosKind, targetS?: number, targetLane?: number): TrafficActor {
    const leadS = this.egos.reduce((m, e) => Math.max(m, e.s), 10);
    const lanes = CORRIDORS[this.config.corridorId].lanes;
    const s = targetS ?? leadS + 46;
    const lane = targetLane ?? this.rng.int(0, lanes - 1);
    let actor: TrafficActor;
    if (kind === 'stalled-car') {
      actor = this.spawnActor('truck-stalled', s, lane, 0);
    } else if (kind === 'auto-cutin') {
      actor = this.spawnActor('auto', Math.max(leadS + 26, s - 12), Math.max(0, lane), 8.5);
      actor.cutInTriggered = true;
      actor.vd = lane > 1 ? -1.9 : 1.9;
    } else if (kind === 'wrong-way') {
      actor = this.spawnActor('wrong-way-scooter', s + 18, lane, -9.5);
    } else if (kind === 'puddle') {
      actor = this.spawnActor('puddle', s - 4, lane, 0);
    } else {
      actor = this.spawnActor('cone', s - 8, lane, 0);
    }
    this.actors.push(actor);
    this.chaosEventsFired++;
    return actor;
  }

  private rebuildQuadtree(): void {
    const activeEgos = this.egos.filter((e) => !e.crashed);
    if (activeEgos.length > 0) {
      const leadS = activeEgos.reduce((m, e) => Math.max(m, e.s), 10);
      if (Math.abs(leadS - this.quadCenterX) > 260) {
        this.quadCenterX = leadS + 220;
        const halfW = Math.max(850, this.config.durationMeters + 350);
        this.quadtree = new Quadtree({ x: this.quadCenterX, y: 0, halfW, halfH: 220 });
      }
    }
    this.quadtree.clear();
    for (const a of this.actors) {
      if (!a.solid) continue;
      this.quadtree.insert({
        id: a.id,
        x: a.x,
        y: a.y,
        radius: Math.max(a.width, a.length) * 0.45,
        actor: a,
      });
    }
  }

  private recycleEndlessTraffic(): void {
    if (!this.config.endless) return;
    const activeEgos = this.egos.filter((e) => !e.crashed);
    if (activeEgos.length === 0) return;
    const minS = activeEgos.reduce((m, e) => Math.min(m, e.s), Infinity);
    const maxS = activeEgos.reduce((m, e) => Math.max(m, e.s), -Infinity);
    const corridor = CORRIDORS[this.config.corridorId];
    const lanes = getLaneCenters(this.config.corridorId);
    let farthestS = this.actors.reduce((m, a) => Math.max(m, a.s), maxS + 80);

    for (const a of this.actors) {
      if (a.s < minS - 55) {
        const picked = this.pickCityActor();
        const lane = this.rng.int(0, corridor.lanes - 1);
        const gap = this.rng.range(24, 52);
        const newS = Math.max(maxS + 115, farthestS + gap);
        farthestS = newS;
        const d = lanes[lane];
        const pose = frenetToWorld(this.config.corridorId, newS, d);
        const isWrongWay = picked.kind === 'wrong-way-scooter';
        const specW: Record<ActorKind, { w: number; l: number; h: number; occ: boolean; solid: boolean; color: string; mu?: number }> = {
          sedan: { w: 1.9, l: 4.5, h: 1.5, occ: false, solid: true, color: '#64748b' },
          bus: { w: 2.55, l: 10.6, h: 3.4, occ: true, solid: true, color: '#475569' },
          auto: { w: 1.35, l: 2.8, h: 1.75, occ: false, solid: true, color: '#f59e0b' },
          scooter: { w: 0.85, l: 2.0, h: 1.35, occ: false, solid: true, color: '#94a3b8' },
          'truck-stalled': { w: 2.45, l: 7.4, h: 3.1, occ: true, solid: true, color: '#f43f5e' },
          'wrong-way-scooter': { w: 0.9, l: 2.0, h: 1.35, occ: false, solid: true, color: '#f43f5e' },
          cone: { w: 0.75, l: 0.75, h: 0.9, occ: false, solid: true, color: '#f59e0b' },
          puddle: { w: 3.4, l: 12.0, h: 0.02, occ: false, solid: false, color: '#38bdf8', mu: 0.38 },
          cow: { w: 1.5, l: 2.6, h: 1.45, occ: false, solid: true, color: '#f3ece0' },
        };
        const sp = specW[picked.kind];
        a.kind = picked.kind;
        a.s = newS;
        a.d = d;
        a.x = pose.x;
        a.y = pose.y;
        a.yaw = isWrongWay ? wrapAngle(pose.yaw + Math.PI) : pose.yaw;
        a.v = picked.speed;
        a.targetSpeed = picked.speed;
        a.lane = lane;
        a.width = sp.w;
        a.length = sp.l;
        a.height = sp.h;
        a.vd = 0;
        a.occludes = sp.occ;
        a.solid = sp.solid;
        a.muOverride = sp.mu;
        a.cutInTriggered = false;
        a.obsX = pose.x;
        a.obsY = pose.y;
        a.estX = pose.x;
        a.estY = pose.y;
        a.occluded = false;
        a.color = sp.color;
      }
    }
  }

  /** Extract deterministic 9-element normalized sensor vector for policies & XAI. */
  extractFeatures(ego: VehicleState): Float32Array {
    const halfW = getRoadHalfWidth(this.config.corridorId);
    const c = sampleRoad(this.config.corridorId, ego.s);
    const worldModel = ego === this.egos[0] ? this.lastWorldModel : undefined;
    return buildObservationV1({
      ego,
      roadYaw: c.yaw,
      halfRoadWidth: halfW,
      worldModel,
    });
  }

  updateSensors(ego: VehicleState): void {
    const occluders = this.actors.filter((a) => a.occludes);
    const dropout = this.config.sensorDropoutRate;
    const noiseStd = this.config.sensorNoiseStd;
    let closestTtc = 99;

    for (let i = 0; i < RAY_ANGLES.length; i++) {
      const ang = ego.yaw + RAY_ANGLES[i];
      const hit = this.quadtree.raycast(ego.x, ego.y, ang, RAY_MAX_DIST);
      let dist = hit.dist;
      let ttc = 99;
      if (hit.hit && this.noiseRng.next() >= dropout) {
        dist = clamp(dist + this.noiseRng.gaussian(0, noiseStd * 0.6), 0.5, RAY_MAX_DIST);
        const actor = hit.hit.actor;
        // Canonical path-corridor TTC (returns null for adjacent-lane or non-closing actors)
        const pathTtc = computePathTtc(ego, actor);
        if (pathTtc !== null) ttc = pathTtc;
      } else if (hit.hit) {
        dist = RAY_MAX_DIST;
      }
      ego.rayDists[i] = clamp(dist / RAY_MAX_DIST, 0, 1);
      ego.rayTtc[i] = ttc;
    }
    // Canonical corridor TTC across all solid in-path actors (never polluted by angled side rays!)
    const pathThreat = computeMinPathTtc(ego, this.actors, RAY_MAX_DIST + 27, 0.35);
    closestTtc = pathThreat.minTtc ?? 99;

    // Mark occlusion visibility for lead policy rendering
    if (ego === this.egos[0]) {
      for (const a of this.actors) {
        let occ = false;
        const dEgo = Math.hypot(a.x - ego.x, a.y - ego.y);
        if (!a.occludes && dEgo < 80 && a.solid) {
          for (const b of occluders) {
            if (b.id === a.id) continue;
            if (
              isPointOccludedByCircle(
                ego.x,
                ego.y,
                a.x,
                a.y,
                b.x,
                b.y,
                Math.max(b.width, 1.3) * 0.72
              )
            ) {
              occ = true;
              break;
            }
          }
        }
        a.occluded = occ;
        a.obsX = a.x + this.noiseRng.gaussian(0, noiseStd);
        a.obsY = a.y + this.noiseRng.gaussian(0, noiseStd);
        // Lightweight exponential Kalman blend for smooth actor estimate
        const alpha = clamp(0.28 / Math.max(0.25, noiseStd + 0.25), 0.08, 0.5);
        a.estX += alpha * (a.obsX - a.estX);
        a.estY += alpha * (a.obsY - a.estY);
      }

      // Update modular multi-sensor perception pipeline & Kalman2D World Model
      const pMode = this.config.perceptionMode ?? 'ground-truth';
      const suite = sampleSensorSuite(
        ego,
        this.actors,
        this.config.weather,
        noiseStd,
        dropout,
        this.perceptionRng,
        pMode
      );
      const fusedTracks = this.fusionTracker.step(suite, FIXED_DT);
      this.lastWorldModel = buildWorldModelSnapshot(ego, this.actors, suite, fusedTracks);
    }

    ego.frontTtc = closestTtc;
    if (closestTtc < ego.minTtc) ego.minTtc = closestTtc;
  }

  private findLaneNeighbors(
    actor: TrafficActor,
    laneCenterD: number
  ): { frontGap: number; frontClosing: number; back: TrafficActor | null; backGap: number; backClosing: number } {
    let frontGap = 999;
    let frontClosing = 0;
    let back: TrafficActor | null = null;
    let backGap = 999;
    let backClosing = 0;

    for (const b of this.actors) {
      if (b.id === actor.id || !b.solid || b.kind === 'wrong-way-scooter') continue;
      if (Math.abs(b.d - laneCenterD) >= 1.9) continue;
      if (b.s > actor.s) {
        const g = b.s - actor.s - (actor.length + b.length) * 0.55;
        if (g < frontGap) {
          frontGap = g;
          frontClosing = actor.v - b.v;
        }
      } else {
        const g = actor.s - b.s - (actor.length + b.length) * 0.55;
        if (g < backGap) {
          backGap = g;
          back = b;
          backClosing = b.v - actor.v;
        }
      }
    }
    if (this.config.raceMode === 'shared') {
      for (const e of this.egos) {
        if (e.crashed || Math.abs(e.d - laneCenterD) >= 1.9) continue;
        if (e.s > actor.s) {
          const g = e.s - actor.s - (actor.length + e.length) * 0.55;
          if (g < frontGap) {
            frontGap = g;
            frontClosing = actor.v - e.v;
          }
        }
      }
    }
    return { frontGap, frontClosing, back, backGap, backClosing };
  }

  private stepActors(dt: number): void {
    const halfW = getRoadHalfWidth(this.config.corridorId);
    const lanes = getLaneCenters(this.config.corridorId);
    const weatherSlow = WEATHER_META[this.config.weather].muFactor < 0.7 ? 0.84 : 1.0;

    for (const a of this.actors) {
      if (a.kind === 'truck-stalled' || a.kind === 'cone' || a.kind === 'puddle' || a.kind === 'cow') continue;

      if (a.kind === 'wrong-way-scooter') {
        a.s += a.v * dt;
        const pose = frenetToWorld(this.config.corridorId, a.s, a.d);
        a.x = pose.x;
        a.y = pose.y;
        a.yaw = wrapAngle(pose.yaw + Math.PI);
        continue;
      }

      const idmCfg = {
        v0: Math.max(4.5, a.targetSpeed * weatherSlow),
        s0: 3.0,
        T: a.headwayT ?? 1.3,
        a: 1.8,
        b: 3.2,
        delta: 4,
      };

      // Auto-rickshaw sudden cut-in when ego approaches
      if (a.kind === 'auto' && !a.cutInTriggered && this.config.chaosRate > 0.15) {
        const nearestEgo = this.config.raceMode === 'shared'
          ? this.egos.find((e) => !e.crashed && a.s - e.s > 16 && a.s - e.s < 40 && Math.abs(a.d - e.d) > 2.2)
          : this.egos[0];
        if (nearestEgo && a.s - nearestEgo.s > 16 && a.s - nearestEgo.s < 40 && Math.abs(a.d - nearestEgo.d) > 2.2) {
          if (this.rng.chance(0.012 * this.config.chaosRate)) {
            a.cutInTriggered = true;
            const shiftDir = nearestEgo.d > a.d ? 1 : -1;
            a.targetLane = clamp(a.lane + shiftDir, 0, lanes.length - 1);
            a.vd = shiftDir * 1.85;
            a.laneChangeReason = shiftDir < 0 ? 'Auto cut-in left' : 'Auto cut-in right';
          }
        }
      }

      const curLaneD = lanes[clamp(a.lane, 0, lanes.length - 1)];
      const curN = this.findLaneNeighbors(a, curLaneD);
      const accelCur = computeIdmAccel(a.v, curN.frontGap, curN.frontClosing, idmCfg);
      a.v = clamp(a.v + accelCur * dt, 0, 26);
      a.s += a.v * dt;

      // Dwell cooldown for MOBIL hysteresis (prevents nervous lane-line flickering)
      a.laneChangeCooldown = Math.max(0, (a.laneChangeCooldown ?? 0) - 1);

      // Evaluate real MOBIL lane changing when settled inside a lane (Indian LHT rules)
      if (Math.abs(a.vd) <= 0.01 && a.laneChangeCooldown === 0 && a.v > 4 && (a.kind === 'sedan' || a.kind === 'bus' || a.kind === 'scooter' || a.kind === 'auto')) {
        const curOldBackCur = curN.back ? computeIdmAccel(curN.back.v, curN.backGap, curN.backClosing, idmCfg) : 0;
        const curOldBackNew = curN.back ? computeIdmAccel(curN.back.v, curN.backGap + curN.frontGap + a.length, curN.back.v - (curN.frontGap < 120 ? Math.max(0, a.v - curN.frontClosing) : a.v), idmCfg) : 0;

        let bestLane = -1;
        let bestIncentive = 0.28;
        let bestReason = '';

        // Evaluate adjacent left (index - 1) and right (index + 1) lanes
        for (const dir of [-1, 1]) {
          const candLane = a.lane + dir;
          if (candLane < 0 || candLane >= lanes.length) continue;
          const candD = lanes[candLane];
          const candN = this.findLaneNeighbors(a, candD);
          // Strict physical overlap clearance gate before considering MOBIL
          if (candN.frontGap < 6.5 || candN.backGap < 7.5) continue;

          const aSelfNew = computeIdmAccel(a.v, candN.frontGap, candN.frontClosing, idmCfg);
          const aNewBackCur = candN.back ? computeIdmAccel(candN.back.v, candN.backGap + candN.frontGap + a.length, 0, idmCfg) : 0;
          const aNewBackNew = candN.back ? computeIdmAccel(candN.back.v, candN.backGap, candN.backClosing, idmCfg) : 0;

          // Indian Left-Hand Traffic (LHT): mild keep-left bias when equally advantageous
          const leftBias = dir < 0 ? 0.14 : -0.06;
          const res = evaluateMobil(
            accelCur,
            aSelfNew,
            aNewBackCur,
            aNewBackNew,
            curOldBackCur,
            curOldBackNew,
            a.politeness ?? 0.35,
            0.28,
            -4.0,
            leftBias
          );
          if (res.shouldChange && res.incentive > bestIncentive) {
            bestIncentive = res.incentive;
            bestLane = candLane;
            const selfGain = Math.max(0, aSelfNew - accelCur);
            bestReason = `Switching ${dir < 0 ? 'left (LHT)' : 'right'}: +${selfGain.toFixed(1)} m/s² gain, rear gap ${candN.backGap > 90 ? 'clear' : `${candN.backGap.toFixed(0)}m safe`}`;
          }
        }

        if (bestLane >= 0) {
          const dir = bestLane > a.lane ? 1 : -1;
          a.targetLane = bestLane;
          a.vd = dir * (a.kind === 'bus' ? 1.15 : 1.55);
          a.laneChangeCooldown = 210; // ~3.5s dwell hysteresis
          a.laneChangeReason = bestReason;
        }
      }

      if (Math.abs(a.vd) > 0.01) {
        a.d = clamp(a.d + a.vd * dt, -halfW + 1.4, halfW - 1.4);
        const destIdx = clamp(a.targetLane ?? a.lane + (a.vd > 0 ? 1 : -1), 0, lanes.length - 1);
        const targetLaneD = lanes[destIdx];
        if (Math.abs(a.d - targetLaneD) < 0.2 || (a.vd > 0 && a.d >= targetLaneD) || (a.vd < 0 && a.d <= targetLaneD)) {
          a.vd = 0;
          a.d = targetLaneD;
          a.lane = destIdx;
        }
      }

      const pose = frenetToWorld(this.config.corridorId, a.s, a.d);
      a.x = pose.x;
      a.y = pose.y;
      a.yaw = pose.yaw;
    }
  }

  /** Step simulation by one fixed physics frame (dt = 1/60s). */
  step(manualInput?: SimControlInput): void {
    const dt = FIXED_DT;
    this.tick++;
    this.timeSec = this.tick * dt;

    this.stepActors(dt);
    this.recycleEndlessTraffic();
    this.rebuildQuadtree();

    const baseMu = this.getBaseMu();
    const halfW = getRoadHalfWidth(this.config.corridorId);

    for (const ego of this.egos) {
      if (ego.crashed || ego.finished) continue;

      this.updateSensors(ego);

      // Local friction check (puddle override)
      let localMu = baseMu;
      for (const a of this.actors) {
        if (a.muOverride !== undefined) {
          const dx = Math.abs(ego.x - a.x);
          const dy = Math.abs(ego.y - a.y);
          if (dx < a.length * 0.55 && dy < a.width * 0.6) {
            localMu = Math.min(localMu, a.muOverride);
          }
        }
      }

      const feats = this.extractFeatures(ego);
      let steerCmd = 0;
      let throttleCmd = 0;

      if (ego.policy === 'manual' && manualInput) {
        steerCmd = manualInput.steer * 0.44;
        throttleCmd = manualInput.throttle;
        ego.stateLabel = ego.slipping ? 'SKID' : Math.abs(manualInput.steer) > 0.15 ? 'STEER' : 'MANUAL';
        ego.counterfactual = 'Direct human input via WASD / Arrows / Touch Pedals.';
      } else {
        const fn = this.policyFnMap[ego.policy];
        if (fn) {
          const dec = fn(ego, feats, this.actors, this.config, this.timeSec);
          steerCmd = dec.steer;
          throttleCmd = dec.throttle;
          if (dec.stateLabel) ego.stateLabel = dec.stateLabel;
          ego.shieldActive = Boolean(dec.shieldActive);
          ego.mrmActive = Boolean(dec.mrmActive);
          if (dec.counterfactual) ego.counterfactual = dec.counterfactual;
          if (dec.saliency && dec.saliency.length === 9) ego.saliency = dec.saliency;
        } else {
          // Built-in safe fallback cruise controller
          const c = sampleRoad(this.config.corridorId, ego.s + 14);
          const headingErr = wrapAngle(c.yaw - ego.yaw);
          steerCmd = clamp(headingErr * 0.9 - ego.d * 0.05, -0.4, 0.4);
          throttleCmd = clamp((this.config.targetSpeedKmh / 3.6 - ego.v) * 0.25, -1, 1);
          if (ego.frontTtc < 1.8) {
            throttleCmd = -0.9;
            ego.shieldActive = true;
            ego.stateLabel = 'BRAKE';
          } else {
            ego.shieldActive = false;
            ego.stateLabel = 'CRUISE';
          }
        }
      }

      stepBicycleVehicle(ego, steerCmd, throttleCmd, localMu, dt, 38, {
        emergencyBrake: ego.shieldActive || throttleCmd <= -0.85,
      });

      // Update Frenet tracking
      const frenet = worldToFrenetOffset(this.config.corridorId, ego.x, ego.y);
      ego.s = frenet.s;
      ego.d = frenet.d;

      // Guardrail / kerb check
      if (Math.abs(ego.d) > halfW + 1.05) {
        ego.crashed = true;
        ego.stateLabel = 'OFF-ROAD';
        this.pushEvent(
          buildOffRoadEvent({
            id: `evt-${++this.eventSeq}`,
            tick: this.tick,
            timeSec: this.timeSec,
            policy: ego.policy,
            lateralOffsetM: ego.d,
            halfWidthM: halfW,
            speedKmh: ego.v * 3.6,
            mu: ego.mu,
            slipping: ego.slipping,
          })
        );
      }

      // Collision check against nearby solid actors via Quadtree
      if (!ego.crashed) {
        const nearby = this.quadtree.queryRadius(ego.x, ego.y, 6.5);
        for (const item of nearby) {
          const a = item.actor;
          const dx = ego.x - a.x;
          const dy = ego.y - a.y;
          const cos = Math.cos(-ego.yaw);
          const sin = Math.sin(-ego.yaw);
          const lx = Math.abs(dx * cos - dy * sin);
          const ly = Math.abs(dx * sin + dy * cos);
          if (lx < (ego.length + a.length) * 0.40 && ly < (ego.width + a.width) * 0.40) {
            ego.crashed = true;
            ego.stateLabel = 'COLLISION';
            const speedKmh = ego.v * 3.6;
            const gap = Math.max(0, Math.hypot(dx, dy) - (ego.length + a.length) * 0.4);
            ego.counterfactual = `Contact with ${a.kind.replace('-', ' ')} at ${speedKmh.toFixed(0)} km/h.`;
            this.pushEvent(
              buildCollisionEvent({
                id: `evt-${++this.eventSeq}`,
                tick: this.tick,
                timeSec: this.timeSec,
                policy: ego.policy,
                actorKind: a.kind,
                speedKmh,
                preImpactTtc: ego.frontTtc,
                mu: ego.mu,
                weather: this.config.weather,
                slipping: ego.slipping,
                shieldActive: ego.shieldActive,
                throttle: ego.throttle,
                frontGapM: gap,
              })
            );
            break;
          }
        }
      }

      // §16 Shared road mode: solid ego-to-ego collisions (never active in Ghost compare / Exam)
      if (!ego.crashed && this.config.raceMode === 'shared') {
        for (const other of this.egos) {
          if (other.id === ego.id || other.crashed) continue;
          const dx = ego.x - other.x;
          const dy = ego.y - other.y;
          const cos = Math.cos(-ego.yaw);
          const sin = Math.sin(-ego.yaw);
          const lx = Math.abs(dx * cos - dy * sin);
          const ly = Math.abs(dx * sin + dy * cos);
          if (lx < (ego.length + other.length) * 0.42 && ly < (ego.width + other.width) * 0.42) {
            ego.crashed = true;
            other.crashed = true;
            ego.stateLabel = 'COLLISION';
            other.stateLabel = 'COLLISION';
            const speedKmh = ego.v * 3.6;
            ego.counterfactual = `Shared road contact with ${other.policy} driver at ${speedKmh.toFixed(0)} km/h.`;
            other.counterfactual = `Shared road contact with ${ego.policy} driver at ${(other.v * 3.6).toFixed(0)} km/h.`;
            const otherLabel = other.policy === 'manual'
              ? 'you (manual car)'
              : getDriverLabel(other.policy, 'paired');
            const sharedEvt = buildCollisionEvent({
              id: `evt-${++this.eventSeq}`,
              tick: this.tick,
              timeSec: this.timeSec,
              policy: ego.policy,
              actorKind: 'sedan',
              speedKmh,
              preImpactTtc: ego.frontTtc,
              mu: ego.mu,
              weather: this.config.weather,
              slipping: ego.slipping,
              shieldActive: ego.shieldActive,
              throttle: ego.throttle,
              frontGapM: 0,
            });
            sharedEvt.title = `Collision with ${otherLabel}`;
            sharedEvt.whatHappened = `Shared-road contact with ${otherLabel} at ${speedKmh.toFixed(0)} km/h.`;
            this.pushEvent(sharedEvt);
            break;
          }
        }
      }

      // Non-blocking inline telemetry events (throttled)
      if (!ego.crashed) {
        if (ego.slipping && ego.v > 6 && this.tick - (this.lastSkidTick[ego.policy] ?? -999) > 240) {
          this.lastSkidTick[ego.policy] = this.tick;
          this.pushEvent({
            id: `evt-${++this.eventSeq}`,
            kind: 'skid-warning',
            severity: 'warning',
            timeSec: this.timeSec,
            tick: this.tick,
            policy: ego.policy,
            title: 'Tyre grip limit reached',
            whatHappened: `Wheels briefly slipped at ${(ego.v * 3.6).toFixed(0)} km/h on grip μ = ${ego.mu.toFixed(2)}.`,
            whyItHappened: 'Combined steering and braking pushed past the friction circle.',
            keyMetricLabel: 'Grip μ',
            keyMetricValue: ego.mu.toFixed(2),
            whatVehicleDid: 'Understeered slightly wider until braking eased.',
            tryNext: 'Brake earlier on straight stretches before turning on wet tarmac.',
            linkedUnitPath: '/academy/module-1?unit=1.5',
            linkedUnitTitle: 'Unit 1.5 · Friction Circle',
          });
        }

        if (ego.frontTtc < 1.75 && ego.shieldActive) {
          this.tightTtcSeen[ego.policy] = true;
          if (this.tick - (this.lastBrakeTick[ego.policy] ?? -999) > 360) {
            this.lastBrakeTick[ego.policy] = this.tick;
            this.pushEvent({
              id: `evt-${++this.eventSeq}`,
              kind: 'safe-avoidance',
              severity: 'success',
              timeSec: this.timeSec,
              tick: this.tick,
              policy: ego.policy,
              title: 'Early braking triggered',
              whatHappened: `Spotted closing gap at ${ego.frontTtc.toFixed(1)} s TTC and slowed from ${(ego.v * 3.6).toFixed(0)} km/h.`,
              whyItHappened: 'Acting before TTC hit 1.0 s preserved stopping margin.',
              keyMetricLabel: 'TTC',
              keyMetricValue: `${ego.frontTtc.toFixed(1)} s`,
              whatVehicleDid: 'Safety shield applied braking early to open safe space ahead.',
              tryNext: 'Watch the forward beam shift from amber back to green.',
              linkedUnitPath: '/academy/module-1?unit=1.3',
              linkedUnitTitle: 'Unit 1.3 · Stopping Distance & TTC',
            });
          }
        } else if (
          this.tightTtcSeen[ego.policy] &&
          ego.frontTtc > 3.0 &&
          this.tick - (this.lastAvoidTick[ego.policy] ?? -999) > 300
        ) {
          this.tightTtcSeen[ego.policy] = false;
          this.lastAvoidTick[ego.policy] = this.tick;
          this.pushEvent({
            id: `evt-${++this.eventSeq}`,
            kind: 'safe-avoidance',
            severity: 'success',
            timeSec: this.timeSec,
            tick: this.tick,
            policy: ego.policy,
            title: 'Close hazard cleared safely',
            whatHappened: `Opened clearance back to ${ego.frontTtc > 30 ? '∞' : `${ego.frontTtc.toFixed(1)} s`} TTC.`,
            whyItHappened: 'Early braking or lane steering rebuilt a comfortable stopping buffer.',
            keyMetricLabel: 'TTC Buffer',
            keyMetricValue: ego.frontTtc > 30 ? '∞' : `${ego.frontTtc.toFixed(1)} s`,
            whatVehicleDid: 'Safety shield eased off smoothly as the lane opened.',
            tryNext: 'Watch how the rays shifted from amber back to green.',
            linkedUnitPath: '/academy/module-1?unit=1.3',
            linkedUnitTitle: 'Unit 1.3 · Stopping Distance & TTC',
          });
        }

        // Wet-curve grip recovery positive callout
        if (
          this.wasSlipping[ego.policy] &&
          !ego.slipping &&
          ego.mu < 0.68 &&
          this.tick - (this.lastSkidTick[ego.policy] ?? -999) > 60 &&
          this.tick - (this.lastAvoidTick[ego.policy] ?? -999) > 220
        ) {
          this.lastAvoidTick[ego.policy] = this.tick;
          this.pushEvent({
            id: `evt-${++this.eventSeq}`,
            kind: 'safe-avoidance',
            severity: 'info',
            timeSec: this.timeSec,
            tick: this.tick,
            policy: ego.policy,
            title: 'Wet-curve grip recovered',
            whatHappened: `Tyres regained full traction at ${(ego.v * 3.6).toFixed(0)} km/h (μ = ${ego.mu.toFixed(2)}).`,
            whyItHappened: 'Easing steering and braking brought forces back inside the friction circle.',
            keyMetricLabel: 'Grip μ',
            keyMetricValue: ego.mu.toFixed(2),
            whatVehicleDid: 'Stabilized cornering line without sliding wide.',
            tryNext: 'Check Unit 1.5 to see how rain shrinks the grip ring.',
            linkedUnitPath: '/academy/module-1?unit=1.5',
            linkedUnitTitle: 'Unit 1.5 · Friction Circle',
          });
        }
        this.wasSlipping[ego.policy] = ego.slipping;
      }

      // Score reward: forward progress minus harsh jerk / off-center / crash
      const jerkPenalty = Math.max(0, Math.abs(ego.jerk) - 6) * 0.008;
      ego.score += ego.v * dt * 0.65 - jerkPenalty - Math.abs(ego.d) * 0.002;
      if (ego.crashed) ego.score -= 60;

      if (!this.config.endless && !ego.crashed && ego.s >= this.config.durationMeters) {
        ego.finished = true;
        ego.stateLabel = 'CERTIFIED';
        ego.score += 100;
        const avgSpeedKmh = (ego.distance / Math.max(0.1, ego.ticks / 60)) * 3.6;
        const rmsJerk = Math.sqrt(ego.jerkSqSum / Math.max(1, ego.ticks));
        this.pushEvent(
          buildMissionPassedEvent({
            id: `evt-${++this.eventSeq}`,
            tick: this.tick,
            timeSec: this.timeSec,
            policy: ego.policy,
            distanceM: ego.s,
            avgSpeedKmh,
            rmsJerk,
            minTtc: ego.minTtc,
          })
        );
      }
    }
  }

  private pushEvent(ev: SimulationEvent): void {
    this.events.push(ev);
    if (this.events.length > 40) {
      this.events.shift();
    }
  }

  get isFinished(): boolean {
    return this.egos.every((e) => e.crashed || e.finished);
  }

  snapshot(): SimSnapshot {
    return {
      tick: this.tick,
      timeSec: this.timeSec,
      seed: this.config.seed,
      corridorId: this.config.corridorId,
      weather: this.config.weather,
      baseMu: this.getBaseMu(),
      durationMeters: this.config.durationMeters,
      endless: Boolean(this.config.endless),
      egos: this.egos.map((e) => ({
        ...e,
        rayDists: [...e.rayDists],
        rayAngles: [...e.rayAngles],
        rayTtc: [...e.rayTtc],
        saliency: [...e.saliency],
        skidTrail: e.skidTrail.slice(-28),
      })),
      actors: this.actors.map((a) => ({ ...a })),
      chaosEventsFired: this.chaosEventsFired,
      events: this.events.slice(-8),
      finished: this.isFinished,
      worldModel: this.lastWorldModel,
    };
  }
}
