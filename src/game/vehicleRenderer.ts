import type { ActorKind, PolicyId, WeatherId } from '../core/types.ts';

export interface EgoVehicleDrawArgs {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  yaw: number;
  widthPx: number;
  lengthPx: number;
  accentColor: string;
  policy: PolicyId;
  isFocus: boolean;
  crashed: boolean;
  aLong: number;
  deltaRad: number;
  weather: WeatherId;
  timeSec: number;
  reducedMotion?: boolean;
}

export interface TrafficVehicleDrawArgs {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  yaw: number;
  widthPx: number;
  lengthPx: number;
  kind: ActorKind;
  accentColor: string;
  occluded: boolean;
  speedMs: number;
  lateralVel: number;
  timeSec: number;
}

/**
 * Shared top-down vector renderer for Unit 404 (ego EVs) and authentic Indian traffic.
 * Zero ctx.shadowBlur calls inside 60 Hz loops so budget Android phones stay at 60 FPS.
 */
export function drawEgoVehicle(args: EgoVehicleDrawArgs): void {
  const {
    ctx,
    x,
    y,
    yaw,
    widthPx,
    lengthPx,
    accentColor,
    isFocus,
    crashed,
    aLong,
    deltaRad,
    weather,
    timeSec,
    reducedMotion = false,
  } = args;

  const bw = Math.max(9, widthPx);
  const bl = Math.max(16, lengthPx);
  const bodyStroke = crashed ? '#f43f5e' : accentColor;
  const beamBoost = weather === 'fog' || weather === 'monsoon' ? 1.55 : weather === 'wet' ? 1.2 : 1.0;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(yaw);
  // Subtle §17 braking weight-shift (nose dips slightly forward under deceleration; zero physics change)
  if (!reducedMotion && aLong < -0.5) {
    const pitch = Math.min(0.06, Math.abs(aLong) * 0.006);
    ctx.scale(1 + pitch * 0.5, 1 - pitch);
    ctx.translate(0, -bl * pitch * 0.25);
  }
  ctx.globalAlpha = isFocus ? 1 : 0.78;

  // Soft forward headlight cones on focused autonomous EV
  if (isFocus && !crashed) {
    const beamLen = bl * (2.6 + (beamBoost - 1) * 1.4);
    const beamGrad = ctx.createLinearGradient(0, -bl * 0.45, 0, -beamLen);
    beamGrad.addColorStop(0, `rgba(248, 250, 252, ${Math.min(0.28, 0.14 * beamBoost)})`);
    beamGrad.addColorStop(0.45, `${accentColor}1c`);
    beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.36, -bl * 0.44);
    ctx.lineTo(-bw * 1.28, -beamLen);
    ctx.lineTo(bw * 1.28, -beamLen);
    ctx.lineTo(bw * 0.36, -bl * 0.44);
    ctx.closePath();
    ctx.fill();
  }

  // Contact shadow (cheap rounded rect, zero shadowBlur)
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.beginPath();
  ctx.roundRect(-bw * 0.52 + 2, -bl * 0.5 + 3, bw * 1.04, bl * 1.02, bw * 0.28);
  ctx.fill();

  // Compact side mirrors
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-bw * 0.62, -bl * 0.22, bw * 0.16, Math.max(2, bl * 0.07));
  ctx.fillRect(bw * 0.46, -bl * 0.22, bw * 0.16, Math.max(2, bl * 0.07));

  // Tapered aerodynamic EV chassis
  ctx.fillStyle = '#0b1220';
  ctx.strokeStyle = bodyStroke;
  ctx.lineWidth = isFocus ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.36, -bl * 0.5);
  ctx.quadraticCurveTo(0, -bl * 0.54, bw * 0.36, -bl * 0.5);
  ctx.quadraticCurveTo(bw * 0.52, -bl * 0.36, bw * 0.5, bl * 0.38);
  ctx.quadraticCurveTo(bw * 0.46, bl * 0.5, bw * 0.3, bl * 0.5);
  ctx.lineTo(-bw * 0.3, bl * 0.5);
  ctx.quadraticCurveTo(-bw * 0.46, bl * 0.5, -bw * 0.5, bl * 0.38);
  ctx.quadraticCurveTo(-bw * 0.52, -bl * 0.36, -bw * 0.36, -bl * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle hood contour creases
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.24, -bl * 0.43);
  ctx.lineTo(-bw * 0.3, -bl * 0.2);
  ctx.moveTo(bw * 0.24, -bl * 0.43);
  ctx.lineTo(bw * 0.3, -bl * 0.2);
  ctx.stroke();

  // Dark tinted front windshield
  ctx.fillStyle = crashed ? '#f43f5e' : '#1e293b';
  ctx.beginPath();
  ctx.moveTo(-bw * 0.38, -bl * 0.14);
  ctx.lineTo(-bw * 0.32, -bl * 0.33);
  ctx.lineTo(bw * 0.32, -bl * 0.33);
  ctx.lineTo(bw * 0.38, -bl * 0.14);
  ctx.closePath();
  ctx.fill();

  // Policy identity roof accent trim (Strict Channel-1 colour)
  ctx.fillStyle = crashed ? '#f43f5e' : accentColor;
  ctx.globalAlpha = isFocus ? 0.92 : 0.72;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.31, -bl * 0.11, bw * 0.62, bl * 0.34, 3);
  ctx.fill();
  ctx.globalAlpha = isFocus ? 1 : 0.78;

  // Rear glass
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-bw * 0.3, bl * 0.24);
  ctx.lineTo(bw * 0.3, bl * 0.24);
  ctx.lineTo(bw * 0.24, bl * 0.38);
  ctx.lineTo(-bw * 0.24, bl * 0.38);
  ctx.closePath();
  ctx.fill();

  // Roof-mounted LiDAR sensor puck with gentle spinning sweep line
  const puckR = Math.max(2.4, Math.min(bw * 0.18, 4.6));
  ctx.fillStyle = '#05080d';
  ctx.strokeStyle = 'rgba(248,250,252,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, bl * 0.04, puckR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!crashed && !reducedMotion) {
    const spin = timeSec * 5.2;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, bl * 0.04);
    ctx.lineTo(Math.cos(spin) * puckR * 0.95, bl * 0.04 + Math.sin(spin) * puckR * 0.95);
    ctx.stroke();
  }

  // Front crisp DRL headlamp strip
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-bw * 0.35, -bl * 0.49, bw * 0.22, Math.max(1.5, bl * 0.035));
  ctx.fillRect(bw * 0.13, -bl * 0.49, bw * 0.22, Math.max(1.5, bl * 0.035));

  // Dynamic crimson brake-light flare proportional to real deceleration
  const brakingStrength = crashed ? 1 : Math.max(0, Math.min(1, (-aLong - 0.5) / 5.0));
  if (brakingStrength > 0.05) {
    ctx.fillStyle = `rgba(244, 63, 94, ${0.42 + brakingStrength * 0.58})`;
    ctx.fillRect(-bw * 0.4, bl * 0.44, bw * 0.28, Math.max(2.2, bl * 0.07));
    ctx.fillRect(bw * 0.12, bl * 0.44, bw * 0.28, Math.max(2.2, bl * 0.07));
    // Soft low-cost tail flare
    ctx.fillStyle = `rgba(244, 63, 94, ${brakingStrength * 0.24})`;
    ctx.beginPath();
    ctx.ellipse(0, bl * 0.56, bw * 0.52, Math.max(3, bl * 0.14), 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.38)';
    ctx.fillRect(-bw * 0.38, bl * 0.45, bw * 0.2, Math.max(1.5, bl * 0.04));
    ctx.fillRect(bw * 0.18, bl * 0.45, bw * 0.2, Math.max(1.5, bl * 0.04));
  }

  // Blinking amber turn indicators when steering significantly
  const blinkOn = Math.floor(timeSec * 4.5) % 2 === 0;
  if (!crashed && blinkOn && Math.abs(deltaRad) > 0.055) {
    ctx.fillStyle = '#f59e0b';
    const sideX = deltaRad > 0 ? bw * 0.36 : -bw * 0.46;
    ctx.fillRect(sideX, -bl * 0.44, Math.max(2, bw * 0.12), Math.max(2, bl * 0.05));
    ctx.fillRect(sideX, bl * 0.39, Math.max(2, bw * 0.12), Math.max(2, bl * 0.05));
  }

  ctx.restore();
}

