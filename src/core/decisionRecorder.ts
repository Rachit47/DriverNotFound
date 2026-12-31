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
  /** Optional extended pipeline fields (never fabricated when absent) */
  plannerChoice?: string;
  controllerCommand?: string;
  crashed?: boolean;
  eventTag?: 'hazard' | 'shield' | 'near-miss' | 'crash' | null;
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

export interface KeyEventIndex {
  kind: 'hazard' | 'shield' | 'near-miss' | 'crash';
  label: string;
  index: number;
  timeSec: number;
}

export interface DecisionRecordDiff {
  summary: string;
  changedKeys: string[];
}

export const DECISION_BUFFER_CAPACITY = 300; // Last 5 seconds at 60 Hz

export function findKeyEventIndices(records: readonly DecisionPipelineRecord[]): KeyEventIndex[] {
  const out: KeyEventIndex[] = [];
  let lastShield = -10;
  let lastHazard = -10;
  let lastNear = -10;
  let crashAdded = false;

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (r.crashed && !crashAdded) {
      crashAdded = true;
      out.push({ kind: 'crash', label: 'Crash', index: i, timeSec: r.timeSec });
    } else if (r.shieldOverridden && i - lastShield >= 4) {
      lastShield = i;
      out.push({ kind: 'shield', label: 'Shield Triggered', index: i, timeSec: r.timeSec });
    } else if (r.frontTtc < 1.8 && i - lastNear >= 6) {
      lastNear = i;
      out.push({ kind: 'near-miss', label: 'Near-Miss', index: i, timeSec: r.timeSec });
    } else if (Math.min(...r.rawRaysM) < 28 && i - lastHazard >= 8) {
      lastHazard = i;
      out.push({ kind: 'hazard', label: 'Hazard Spotted', index: i, timeSec: r.timeSec });
    }
  }
  return out;
}

export function diffDecisionRecords(
  prev: DecisionPipelineRecord | null,
  curr: DecisionPipelineRecord | null
): DecisionRecordDiff {
  if (!curr) return { summary: 'No step selected.', changedKeys: [] };
  if (!prev) return { summary: 'Starting step of the recorded trace.', changedKeys: [] };

  const changedKeys: string[] = [];
  const notes: string[] = [];

  if (curr.shieldOverridden && !prev.shieldOverridden) {
    changedKeys.push('shield');
    notes.push('Safety shield stepped in');
  } else if (!curr.shieldOverridden && prev.shieldOverridden) {
    changedKeys.push('shield');
    notes.push('Safety shield released');
  }
  if (curr.stateLabel !== prev.stateLabel) {
    changedKeys.push('state');
    notes.push(`State shifted ${prev.stateLabel} → ${curr.stateLabel}`);
  }
  if (Math.abs(curr.speedKmh - prev.speedKmh) >= 2.5) {
    changedKeys.push('speed');
    const dir = curr.speedKmh > prev.speedKmh ? 'sped up' : 'slowed down';
    notes.push(`${dir} (${prev.speedKmh.toFixed(0)} → ${curr.speedKmh.toFixed(0)} km/h)`);
  }
  if (Math.abs(curr.frontTtc - prev.frontTtc) >= 0.4 && Math.min(curr.frontTtc, prev.frontTtc) < 12) {
    changedKeys.push('ttc');
    notes.push(`gap margin ${prev.frontTtc.toFixed(1)}s → ${curr.frontTtc.toFixed(1)}s`);
  }
  if (Math.abs(curr.steerDeg - prev.steerDeg) >= 2.0) {
    changedKeys.push('steer');
    notes.push(`wheel turned ${curr.steerDeg.toFixed(1)}°`);
  }
  if (curr.fusedTracks !== prev.fusedTracks) {
    changedKeys.push('tracks');
    notes.push(`tracked objects ${prev.fusedTracks} → ${curr.fusedTracks}`);
  }

  return {
    summary: notes.length > 0 ? notes.join(' · ') : 'Steady motion — minimal change since the previous step.',
    changedKeys,
  };
}

/**
 * Bounded ring-buffer Autonomy Decision Recorder capturing the actual live
 * pipeline values for the focused ego vehicle.
 */
export class DecisionRecorder {
  private readonly buffer = new RingBuffer<DecisionPipelineRecord>(DECISION_BUFFER_CAPACITY);

  clear(): void {
    this.buffer.clear();
  }

  get size(): number {
    return this.buffer.size;
  }

  recordSnapshot(
    snap: SimSnapshot,
    focusPolicy: PolicyId,
    extras?: { plannerChoice?: string; controllerCommand?: string }
  ): DecisionPipelineRecord | null {
    const ego = snap.egos.find((e) => e.policy === focusPolicy) ?? snap.egos[0];
    if (!ego) return null;

    const wm = snap.worldModel;
    const minRay = ego.rayDists.length > 0 ? Math.min(...ego.rayDists) * 68 : 68;
    const eventTag: DecisionPipelineRecord['eventTag'] = ego.crashed
      ? 'crash'
      : ego.shieldActive
        ? 'shield'
        : ego.frontTtc < 1.8
          ? 'near-miss'
          : minRay < 26
            ? 'hazard'
            : null;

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
      plannerChoice: extras?.plannerChoice,
      controllerCommand: extras?.controllerCommand,
      crashed: ego.crashed,
      eventTag,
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
