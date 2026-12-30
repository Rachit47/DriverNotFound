import type { TrafficActor, VehicleState } from '../types.ts';
import type { FusedTrack } from './fusionTracker.ts';
import type { PerceptionQualityMode, SensorSuiteFrame } from './sensors.ts';

export interface OccludedZone {
  sourceActorId: string;
  x: number;
  y: number;
  width: number;
  length: number;
}

export interface WorldModelStats {
  cameraDetections: number;
  lidarReturns: number;
  radarDetections: number;
  fusedTracks: number;
  occludedTracks: number;
  cameraBlinded: boolean;
  meanUncertaintyM: number;
}

/**
 * Snapshot representing what Unit 404 believes about the surrounding road
 * (distinct from exact ground truth inside HighwaySimulation).
 */
export interface WorldModelSnapshot {
  mode: PerceptionQualityMode;
  egoPoseEstimate: {
    x: number;
    y: number;
    yaw: number;
    v: number;
    driftM: number;
  };
  tracks: FusedTrack[];
  occludedZones: OccludedZone[];
  stats: WorldModelStats;
}

export function buildWorldModelSnapshot(
  ego: VehicleState,
  actors: readonly TrafficActor[],
  suite: SensorSuiteFrame,
  tracks: FusedTrack[]
): WorldModelSnapshot {
  const occludedZones: OccludedZone[] = [];
  for (const a of actors) {
    if (!a.occludes) continue;
    const dist = Math.hypot(a.x - ego.x, a.y - ego.y);
    if (dist <= 95) {
      occludedZones.push({
        sourceActorId: a.id,
        x: a.x,
        y: a.y,
        width: a.width,
        length: a.length,
      });
    }
  }

  let uncSum = 0;
  let occCount = 0;
  for (const tr of tracks) {
    uncSum += (tr.stdX + tr.stdY) * 0.5;
    if (tr.occluded) occCount += 1;
  }

  return {
    mode: suite.mode,
    egoPoseEstimate: {
      x: suite.imu.egoX,
      y: suite.imu.egoY,
      yaw: suite.imu.egoYaw,
      v: suite.imu.egoV,
      driftM: suite.imu.driftM,
    },
    tracks,
    occludedZones,
    stats: {
      cameraDetections: suite.camera.length,
      lidarReturns: suite.lidar.length,
      radarDetections: suite.radar.length,
      fusedTracks: tracks.length,
      occludedTracks: occCount,
      cameraBlinded: suite.cameraBlinded,
      meanUncertaintyM: tracks.length > 0 ? uncSum / tracks.length : 0,
    },
  };
}
