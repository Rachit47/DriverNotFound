export interface CameraLayoutInput {
  width: number;
  height: number;
  halfRoadWidthMeters: number;
  showTouchPedals?: boolean;
}

export interface CameraLayout {
  scale: number;
  egoScreenY: number;
  uiScale: number;
  dprCap: number;
  corridorSpanMeters: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Pure-TS aspect-aware camera projection solver for HighwayCanvas.
 * Guarantees full road width + shoulders + curve margin fit cleanly inside `width`
 * across 320px phones, landscape phones, tablets, laptops, and 4K ultrawides.
 */
export function solveCameraLayout(input: CameraLayoutInput): CameraLayout {
  const w = Math.max(240, Number.isFinite(input.width) ? input.width : 800);
  const h = Math.max(200, Number.isFinite(input.height) ? input.height : 500);
  const halfW = Math.max(3, Number.isFinite(input.halfRoadWidthMeters) ? input.halfRoadWidthMeters : 7);

  const corridorSpanMeters = halfW * 2 + 10;
  const widthBasedScale = (w * 0.86) / corridorSpanMeters;
  const heightBasedScale = h / 46;
  const scale = clamp(Math.min(widthBasedScale, heightBasedScale * 1.45), 4.8, 18.0);

  let egoScreenY = h < 300 ? h * 0.60 : h < 420 ? h * 0.68 : w < 520 ? h * 0.70 : h * 0.74;
  if (input.showTouchPedals) {
    egoScreenY = Math.min(egoScreenY, h - Math.max(82, h * 0.24));
    egoScreenY = Math.max(h * 0.44, egoScreenY);
  }

  const uiScale = clamp(w / 520, 0.78, 1.15);
  const dprCap = w < 500 ? 2 : 2.5;

  return {
    scale,
    egoScreenY,
    uiScale,
    dprCap,
    corridorSpanMeters,
  };
}
