import { describe, expect, it, vi } from 'vitest';
import { CORRIDOR_LIST } from '../src/core/roadSpline.ts';
import type { ActorKind, PolicyId, WeatherId } from '../src/core/types.ts';
import { drawCorridorEnvironment, drawWeatherOverlay } from '../src/game/corridorRenderer.ts';
import { drawEgoVehicle, drawSharedBenchCar, drawTrafficVehicle } from '../src/game/vehicleRenderer.ts';

function makeMockCtx() {
  const shadowSet = vi.fn();
  const noop = vi.fn();
  const grad = { addColorStop: noop };
  const raw: Record<string, unknown> = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fillRect: noop,
    strokeRect: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    setLineDash: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    measureText: (t: string) => ({ width: t.length * 6 }),
  };
  Object.defineProperty(raw, 'shadowBlur', {
    get: () => 0,
    set: shadowSet,
  });
  return { ctx: raw as unknown as CanvasRenderingContext2D, shadowSet };
}

describe('Craft Pass 2 — Vehicle & Corridor Vector Renderers', () => {
  it('draws all PolicyIds & ActorKinds cleanly with zero shadowBlur overhead', () => {
    const { ctx, shadowSet } = makeMockCtx();
    const policies: PolicyId[] = ['math', 'neat', 'clone', 'rl', 'manual'];
    const weathers: WeatherId[] = ['dry', 'wet', 'fog', 'monsoon'];
    const kinds: ActorKind[] = [
      'sedan',
      'bus',
      'auto',
      'scooter',
      'truck-stalled',
      'wrong-way-scooter',
      'cone',
      'puddle',
      'cow',
    ];

    for (const p of policies) {
      for (const w of weathers) {
        expect(() =>
          drawEgoVehicle({
            ctx,
            x: 180,
            y: 300,
            yaw: 0.08,
            widthPx: 22,
            lengthPx: 48,
            accentColor: '#38bdf8',
            policy: p,
            isFocus: true,
            crashed: false,
            aLong: -3.2,
            deltaRad: 0.12,
            weather: w,
            timeSec: 1.5,
          })
        ).not.toThrow();
      }
    }

    for (const kind of kinds) {
      expect(() =>
        drawTrafficVehicle({
          ctx,
          x: 140,
          y: 220,
          yaw: 0,
          widthPx: 20,
          lengthPx: 46,
          kind,
          accentColor: '#f59e0b',
          occluded: false,
          speedMs: 12,
          lateralVel: 0.5,
          timeSec: 2.0,
        })
      ).not.toThrow();
    }

    expect(() => drawSharedBenchCar(ctx, 100, 100, 0, 40, 18, '#38bdf8', 'UNIT 404 (YOU)')).not.toThrow();
    expect(() => drawSharedBenchCar(ctx, 100, 100, 0, 56, 24, '#f43f5e', 'STALLED TRUCK')).not.toThrow();
    expect(shadowSet).not.toHaveBeenCalled();
  });

  it('draws every corridor environment and weather mode safely on mock 2D context', () => {
    const { ctx } = makeMockCtx();
    const weathers: WeatherId[] = ['dry', 'wet', 'fog', 'monsoon'];
    for (const c of CORRIDOR_LIST) {
      for (const weather of weathers) {
        expect(() =>
          drawCorridorEnvironment({
            ctx,
            w: 390,
            h: 640,
            scale: 12,
            uiScale: 0.85,
            corridorId: c.id,
            weather,
            sStart: 0,
            sEnd: 120,
            halfW: (c.lanes * c.laneWidth) / 2,
            toScreen: (wx, wy) => ({ x: 195 + wy * 12, y: 450 - wx * 4 }),
          })
        ).not.toThrow();
        expect(() => drawWeatherOverlay(ctx, 390, 640, weather, 24)).not.toThrow();
      }
    }
  });
});
