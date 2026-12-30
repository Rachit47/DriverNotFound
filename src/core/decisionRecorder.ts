import { RingBuffer } from './ringBuffer.ts';
import type { PerceptionQualityMode, PolicyId, SimSnapshot } from './types.ts';

export interface DecisionPipelineRecord {
  tick: number;
  timeSec: number;
  policy: PolicyId;
  /** 1. Raw Sensor Inputs */
  rawRaysM: number[];
  perceptionMode: PerceptionQualityMode;
  cameraBlinded: boolean;
  /** 2. Object Detections */
  cameraCount: number;
  lidarCount: number;
  radarCount: number;
  /** 3. Kalman Fused World Model */
  fusedTracks: number;
  occludedTracks: number;
  meanUncertaintyM: number;
  /** 4. Risk / Min TTC Prediction */
  frontTtc: number;
  mu: number;
  slipping: boolean;
  /** 5. Path / Policy Raw Command */
  stateLabel: string;
  reason: string;
  /** 6. TTC Safety Shield Check */
  shieldOverridden: boolean;
  /** 7. Final Kinematic Motion */
  speedKmh: number;
  steerDeg: number;
  aLong: number;
  aLat: number;
  jerk: number;
  distanceM: number;
}

export const DECISION_BUFFER_CAPACITY = 300; // Last 5 seconds at 60 Hz

/**
 * Bounded ring-buffer Autonomy Decision Recorder capturing the actual live
 * 7-stage pipeline values for the focused ego vehicle.
 */
export class DecisionRecorder {
  private readonly buffer = new RingBuffer<DecisionPipelineRecord>(DECISION_BUFFER_CAPACITY);

  clear(): void {
    this.buffer.clear();
  }

  get size(): number {
    return this.buffer.size;
  }

  recordSnapshot(snap: SimSnapshot, focusPolicy: PolicyId): DecisionPipelineRecord | null {
    const ego = snap.egos.find((e) => e.policy === focusPolicy) ?? snap.egos[0];
    if (!ego) return null;

    const wm = snap.worldModel;
    const rec: DecisionPipelineRecord = {
      tick: snap.tick,
      timeSec: Number(snap.timeSec.toFixed(2)),
      policy: ego.policy,
      rawRaysM: ego.rayDists.map((d) => Number((d * 68).toFixed(1))),
      perceptionMode: wm?.mode ?? 'ground-truth',
      cameraBlinded: Boolean(wm?.stats.cameraBlinded),
      cameraCount: wm?.stats.cameraDetections ?? 0,
      lidarCount: wm?.stats.lidarReturns ?? 0,
      radarCount: wm?.stats.radarDetections ?? 0,
      fusedTracks: wm?.stats.fusedTracks ?? snap.actors.filter((a) => a.solid).length,
      occludedTracks: wm?.stats.occludedTracks ?? 0,
      meanUncertaintyM: Number((wm?.stats.meanUncertaintyM ?? 0).toFixed(2)),
      frontTtc: Number(Math.min(99, ego.frontTtc).toFixed(2)),
      mu: Number(ego.mu.toFixed(2)),
      slipping: ego.slipping,
      stateLabel: ego.stateLabel,
      reason: ego.counterfactual,
      shieldOverridden: ego.shieldActive,
      speedKmh: Number((ego.v * 3.6).toFixed(1)),
      steerDeg: Number((ego.delta * 57.3).toFixed(1)),
      aLong: Number(ego.aLong.toFixed(2)),
      aLat: Number(ego.aLat.toFixed(2)),
      jerk: Number(ego.jerk.toFixed(2)),
      distanceM: Number(ego.s.toFixed(1)),
    };

    this.buffer.push(rec);
    return rec;
  }

  latest(): DecisionPipelineRecord | null {
    return this.buffer.latest() ?? null;
  }

  getAll(): DecisionPipelineRecord[] {
    const out: DecisionPipelineRecord[] = [];
    for (let i = 0; i < this.buffer.size; i++) {
      const item = this.buffer.get(i);
      if (item) out.push(item);
    }
    return out;
  }
}