export function drawTrafficVehicle(args: TrafficVehicleDrawArgs): void {
  const {
    ctx,
    x,
    y,
    yaw,
    widthPx,
    lengthPx,
    kind,
    accentColor,
    occluded,
    lateralVel,
    timeSec,
  } = args;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(yaw);
  ctx.globalAlpha = occluded ? 0.36 : 1;

  if (kind === 'cone') {
    const r = Math.max(4, widthPx * 0.65);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(1, 2, r * 0.85, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(r * 0.85, r * 0.72);
    ctx.lineTo(-r * 0.85, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-r * 0.42, -r * 0.08, r * 0.84, Math.max(1.5, r * 0.28));
    ctx.restore();
    return;
  }

  const bw = Math.max(6, widthPx);
  const bl = Math.max(10, lengthPx);

  // Subtle grounded contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.roundRect(-bw * 0.5 + 1.5, -bl * 0.5 + 2.5, bw, bl, 3);
  ctx.fill();

  if (kind === 'cow') {
    // Distinct top-down Indian cow silhouette (readable at 390px phone scale)
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 0, bw * 0.95, bl * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cream body + brown spots + head + horns
    ctx.fillStyle = '#f3ece0';
    ctx.beginPath();
    ctx.ellipse(0, 0, bw * 0.56, bl * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c402c';
    ctx.beginPath();
    ctx.ellipse(-bw * 0.16, -bl * 0.12, bw * 0.18, bl * 0.12, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(bw * 0.18, bl * 0.1, bw * 0.15, bl * 0.1, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Head facing across the left lane
    ctx.fillStyle = '#e7dfd1';
    ctx.beginPath();
    ctx.ellipse(bw * 0.52, -bl * 0.06, bw * 0.22, bl * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4c6ab';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bw * 0.48, -bl * 0.18);
    ctx.lineTo(bw * 0.4, -bl * 0.3);
    ctx.moveTo(bw * 0.48, bl * 0.06);
    ctx.lineTo(bw * 0.4, bl * 0.18);
    ctx.stroke();
  } else if (kind === 'auto') {
    // Classic Indian Auto-Rickshaw: tapered front wedge, green lower body, yellow/amber canopy
    ctx.fillStyle = '#14532d';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -bl * 0.5);
    ctx.lineTo(bw * 0.48, -bl * 0.14);
    ctx.lineTo(bw * 0.5, bl * 0.44);
    ctx.quadraticCurveTo(0, bl * 0.52, -bw * 0.5, bl * 0.44);
    ctx.lineTo(-bw * 0.48, -bl * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Amber canopy roof
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.roundRect(-bw * 0.42, -bl * 0.16, bw * 0.84, bl * 0.58, 3);
    ctx.fill();

    // Single center headlamp
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, -bl * 0.44, Math.max(1.4, bw * 0.14), 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'scooter' || kind === 'wrong-way-scooter') {
    // Slim Indian Two-Wheeler with handlebars + rider helmet
    const bodyCol = kind === 'wrong-way-scooter' ? '#be123c' : '#64748b';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1.4, bw * 0.22);
    ctx.beginPath();
    ctx.moveTo(-bw * 0.58, -bl * 0.22);
    ctx.lineTo(bw * 0.58, -bl * 0.22);
    ctx.stroke();

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.28, -bl * 0.48, bw * 0.56, bl * 0.96, bw * 0.25);
    ctx.fill();

    // Rider helmet oval
    ctx.fillStyle = kind === 'wrong-way-scooter' ? '#fda4af' : '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(0, -bl * 0.02, bw * 0.34, bl * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Single headlamp & tiny tail lamp
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-bw * 0.16, -bl * 0.5, bw * 0.32, Math.max(1.4, bl * 0.08));
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-bw * 0.15, bl * 0.44, bw * 0.3, Math.max(1.4, bl * 0.06));
  } else if (kind === 'truck-stalled') {
    // Heavy Indian Highway Truck: painted cab + ribbed tarpaulin cargo bed
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bl * 0.5, bw, bl * 0.27, 3);
    ctx.fill();
    ctx.stroke();

    // Cab windshield
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-bw * 0.38, -bl * 0.44, bw * 0.76, bl * 0.09);

    // Ribbed cargo bed
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bl * 0.2, bw, bl * 0.7, 2);
    ctx.fill();
    ctx.stroke();

    // Subtle tarp ribs
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    for (let ry = -0.1; ry <= 0.4; ry += 0.14) {
      ctx.beginPath();
      ctx.moveTo(-bw * 0.46, bl * ry);
      ctx.lineTo(bw * 0.46, bl * ry);
      ctx.stroke();
    }

    // Rear red reflector bar + hazard flashers
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-bw * 0.46, bl * 0.45, bw * 0.92, Math.max(2, bl * 0.045));
    if (Math.floor(timeSec * 4) % 2 === 0) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-bw * 0.48, bl * 0.42, bw * 0.18, Math.max(2, bl * 0.05));
      ctx.fillRect(bw * 0.3, bl * 0.42, bw * 0.18, Math.max(2, bl * 0.05));
    }
  } else if (kind === 'bus') {
    // Elongated City Bus with roof AC units/hatches & wide windshield
    ctx.fillStyle = '#263449';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bl * 0.5, bw, bl, 4);
    ctx.fill();
    ctx.stroke();

    // Wide front windshield
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-bw * 0.42, -bl * 0.46, bw * 0.84, bl * 0.1);

    // Roof AC vents / escape hatches
    ctx.fillStyle = '#475569';
    ctx.fillRect(-bw * 0.28, -bl * 0.24, bw * 0.56, bl * 0.16);
    ctx.fillRect(-bw * 0.24, bl * 0.06, bw * 0.48, bl * 0.14);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-bw * 0.22, bl * 0.28, bw * 0.44, bl * 0.1);

    // Full-width rear brake strip
    ctx.fillStyle = 'rgba(244,63,94,0.68)';
    ctx.fillRect(-bw * 0.42, bl * 0.46, bw * 0.84, Math.max(2, bl * 0.03));
  } else {
    // Sedan / Hatchback
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.48, -bl * 0.5, bw * 0.96, bl, bw * 0.24);
    ctx.fill();
    ctx.stroke();

    // Glass cabin
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-bw * 0.36, -bl * 0.28, bw * 0.72, bl * 0.16);
    ctx.fillRect(-bw * 0.32, bl * 0.16, bw * 0.64, bl * 0.12);

    // Muted roof panel
    ctx.fillStyle = '#334155';
    ctx.fillRect(-bw * 0.3, -bl * 0.1, bw * 0.6, bl * 0.24);

    // Subtle red tail lamps
    ctx.fillStyle = 'rgba(244,63,94,0.7)';
    ctx.fillRect(-bw * 0.38, bl * 0.44, bw * 0.22, Math.max(1.8, bl * 0.05));
    ctx.fillRect(bw * 0.16, bl * 0.44, bw * 0.22, Math.max(1.8, bl * 0.05));
  }

  // Amber cut-in blinker when initiating a lane change
  if (Math.abs(lateralVel) > 0.22 && Math.floor(timeSec * 5) % 2 === 0) {
    ctx.fillStyle = '#f59e0b';
    const sideX = lateralVel > 0 ? bw * 0.34 : -bw * 0.5;
    ctx.fillRect(sideX, -bl * 0.44, Math.max(2, bw * 0.16), Math.max(2, bl * 0.08));
    ctx.fillRect(sideX, bl * 0.36, Math.max(2, bw * 0.16), Math.max(2, bl * 0.08));
  }

  ctx.restore();
}

