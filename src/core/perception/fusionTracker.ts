import { Kalman2D } from '../sensorsKalman.ts';
import type { ActorKind } from '../types.ts';
import type { SensorSuiteFrame } from './sensors.ts';

export type SensorSourceTag = 'Camera' | 'LiDAR' | 'Radar';

export interface FusedTrack {
  trackId: string;
  kind: ActorKind;
  rawX: number;
  rawY: number;
  estX: number;
  estY: number;
  estVx: number;
  estVy: number;
  stdX: number;
  stdY: number;
  confidence: number;
  missedFrames: number;
  occluded: boolean;
  sources: SensorSourceTag[];
}

interface InternalTrack {
  filter: Kalman2D;
  kind: ActorKind;
  rawX: number;
  rawY: number;
  confidence: number;
  missedFrames: number;
  occluded: boolean;
  sources: SensorSourceTag[];
}

/**
 * Multi-sensor Kalman2D fusion tracker.
 * Combines Camera, LiDAR, and Radar detections using inverse-variance noise
 * updates, preserving track IDs and coasting smoothly across missed frames.
 */
export class PerceptionFusionTracker {
  private tracks = new Map<string, InternalTrack>();
  private readonly maxCoastFrames = 18;

  reset(): void {
    this.tracks.clear();
  }

  step(suite: SensorSuiteFrame, dt: number): FusedTrack[] {
    const camMap = new Map(suite.camera.map((c) => [c.actorId, c]));
    const lidMap = new Map(suite.lidar.map((l) => [l.actorId, l]));
    const radMap = new Map(suite.radar.map((r) => [r.actorId, r]));

    const allIds = new Set<string>([
      ...camMap.keys(),
      ...lidMap.keys(),
      ...radMap.keys(),
    ]);

    // Predict all active tracks forward cleanly
    for (const tr of this.tracks.values()) {
      tr.filter.predict(dt, 1.35);
      tr.missedFrames += 1;
      tr.sources = [];
    }

    const evx = Math.cos(suite.imu.egoYaw) * suite.imu.egoV;
    const evy = Math.sin(suite.imu.egoYaw) * suite.imu.egoV;

    // Fuse each observed object across all active sensor modalities
    for (const id of allIds) {
      const cam = camMap.get(id);
      const lid = lidMap.get(id);
      const rad = radMap.get(id);
      const primaryX = lid?.x ?? rad?.x ?? cam?.x ?? 0;
      const primaryY = lid?.y ?? rad?.y ?? cam?.y ?? 0;
      const kind: ActorKind = cam?.kind ?? 'sedan';

      let tr = this.tracks.get(id);
      if (!tr) {
        const initVx = rad ? rad.relVx + evx : 0;
        const initVy = rad ? rad.relVy + evy : 0;
        tr = {
          filter: new Kalman2D(primaryX, primaryY, initVx, initVy),
          kind,
          rawX: primaryX,
          rawY: primaryY,
          confidence: cam?.confidence ?? 0.65,
          missedFrames: 0,
          occluded: false,
          sources: [],
        };
        this.tracks.set(id, tr);
      }

      tr.missedFrames = 0;
      tr.rawX = primaryX;
      tr.rawY = primaryY;
      tr.occluded = !cam && !lid && Boolean(rad);
      if (cam) tr.kind = cam.kind;

      const sources: SensorSourceTag[] = [];
      if (cam) {
        const camStd = Math.max(0.35, 1.8 * (1.15 - cam.confidence));
        tr.filter.update(cam.x, cam.y, camStd);
        tr.confidence = Math.max(tr.confidence * 0.6 + cam.confidence * 0.4, cam.confidence);
        sources.push('Camera');
      }
      if (lid) {
        tr.filter.update(lid.x, lid.y, Math.max(0.22, lid.stdM));
        tr.confidence = Math.min(0.99, tr.confidence * 0.5 + 0.48);
        sources.push('LiDAR');
      }
      if (rad) {
        tr.filter.update(rad.x, rad.y, Math.max(0.28, rad.stdM));
        // Gently nudge velocity estimate from Doppler relative velocity
        const obsVx = rad.relVx + evx;
        const obsVy = rad.relVy + evy;
        tr.filter.fx.v = tr.filter.fx.v * 0.7 + obsVx * 0.3;
        tr.filter.fy.v = tr.filter.fy.v * 0.7 + obsVy * 0.3;
        if (!cam && !lid) tr.confidence = Math.max(0.45, tr.confidence * 0.85);
        sources.push('Radar');
      }
      tr.sources = sources;
    }

    // Prune stale tracks and emit immutable FusedTrack snapshot
    const out: FusedTrack[] = [];
    for (const [id, tr] of this.tracks.entries()) {
      if (tr.missedFrames > this.maxCoastFrames) {
        this.tracks.delete(id);
        continue;
      }
      const st = tr.filter.state;
      const coastPenalty = tr.missedFrames * 0.25;
      out.push({
        trackId: id,
        kind: tr.kind,
        rawX: tr.rawX,
        rawY: tr.rawY,
        estX: st.x,
        estY: st.y,
        estVx: st.vx,
        estVy: st.vy,
        stdX: Math.min(4.5, Math.sqrt(Math.max(1e-4, tr.filter.fx.p00)) + coastPenalty),
        stdY: Math.min(4.5, Math.sqrt(Math.max(1e-4, tr.filter.fy.p00)) + coastPenalty),
        confidence: tr.missedFrames > 0 ? Math.max(0.15, tr.confidence - tr.missedFrames * 0.04) : tr.confidence,
        missedFrames: tr.missedFrames,
        occluded: tr.occluded || tr.missedFrames > 0,
        sources: tr.sources,
      });
    }
    return out;
  }
}
