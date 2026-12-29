import type { Mulberry32 } from '../../core/prng.ts';
import type { Kalman1D, OccupancyGrid } from '../../core/sensorsKalman.ts';
import type { HighwaySimulation } from '../../core/simulation.ts';
import type { AdamVsGdState, OverfitResult } from './realLabEngines.ts';

export interface CapstoneProgressInfo {
  completedUnits: string[];
  missionStars: number;
  hasClone: boolean;
  hasNeat: boolean;
}

export interface BenchTelemetry {
  items: { k: string; v: string; c?: string }[];
  goalsHit: string[];
}

export interface BenchState {
  pidState: { integral: number; prevError: number };
  pidSpeed: number;
  pidTrace: number[];
  rng: Mulberry32;
  kalman: Kalman1D;
  histBins: Float32Array;
  ringPos: number[];
  ringVel: number[];
  particles: { x: number; y: number; w: number }[];
  truePosX: number;
  marbleX: number;
  marbleV: number;
  ppX: number;
  ppY: number;
  ppYaw: number;
  ppTrail: { x: number; y: number }[];
  grid: OccupancyGrid;
  walls: Set<string>;
  extraCars: { x: number; y: number }[];
  cellTouchedCount: number;
  adamState?: AdamVsGdState;
  lastAdamKey?: string;
  overfitCache?: OverfitResult;
  fourSim?: HighwaySimulation;
  fourSimKey?: string;
  emaLatencyUs?: number[];
  capstone?: CapstoneProgressInfo;
}

export interface BenchFrameArgs {
  unitId: string;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  t: number;
  p: Record<string, number>;
  state: BenchState;
  onParamChange: (id: string, value: number) => void;
  drawCarTop: (
    cx: number,
    cy: number,
    yaw: number,
    len: number,
    wid: number,
    color: string,
    label?: string
  ) => void;
}

export function drawBenchGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(180,194,214,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

export function drawBenchCarTop(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  yaw: number,
  len: number,
  wid: number,
  color: string,
  label?: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(yaw);
  ctx.fillStyle = '#121822';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-len / 2, -wid / 2, len, wid, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillRect(len * 0.14, -wid * 0.32, len * 0.24, wid * 0.64);
  ctx.restore();
  if (label) {
    ctx.fillStyle = '#b6c2d4';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy - wid * 0.8 - 4);
  }
}
