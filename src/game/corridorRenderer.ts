import { CORRIDORS, sampleRoad } from '../core/roadSpline.ts';
import type { CorridorId, WeatherId } from '../core/types.ts';

export interface CorridorDrawArgs {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  scale: number;
  uiScale: number;
  corridorId: CorridorId;
  weather: WeatherId;
  sStart: number;
  sEnd: number;
  halfW: number;
  toScreen: (wx: number, wy: number) => { x: number; y: number };
}

/**
 * Distinct Indian Highway & City Corridor renderer.
 * Keeps asphalt calm and dark so sensor rays and cars remain effortless to read.
 */
export function drawCorridorEnvironment(args: CorridorDrawArgs): void {
  const { ctx, w, h, scale, uiScale, corridorId, weather, sStart, sEnd, halfW, toScreen } = args;
  const corridor = CORRIDORS[corridorId];
  const step = 3;
  const isWet = weather === 'wet' || weather === 'monsoon';

  const leftEdge: { x: number; y: number }[] = [];
  const rightEdge: { x: number; y: number }[] = [];
  const shoulderW = halfW + 1.5;
  const shLeft: { x: number; y: number }[] = [];
  const shRight: { x: number; y: number }[] = [];

  for (let s = sStart; s <= sEnd; s += step) {
    const c = sampleRoad(corridorId, s);
    const nx = -Math.sin(c.yaw);
    const ny = Math.cos(c.yaw);
    leftEdge.push(toScreen(c.x - nx * halfW, c.y - ny * halfW));
    rightEdge.push(toScreen(c.x + nx * halfW, c.y + ny * halfW));
    shLeft.push(toScreen(c.x - nx * shoulderW, c.y - ny * shoulderW));
    shRight.push(toScreen(c.x + nx * shoulderW, c.y + ny * shoulderW));
  }

  // Subtle environment backdrop band outside road per corridor
  if (corridorId === 'mumbai-sea-link') {
    // Deep Arabian Sea tint beside coastal concrete bridge
    ctx.fillStyle = isWet ? '#04121d' : '#051926';
    ctx.fillRect(0, 0, w, h);
  } else if (corridorId === 'agra-lucknow') {
    // Open green-slate expressway verge
    ctx.fillStyle = '#060c0b';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#05080d';
    ctx.fillRect(0, 0, w, h);
  }

  // Subtle architectural background grid (low contrast)
  ctx.strokeStyle = 'rgba(148,163,184,0.035)';
  ctx.lineWidth = 1;
  const gStep = Math.max(24, scale * 10);
  const offY = ((sStart * scale) % gStep + gStep) % gStep;
  for (let gy = offY; gy < h; gy += gStep) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Shoulder apron
  ctx.fillStyle = corridorId === 'mumbai-sea-link' ? '#0f1724' : '#0a0f17';
  ctx.beginPath();
  shLeft.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  for (let i = shRight.length - 1; i >= 0; i--) ctx.lineTo(shRight[i].x, shRight[i].y);
  ctx.closePath();
  ctx.fill();

  // Main road surface: Direction A matte NH tarmac in dry/fog; Direction B deep monsoon asphalt ONLY in rain!
  ctx.fillStyle = isWet
    ? '#121826'
    : corridorId === 'mumbai-sea-link'
      ? '#1a232d'
      : '#1f252b';
  ctx.beginPath();
  leftEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  for (let i = rightEdge.length - 1; i >= 0; i--) ctx.lineTo(rightEdge[i].x, rightEdge[i].y);
  ctx.closePath();
  ctx.fill();

  // Corridor-specific edge / median treatments
  if (corridorId === 'mumbai-sea-link') {
    // Coastal concrete parapets
    ctx.strokeStyle = 'rgba(203,213,225,0.45)';
    ctx.lineWidth = Math.max(2.6, 3.2 * uiScale);
    ctx.beginPath();
    shLeft.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
    ctx.beginPath();
    shRight.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    // Diagonal cable-stayed bridge shadows drifting across tarmac
    ctx.strokeStyle = 'rgba(56,189,248,0.08)';
    ctx.lineWidth = Math.max(6, 10 * uiScale);
    for (let ms = Math.floor(sStart / 28) * 28; ms <= sEnd; ms += 28) {
      const c = sampleRoad(corridorId, ms);
      const nx = -Math.sin(c.yaw);
      const ny = Math.cos(c.yaw);
      const pL = toScreen(c.x - nx * halfW, c.y - ny * halfW);
      const pR = toScreen(c.x + nx * halfW + 10, c.y + ny * halfW);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y + 18);
      ctx.stroke();
    }
  } else if (corridorId === 'bengaluru-orr') {
    // Urban shoulder border + metro concrete median pillars along left edge
    ctx.strokeStyle = 'rgba(148,163,184,0.34)';
    ctx.lineWidth = Math.max(2, 2.4 * uiScale);
    ctx.beginPath();
    shLeft.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
    ctx.beginPath();
    shRight.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    for (let ms = Math.floor(sStart / 24) * 24; ms <= sEnd; ms += 24) {
      const c = sampleRoad(corridorId, ms);
      const nx = -Math.sin(c.yaw);
      const ny = Math.cos(c.yaw);
      const pPillar = toScreen(c.x - nx * (halfW + 1.15), c.y - ny * (halfW + 1.15));
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(pPillar.x - 5 * uiScale, pPillar.y - 5 * uiScale, 10 * uiScale, 10 * uiScale, 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (corridorId === 'agra-lucknow') {
    // Dark-green median divider strip on high-speed expressway
    ctx.strokeStyle = 'rgba(34,197,94,0.42)';
    ctx.lineWidth = Math.max(3, 4.2 * uiScale);
    ctx.beginPath();
    shLeft.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226,232,240,0.4)';
    ctx.lineWidth = Math.max(1.8, 2.2 * uiScale);
    ctx.beginPath();
    shRight.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
  } else {
    // Hyderabad ORR / Indore Super Corridor / Sector-09 / NH-909:
    // Authentic alternating yellow-and-black Indian median kerbs!
    const kerbSeg = 6;
    for (let ms = Math.floor(sStart / kerbSeg) * kerbSeg; ms <= sEnd; ms += kerbSeg) {
      const c1 = sampleRoad(corridorId, ms);
      const c2 = sampleRoad(corridorId, ms + kerbSeg);
      const nx1 = -Math.sin(c1.yaw);
      const ny1 = Math.cos(c1.yaw);
      const nx2 = -Math.sin(c2.yaw);
      const ny2 = Math.cos(c2.yaw);
      const yellow = Math.floor(ms / kerbSeg) % 2 === 0;
      // Kerb yellow #f2b705 is strictly for road art only (never buttons, text, or status)
      ctx.strokeStyle = yellow ? '#f2b705' : '#14181c';
      ctx.lineWidth = Math.max(2.6, 3.2 * uiScale);
      const l1 = toScreen(c1.x - nx1 * (halfW + 0.55), c1.y - ny1 * (halfW + 0.55));
      const l2 = toScreen(c2.x - nx2 * (halfW + 0.55), c2.y - ny2 * (halfW + 0.55));
      ctx.beginPath();
      ctx.moveTo(l1.x, l1.y);
      ctx.lineTo(l2.x, l2.y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(217,138,74,0.34)';
    ctx.lineWidth = Math.max(1.8, 2.2 * uiScale);
    ctx.beginPath();
    shRight.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    // Subtle warm street-lamp shoulder pools
    for (let ms = Math.floor(sStart / 38) * 38; ms <= sEnd; ms += 38) {
      const c = sampleRoad(corridorId, ms);
      const nx = -Math.sin(c.yaw);
      const ny = Math.cos(c.yaw);
      const pLamp = toScreen(c.x + nx * (halfW + 0.4), c.y + ny * (halfW + 0.4));
      const g = ctx.createRadialGradient(pLamp.x, pLamp.y, 1, pLamp.x, pLamp.y, Math.max(18, scale * 3.4));
      g.addColorStop(0, 'rgba(251,191,36,0.12)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pLamp.x, pLamp.y, Math.max(18, scale * 3.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp inner white asphalt edge lines
  ctx.strokeStyle = 'rgba(226,232,240,0.48)';
  ctx.lineWidth = Math.max(1.3, 1.7 * uiScale);
  ctx.beginPath();
  leftEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();
  ctx.beginPath();
  rightEdge.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  // Dashed lane dividers
  ctx.strokeStyle = 'rgba(203,213,225,0.22)';
  ctx.lineWidth = Math.max(1, 1.4 * uiScale);
  ctx.setLineDash([scale * 2.1, scale * 2.7]);
  for (let ln = 1; ln < corridor.lanes; ln++) {
    const d = -halfW + ln * corridor.laneWidth;
    ctx.beginPath();
    for (let s = sStart; s <= sEnd; s += step) {
      const c = sampleRoad(corridorId, s);
      const nx = -Math.sin(c.yaw);
      const ny = Math.cos(c.yaw);
      const pt = toScreen(c.x + nx * d, c.y + ny * d);
      if (s === sStart) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Subtle forward lane arrows every 45 m
  ctx.fillStyle = 'rgba(226,232,240,0.11)';
  for (let ms = Math.ceil(sStart / 45) * 45; ms <= sEnd; ms += 45) {
    if (ms < 0) continue;
    const c = sampleRoad(corridorId, ms);
    const nx = -Math.sin(c.yaw);
    const ny = Math.cos(c.yaw);
    for (let ln = 0; ln < corridor.lanes; ln++) {
      const d = -halfW + (ln + 0.5) * corridor.laneWidth;
      const pt = toScreen(c.x + nx * d, c.y + ny * d);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(c.yaw);
      const ah = Math.max(5, scale * 0.9);
      const aw = Math.max(3, scale * 0.48);
      ctx.beginPath();
      ctx.moveTo(0, -ah);
      ctx.lineTo(aw, 0);
      ctx.lineTo(aw * 0.35, 0);
      ctx.lineTo(aw * 0.35, ah * 0.7);
      ctx.lineTo(-aw * 0.35, ah * 0.7);
      ctx.lineTo(-aw * 0.35, 0);
      ctx.lineTo(-aw, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Distance markers along shoulder (only when enough width exists)
  if (w >= 340) {
    ctx.fillStyle = 'rgba(203,213,225,0.36)';
    ctx.font = `600 ${Math.round(9.5 * uiScale)}px ui-monospace, monospace`;
    ctx.textAlign = 'right';
    for (let ms = Math.ceil(sStart / 50) * 50; ms <= sEnd; ms += 50) {
      if (ms < 0) continue;
      const c = sampleRoad(corridorId, ms);
      const pt = toScreen(c.x, c.y - halfW - 1.6);
      if (pt.x > 26) ctx.fillText(`${ms}m`, pt.x, pt.y);
    }
  }
}

export function drawWeatherOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: WeatherId,
  tick: number
): void {
  if (weather === 'fog') {
    const grd = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    grd.addColorStop(0, 'rgba(203,213,225,0.28)');
    grd.addColorStop(0.55, 'rgba(148,163,184,0.09)');
    grd.addColorStop(1, 'rgba(203,213,225,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h * 0.56);
  } else if (weather === 'monsoon') {
    ctx.strokeStyle = 'rgba(186,230,253,0.18)';
    ctx.lineWidth = 1;
    const dropOff = (tick * 11) % 36;
    ctx.beginPath();
    for (let rx = -10; rx < w + 10; rx += 42) {
      for (let ry = -36 + dropOff; ry < h; ry += 54) {
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 14);
      }
    }
    ctx.stroke();
  }
}
