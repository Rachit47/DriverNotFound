import { clamp, wrapAngle } from '../physics.ts';
import type { VehicleState } from '../types.ts';
import type { WorldModelSnapshot } from './worldModel.ts';

const ADAPTER_RAY_ANGLES = [-0.38, -0.08, 0, 0.08, 0.38];
const RAY_MAX_M = 68;

function sanitize(val: number, fallback: number, lo: number, hi: number): number {
  if (!Number.isFinite(val)) return fallback;
  return clamp(val, lo, hi);
}

/**
 * Ray-circle distance from estimated ego pose against perceived tracks
 * (either raw noisy detections or Kalman-fused world-model tracks).
 */
function projectTracksToRayDist(
  egoX: number,
  egoY: number,
  egoYaw: number,
  relAngle: number,
  tracks: readonly { x: number; y: number; r: number }[]
): number {
  const ang = egoYaw + relAngle;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  let best = RAY_MAX_M;
  for (const tr of tracks) {
    const fx = tr.x - egoX;
    const fy = tr.y - egoY;
    const proj = fx * dx + fy * dy;
    if (proj <= 0 || proj > best) continue;
    const perp2 = fx * fx + fy * fy - proj * proj;
    const r2 = tr.r * tr.r;
    if (perp2 <= r2) {
      const hitDist = Math.max(0.5, proj - Math.sqrt(Math.max(0, r2 - perp2)));
      if (hitDist < best) best = hitDist;
    }
  }
  return clamp(best / RAY_MAX_M, 0, 1);
}

export interface ObservationV1Input {
  ego: VehicleState;
  roadYaw: number;
  halfRoadWidth: number;
  worldModel?: WorldModelSnapshot;
}

/**
 * Versioned 9-input ObservationV1 adapter.
 * Keeps ALL existing saved Clone MLPs, NEAT Champions, Classical Math, and Risk Heuristic
 * models running seamlessly across Ground Truth, Raw Noisy, Fused Kalman, and Degraded modes
 * with guaranteed zero NaN / Infinity values.
 */
export function buildObservationV1(input: ObservationV1Input): Float32Array {
  const { ego, roadYaw, halfRoadWidth, worldModel } = input;
  const feats = new Float32Array(9);
  const safeHalfW = Math.max(1, Number.isFinite(halfRoadWidth) ? halfRoadWidth : 7);

  if (!worldModel || worldModel.mode === 'ground-truth') {
    feats[0] = sanitize(ego.rayDists[1] ?? 1, 1, 0, 1);
    feats[1] = sanitize(ego.rayDists[3] ?? 1, 1, 0, 1);
    feats[2] = sanitize(ego.rayDists[4] ?? 1, 1, 0, 1);
    feats[3] = sanitize(ego.rayDists[5] ?? 1, 1, 0, 1);
    feats[4] = sanitize(ego.rayDists[7] ?? 1, 1, 0, 1);
    feats[5] = sanitize(ego.v / 32, 0, 0, 1.5);
    feats[6] = sanitize(ego.d / safeHalfW, 0, -1.5, 1.5);
    feats[7] = sanitize(wrapAngle(ego.yaw - roadYaw) / 0.8, 0, -1.5, 1.5);
    feats[8] = sanitize(ego.mu, 0.85, 0.2, 1.0);
    return feats;
  }

  const useRaw = worldModel.mode === 'raw-noisy';
  const pose = worldModel.egoPoseEstimate;
  const perceivedTracks = worldModel.tracks.map((tr) => ({
    x: useRaw ? tr.rawX : tr.estX,
    y: useRaw ? tr.rawY : tr.estY,
    r: useRaw ? 2.1 : 2.1 + Math.min(0.8, (tr.stdX + tr.stdY) * 0.25),
  }));

  for (let i = 0; i < 5; i++) {
    const projected = projectTracksToRayDist(
      pose.x,
      pose.y,
      pose.yaw,
      ADAPTER_RAY_ANGLES[i],
      perceivedTracks
    );
    feats[i] = sanitize(projected, 1, 0, 1);
  }

  feats[5] = sanitize(pose.v / 32, 0, 0, 1.5);
  feats[6] = sanitize(ego.d / safeHalfW, 0, -1.5, 1.5);
  feats[7] = sanitize(wrapAngle(pose.yaw - roadYaw) / 0.8, 0, -1.5, 1.5);
  feats[8] = sanitize(ego.mu, 0.85, 0.2, 1.0);
  return feats;
}