/**
 * Convenience helper for Academy benches sharing the exact same crisp silhouette art.
 */
export function drawSharedBenchCar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  yaw: number,
  len: number,
  wid: number,
  color: string,
  label?: string
): void {
  const lower = (label ?? '').toLowerCase();
  const isTruck = lower.includes('truck') || lower.includes('stalled');
  const isBus = lower.includes('bus');
  const isAuto = lower.includes('auto');
  const isScooter = lower.includes('scooter') || lower.includes('bike');

  if (isTruck || isBus || isAuto || isScooter) {
    drawTrafficVehicle({
      ctx,
      x: cx,
      y: cy,
      yaw: yaw + Math.PI / 2,
      widthPx: wid,
      lengthPx: len,
      kind: isTruck ? 'truck-stalled' : isBus ? 'bus' : isAuto ? 'auto' : 'scooter',
      accentColor: color,
      occluded: false,
      speedMs: 10,
      lateralVel: 0,
      timeSec: 0,
    });
  } else {
    drawEgoVehicle({
      ctx,
      x: cx,
      y: cy,
      yaw: yaw + Math.PI / 2,
      widthPx: wid,
      lengthPx: len,
      accentColor: color,
      policy: 'math',
      isFocus: true,
      crashed: false,
      aLong: 0,
      deltaRad: 0,
      weather: 'dry',
      timeSec: 0,
      reducedMotion: true,
    });
  }

  if (label) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy - wid * 0.8 - 6);
  }
}
