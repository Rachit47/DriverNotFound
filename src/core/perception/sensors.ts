import { clamp, wrapAngle } from '../physics.ts';
import type { Mulberry32 } from '../prng.ts';
import { isPointOccludedByCircle } from '../sensorsKalman.ts';
import type { ActorKind, TrafficActor, VehicleState, WeatherId } from '../types.ts';

export type PerceptionQualityMode =
  | 'ground-truth'
  | 'raw-noisy'
  | 'fused-kalman'
  | 'degraded';

export interface SimulatedCameraDetection {
  source: 'Simulated Camera';
  actorId: string;
  kind: ActorKind;
  x: number;
  y: number;
  confidence: number;
  occluded: boolean;
}

export interface SimulatedLidarReturn {
  source: 'Simulated LiDAR';
  actorId: string;
  x: number;
  y: number;
  rangeM: number;
  bearingRad: number;
  stdM: number;
  occluded: boolean;
}

export interface SimulatedRadarDetection {
  source: 'Simulated Radar';
  actorId: string;
  x: number;
  y: number;
  rangeM: number;
  relVx: number;
  relVy: number;
  stdM: number;
}

export interface SimulatedImuSample {
  source: 'Simulated IMU & Odometry';
  egoX: number;
  egoY: number;
  egoYaw: number;
  egoV: number;
  yawRateRadS: number;
  aLong: number;
  aLat: number;
  driftM: number;
}

export interface SensorSuiteFrame {
  mode: PerceptionQualityMode;
  weather: WeatherId;
  cameraBlinded: boolean;
  camera: SimulatedCameraDetection[];
  lidar: SimulatedLidarReturn[];
  radar: SimulatedRadarDetection[];
  imu: SimulatedImuSample;
}

/**
 * Deterministic multi-sensor simulation suite (Simulated Camera, LiDAR, Radar, IMU/Odometry).
 * Explicitly zero DOM/React imports, seeded strictly via Mulberry32.
 */
