import {
  FIXED_DT,
  clamp,
  computeTtc,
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
import { computeIdmAccel } from './trafficIdmMobil.ts';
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
 * Zero Math.random(), zero DOM/React/PixiJS imports.
 */
export class HighwaySimulation {
  readonly config: SimConfig;
  private rng: Mulberry32;
  private noiseRng: Mulberry32;
  tick = 0;
  timeSec = 0;
  egos: VehicleState[] = [];
  actors: TrafficActor[] = [];
  chaosEventsFired = 0;
  private quadtree: Quadtree<{ id: string; x: number; y: number; radius: number; actor: TrafficActor }>;
  private policyFnMap: Partial<Record<PolicyId, PolicyDecisionFn>> = {};
  private actorSeq = 0;

  constructor(config: SimConfig, policyFns?: Partial<Record<PolicyId, PolicyDecisionFn>>) {
    this.config = config;
    this.rng = new Mulberry32(config.seed);
    this.noiseRng = this.rng.fork(0x55aa1234);
    if (policyFns) this.policyFnMap = policyFns;
    this.quadtree = new Quadtree({ x: config.durationMeters * 0.5, y: 0, halfW: config.durationMeters + 300, halfH: 180 });
    this.reset();
  }

  setPolicyFn(id: PolicyId, fn: PolicyDecisionFn): void {
    this.policyFnMap[id] = fn;
  }

  reset(): void {
    this.rng = new Mulberry32(this.config.seed);
    this.noiseRng = this.rng.fork(0x55aa1234);
    this.tick = 0;
    this.timeSec = 0;
    this.chaosEventsFired = 0;
    this.actorSeq = 0;
    const laneCount = CORRIDORS[this.config.corridorId].lanes;
    this.egos = this.config.activePolicies.map((p, idx) =>
      makeVehicle(p, this.config.corridorId, Math.min(laneCount - 1, Math.floor(laneCount / 2) - (idx % 2 === 0 ? 0 : 1)))
    );
    this.actors = [];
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
    };
  }

  private spawnInitialTraffic(): void {
    const corridor = CORRIDORS[this.config.corridorId];
    const spacing = Math.max(24, (this.config.durationMeters - 70) / Math.max(4, this.config.trafficCount));
    for (let i = 0; i < this.config.trafficCount; i++) {
      const s = 56 + i * spacing + this.rng.range(-8, 12);
      const lane = this.rng.int(0, corridor.lanes - 1);
      const roll = this.rng.next();
      let kind: ActorKind = 'sedan';
      let speed = this.rng.range(10, 17);
      if (roll < 0.14) {
        kind = 'bus';
        speed = this.rng.range(8, 12);
      } else if (roll < 0.30) {
        kind = 'auto';
        speed = this.rng.range(7, 11);
      } else if (roll < 0.40) {
        kind = 'scooter';
        speed = this.rng.range(11, 16);
      } else if (roll < 0.40 + this.config.chaosRate * 0.25) {
        kind = 'truck-stalled';
        speed = 0;
      } else if (roll < 0.40 + this.config.chaosRate * 0.42 && this.config.weather !== 'dry') {
        kind = 'puddle';
        speed = 0;
      } else if (roll < 0.40 + this.config.chaosRate * 0.56) {
        kind = 'wrong-way-scooter';
        speed = -8.5;
      }
      this.actors.push(this.spawnActor(kind, s, lane, speed));
    }
    // Guarantee at least one wet puddle on monsoon/wet corridors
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

  /** Extract deterministic 9-element normalized sensor vector for policies & XAI. */
  extractFeatures(ego: VehicleState): Float32Array {
    const feats = new Float32Array(9);
    const halfW = getRoadHalfWidth(this.config.corridorId);
    const c = sampleRoad(this.config.corridorId, ego.s);
    const headingErr = wrapAngle(ego.yaw - c.yaw);
    // 0..4: 5 key forward ray distances (normalized 0=blocked, 1=clear)
    feats[0] = ego.rayDists[1] ?? 1; // far left
    feats[1] = ego.rayDists[3] ?? 1; // near left
    feats[2] = ego.rayDists[4] ?? 1; // center
    feats[3] = ego.rayDists[5] ?? 1; // near right
    feats[4] = ego.rayDists[7] ?? 1; // far right
    // 5: ego speed normalized
    feats[5] = clamp(ego.v / 32, 0, 1.5);
    // 6: lateral offset normalized (-1 left edge .. +1 right edge)
    feats[6] = clamp(ego.d / Math.max(1, halfW), -1.5, 1.5);
    // 7: heading error normalized
    feats[7] = clamp(headingErr / 0.8, -1.5, 1.5);
    // 8: friction ratio normalized
    feats[8] = clamp(ego.mu, 0.2, 1.0);
    return feats;
  }

  private updateSensors(ego: VehicleState): void {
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
        const closing = ego.v - actor.v * Math.cos(actor.yaw - ego.yaw);
        ttc = computeTtc(Math.max(0, dist - (ego.length * 0.5 + actor.length * 0.4)), closing);
      } else if (hit.hit) {
        dist = RAY_MAX_DIST;
      }
      ego.rayDists[i] = clamp(dist / RAY_MAX_DIST, 0, 1);
      ego.rayTtc[i] = ttc;
      if (i >= 3 && i <= 5 && ttc < closestTtc) {
        closestTtc = ttc;
      }
    }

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
    }

    ego.frontTtc = closestTtc;
    if (closestTtc < ego.minTtc) ego.minTtc = closestTtc;
  }

  private stepActors(dt: number): void {
    const halfW = getRoadHalfWidth(this.config.corridorId);
    const lanes = getLaneCenters(this.config.corridorId);
    for (const a of this.actors) {
      if (a.kind === 'truck-stalled' || a.kind === 'cone' || a.kind === 'puddle') continue;

      if (a.kind === 'wrong-way-scooter') {
        a.s += a.v * dt;
        const pose = frenetToWorld(this.config.corridorId, a.s, a.d);
        a.x = pose.x;
        a.y = pose.y;
        a.yaw = wrapAngle(pose.yaw + Math.PI);
        continue;
      }

      // Auto-rickshaw sudden cut-in when ego approaches
      if (a.kind === 'auto' && !a.cutInTriggered && this.config.chaosRate > 0.15) {
        const nearestEgo = this.egos[0];
        if (nearestEgo && a.s - nearestEgo.s > 16 && a.s - nearestEgo.s < 40 && Math.abs(a.d - nearestEgo.d) > 2.2) {
          if (this.rng.chance(0.012 * this.config.chaosRate)) {
            a.cutInTriggered = true;
            a.vd = nearestEgo.d > a.d ? 1.85 : -1.85;
          }
        }
      }

      // Simple IDM car following on same lane
      let leadGap = 999;
      let closing = 0;
      for (const b of this.actors) {
        if (b.id === a.id || !b.solid || b.kind === 'wrong-way-scooter') continue;
        if (b.s > a.s && Math.abs(b.d - a.d) < 1.9) {
          const g = b.s - a.s - (a.length + b.length) * 0.55;
          if (g < leadGap) {
            leadGap = g;
            closing = a.v - b.v;
          }
        }
      }
      const accel = computeIdmAccel(a.v, leadGap, closing, {
        v0: a.targetSpeed,
        s0: 3.0,
        T: 1.3,
        a: 1.8,
        b: 3.2,
        delta: 4,
      });
      a.v = clamp(a.v + accel * dt, 0, 26);
      a.s += a.v * dt;

      if (Math.abs(a.vd) > 0.01) {
        a.d = clamp(a.d + a.vd * dt, -halfW + 1.4, halfW - 1.4);
        // Settle once near a lane center
        const targetLane = lanes[clamp(a.lane + (a.vd > 0 ? 1 : -1), 0, lanes.length - 1)];
        if (Math.abs(a.d - targetLane) < 0.2) {
          a.vd = 0;
          a.d = targetLane;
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

      stepBicycleVehicle(ego, steerCmd, throttleCmd, localMu, dt, 38);

      // Update Frenet tracking
      const frenet = worldToFrenetOffset(this.config.corridorId, ego.x, ego.y);
      ego.s = frenet.s;
      ego.d = frenet.d;

      // Guardrail / kerb check
      if (Math.abs(ego.d) > halfW + 1.05) {
        ego.crashed = true;
        ego.stateLabel = 'OFF-ROAD';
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
            ego.counterfactual = `Contact with ${a.kind.replace('-', ' ')} at ${(ego.v * 3.6).toFixed(0)} km/h.`;
            break;
          }
        }
      }

      // Score reward: forward progress minus harsh jerk / off-center / crash
      const jerkPenalty = Math.max(0, Math.abs(ego.jerk) - 6) * 0.008;
      ego.score += ego.v * dt * 0.65 - jerkPenalty - Math.abs(ego.d) * 0.002;
      if (ego.crashed) ego.score -= 60;

      if (!ego.crashed && ego.s >= this.config.durationMeters) {
        ego.finished = true;
        ego.stateLabel = 'CERTIFIED';
        ego.score += 100;
      }
    }
  }

  get isFinished(): boolean {
    return this.egos.every((e) => e.crashed || e.finished);
  }

  snapshot(): SimSnapshot {
    return {
      tick: this.tick,
      timeSec: this.timeSec,
      corridorId: this.config.corridorId,
      weather: this.config.weather,
      baseMu: this.getBaseMu(),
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
      finished: this.isFinished,
    };
  }
}
