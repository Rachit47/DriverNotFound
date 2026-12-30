import { useEffect, useRef } from 'react';
import { Mulberry32 } from '../core/prng.ts';
import { Kalman1D, OccupancyGrid } from '../core/sensorsKalman.ts';
import { useAppStore } from '../store/useAppStore.ts';
import type { UnitSpec } from './curriculum.ts';
import {
  drawBenchCarTop,
  drawBenchGrid,
  type BenchState,
  type BenchTelemetry,
} from './benches/drawHelpers.ts';
import { renderModule1Bench } from './benches/module1Bench.ts';
import { renderModule2Bench } from './benches/module2Bench.ts';
import { renderModule3Bench } from './benches/module3Bench.ts';
import { renderModule4Bench } from './benches/module4Bench.ts';
import { renderModule5Bench } from './benches/module5Bench.ts';

export type { BenchTelemetry };

interface Props {
  unit: UnitSpec;
  params: Record<string, number>;
  onParamChange: (id: string, value: number) => void;
  onTelemetry: (t: BenchTelemetry) => void;
}

/**
 * Slim High-DPI HTML5 Canvas Bench Shell powering all 35 Academy Studio Units.
 * Delegates per-module drawing cleanly to src/academy/benches/module{1..5}Bench.ts.
 * Pauses automatically when document.hidden === true.
 */