export function sampleSensorSuite(
  ego: VehicleState,
  actors: readonly TrafficActor[],
  weather: WeatherId,
  baseNoiseStd: number,
  baseDropoutRate: number,
  rng: Mulberry32,
  mode: PerceptionQualityMode
): SensorSuiteFrame {
  const weatherRain = weather === 'wet' ? 1.25 : weather === 'monsoon' ? 1.85 : weather === 'fog' ? 1.55 : 1.0;
  const cameraBlinded = mode === 'degraded' || (weather === 'fog' && baseNoiseStd >= 0.65);

  const camNoise = mode === 'ground-truth'
    ? 0
    : Math.max(0.35, baseNoiseStd * 2.2) * weatherRain * (cameraBlinded ? 2.6 : 1.0);
  const camDrop = mode === 'ground-truth'
    ? 0
    : clamp(baseDropoutRate + (cameraBlinded ? 0.58 : weather === 'monsoon' ? 0.16 : weather === 'fog' ? 0.28 : 0.04), 0, 0.92);

  const lidarNoise = mode === 'ground-truth'
    ? 0
    : Math.max(0.22, baseNoiseStd * 1.45) * (weather === 'monsoon' ? 1.7 : weather === 'fog' ? 1.45 : 1.0);
  const lidarDrop = mode === 'ground-truth'
    ? 0
    : clamp(baseDropoutRate + (weather === 'monsoon' ? 0.18 : weather === 'fog' ? 0.14 : 0.02), 0, 0.75);

  // Millimetre-wave radar stays noticeably resilient through fog & rain
  const radarNoise = mode === 'ground-truth'
    ? 0
    : Math.max(0.3, baseNoiseStd * 1.15) * (weather === 'monsoon' ? 1.18 : 1.0);
  const radarDrop = mode === 'ground-truth'
    ? 0
    : clamp(baseDropoutRate * 0.4 + 0.01, 0, 0.35);

  const occluders = actors.filter((a) => a.occludes);
  const camera: SimulatedCameraDetection[] = [];
  const lidar: SimulatedLidarReturn[] = [];
  const radar: SimulatedRadarDetection[] = [];

  for (const a of actors) {
    if (!a.solid) continue;
    const dx = a.x - ego.x;
    const dy = a.y - ego.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 95) continue;

    let occluded = false;
    if (!a.occludes) {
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
          occluded = true;
          break;
        }
      }
    }

    const bearing = wrapAngle(Math.atan2(dy, dx) - ego.yaw);

    // 1. Simulated Camera (range + weather glare/fog + occlusion sensitive)
    if (!occluded && dist < 76 && rng.next() >= camDrop) {
      const conf = clamp(
        (cameraBlinded ? 0.32 : 0.96) - dist / 140 - (weather === 'monsoon' ? 0.18 : weather === 'fog' ? 0.28 : 0),
        0.1,
        0.99
      );
      camera.push({
        source: 'Simulated Camera',
        actorId: a.id,
        kind: a.kind,
        x: a.x + (camNoise > 0 ? rng.gaussian(0, camNoise) : 0),
        y: a.y + (camNoise > 0 ? rng.gaussian(0, camNoise) : 0),
        confidence: conf,
        occluded: false,
      });
    }

    // 2. Simulated LiDAR (sharp geometry, blocked by tall occluders, rain scatter)
    if (!occluded && dist < 82 && rng.next() >= lidarDrop) {
      const lx = a.x + (lidarNoise > 0 ? rng.gaussian(0, lidarNoise) : 0);
      const ly = a.y + (lidarNoise > 0 ? rng.gaussian(0, lidarNoise) : 0);
      lidar.push({
        source: 'Simulated LiDAR',
        actorId: a.id,
        x: lx,
        y: ly,
        rangeM: Math.hypot(lx - ego.x, ly - ego.y),
        bearingRad: bearing,
        stdM: lidarNoise,
        occluded: false,
      });
    }

    // 3. Simulated Radar (rain/fog resilient, provides Doppler relative velocity)
    if (dist < 92 && rng.next() >= radarDrop) {
      const rx = a.x + (radarNoise > 0 ? rng.gaussian(0, radarNoise) : 0);
      const ry = a.y + (radarNoise > 0 ? rng.gaussian(0, radarNoise) : 0);
      const avx = Math.cos(a.yaw) * a.v;
      const avy = Math.sin(a.yaw) * a.v;
      const evx = Math.cos(ego.yaw) * ego.v;
      const evy = Math.sin(ego.yaw) * ego.v;
      radar.push({
        source: 'Simulated Radar',
        actorId: a.id,
        x: rx,
        y: ry,
        rangeM: Math.hypot(rx - ego.x, ry - ego.y),
        relVx: avx - evx + (radarNoise > 0 ? rng.gaussian(0, radarNoise * 0.4) : 0),
        relVy: avy - evy + (radarNoise > 0 ? rng.gaussian(0, radarNoise * 0.4) : 0),
        stdM: radarNoise,
      });
    }
  }

  // 4. Simulated IMU & Wheel Odometry (wet wheel-slip introduces slight pose drift)
  const slipDrift = mode === 'ground-truth'
    ? 0
    : (ego.slipping ? 0.42 : 0.08) * (weather === 'monsoon' ? 1.8 : 1.0) * (mode === 'degraded' ? 1.5 : 1.0);
  const imu: SimulatedImuSample = {
    source: 'Simulated IMU & Odometry',
    egoX: ego.x + (slipDrift > 0 ? rng.gaussian(0, slipDrift) : 0),
    egoY: ego.y + (slipDrift > 0 ? rng.gaussian(0, slipDrift * 0.6) : 0),
    egoYaw: ego.yaw + (slipDrift > 0 ? rng.gaussian(0, slipDrift * 0.025) : 0),
    egoV: Math.max(0, ego.v + (slipDrift > 0 ? rng.gaussian(0, slipDrift * 0.35) : 0)),
    yawRateRadS: ego.wheelbase > 0.1 ? (ego.v / ego.wheelbase) * Math.tan(ego.delta) : 0,
    aLong: ego.aLong,
    aLat: ego.aLat,
    driftM: slipDrift,
  };

  return {
    mode,
    weather,
    cameraBlinded,
    camera,
    lidar,
    radar,
    imu,
  };
}