export function BenchCanvas({ unit, params, onParamChange, onTelemetry }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const onTelRef = useRef(onTelemetry);
  onTelRef.current = onTelemetry;
  const onParamRef = useRef(onParamChange);
  onParamRef.current = onParamChange;
  const completedUnits = useAppStore((s) => s.completedUnits);
  const missionStars = useAppStore((s) => s.missionStars);
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const capstoneRef = useRef({
    completedUnits,
    missionStars: Object.values(missionStars).reduce((a, b) => a + b, 0),
    hasClone: Boolean(cloneModel),
    hasNeat: Boolean(neatChampion),
  });
  capstoneRef.current = {
    completedUnits,
    missionStars: Object.values(missionStars).reduce((a, b) => a + b, 0),
    hasClone: Boolean(cloneModel),
    hasNeat: Boolean(neatChampion),
  };

  // Persistent interactive state shared across pointer events & animation frames
  const gridRef = useRef<OccupancyGrid>(new OccupancyGrid(16, 8));
  const wallsRef = useRef<Set<string>>(new Set(['7,2', '7,3', '7,4', '7,5', '10,1', '10,2', '10,3']));
  const extraCarsRef = useRef<{ x: number; y: number }[]>([]);
  const draggingSplitRef = useRef(false);
  const cellTouchedCountRef = useRef(0);

  useEffect(() => {
    cellTouchedCountRef.current = 0;
    extraCarsRef.current = [];
  }, [unit.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let w = 640;
    let h = 340;
    let t = 0;
    let lastReport = 0;

    const rng = new Mulberry32(4042026);
    const state: BenchState = {
      pidState: { integral: 0, prevError: 0 },
      pidSpeed: 48,
      pidTrace: [],
      rng,
      kalman: new Kalman1D(0, 14),
      histBins: new Float32Array(28),
      ringPos: Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2),
      ringVel: Array.from({ length: 24 }, () => 13.5),
      particles: Array.from({ length: 140 }, () => ({
        x: rng.range(0.18, 0.42),
        y: rng.range(0.32, 0.68),
        w: 1 / 140,
      })),
      truePosX: 0.25,
      marbleX: -1.6,
      marbleV: 0,
      ppX: 0.08,
      ppY: 0.5,
      ppYaw: 0,
      ppTrail: [],
      grid: gridRef.current,
      walls: wallsRef.current,
      extraCars: extraCarsRef.current,
      cellTouchedCount: cellTouchedCountRef.current,
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(280, rect.width);
      h = Math.max(240, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawCarTop = (
      cx: number,
      cy: number,
      yaw: number,
      len: number,
      wid: number,
      color: string,
      label?: string
    ) => drawBenchCarTop(ctx, cx, cy, yaw, len, wid, color, label);

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      if (document.hidden) return;
      t += 1 / 60;
      state.extraCars = extraCarsRef.current;
      state.cellTouchedCount = cellTouchedCountRef.current;
      state.capstone = capstoneRef.current;

      drawBenchGrid(ctx, w, h);

      const frameArgs = {
        unitId: unit.id,
        ctx,
        w,
        h,
        t,
        p: paramsRef.current,
        state,
        onParamChange: (id: string, val: number) => onParamRef.current(id, val),
        drawCarTop,
      };

      let result: BenchTelemetry;
      if (unit.moduleNum === 1) result = renderModule1Bench(frameArgs);
      else if (unit.moduleNum === 2) result = renderModule2Bench(frameArgs);
      else if (unit.moduleNum === 3) result = renderModule3Bench(frameArgs);
      else if (unit.moduleNum === 4) result = renderModule4Bench(frameArgs);
      else result = renderModule5Bench(frameArgs);

      if (now - lastReport > 140) {
        lastReport = now;
        onTelRef.current(result);
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [unit.id, unit.moduleNum]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>, isDown: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ry = (e.clientY - rect.top) / Math.max(1, rect.height);

    if (unit.id === '2.4') {
      if (isDown) {
        draggingSplitRef.current = true;
        canvas.setPointerCapture(e.pointerId);
      }
      if (draggingSplitRef.current) {
        onParamChange('splitPct', Math.max(5, Math.min(95, Math.round(rx * 100))));
      }
    } else if (isDown && unit.id === '2.3') {
      const col = Math.floor(((e.clientX - rect.left - 24) / Math.max(1, rect.width - 48)) * gridRef.current.cols);
      const row = Math.floor(((e.clientY - rect.top - 24) / Math.max(1, rect.height - 48)) * gridRef.current.rows);
      if (col >= 0 && row >= 0 && col < gridRef.current.cols && row < gridRef.current.rows) {
        gridRef.current.updateCell(col, row, true, paramsRef.current.hitStrength ?? 0.9);
        cellTouchedCountRef.current++;
      }
    } else if (isDown && unit.id === '3.5') {
      const col = Math.floor(((e.clientX - rect.left - 20) / Math.max(1, rect.width - 40)) * 16);
      const row = Math.floor(((e.clientY - rect.top - 24) / Math.max(1, rect.height - 44)) * 8);
      if (col >= 0 && row >= 0 && col < 16 && row < 8 && !(col === 1 && row === 4) && !(col === 14 && row === 4)) {
        const k = `${col},${row}`;
        if (wallsRef.current.has(k)) wallsRef.current.delete(k);
        else wallsRef.current.add(k);
      }
    } else if (isDown && unit.id === '3.1') {
      for (let i = 0; i < 6; i++) {
        extraCarsRef.current.push({
          x: Math.max(0.06, Math.min(0.94, rx + (i - 2.5) * 0.015)),
          y: Math.max(0.08, Math.min(0.92, ry + ((i % 3) - 1) * 0.025)),
        });
      }
    }
  };

  const interactiveUnits = unit.id === '2.3' || unit.id === '2.4' || unit.id === '3.1' || unit.id === '3.5';

  return (
    <canvas
      ref={canvasRef}
      style={{ touchAction: interactiveUnits ? 'none' : 'pan-y' }}
      className={`w-full h-full block select-none ${interactiveUnits ? 'cursor-crosshair' : 'cursor-default'}`}
      onPointerDown={(e) => handlePointer(e, true)}
      onPointerMove={(e) => handlePointer(e, false)}
      onPointerUp={(e) => {
        draggingSplitRef.current = false;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerCancel={() => {
        draggingSplitRef.current = false;
      }}
    />
  );
}
