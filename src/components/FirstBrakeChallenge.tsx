import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CloudRain, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import { FIXED_DT, computeStoppingDistance, stepBicycleVehicle } from '../core/physics.ts';
import { DEMO_REACTION_DELAY_SEC, DEMO_ROAD_GRIP } from '../core/scenarios.ts';
import { drawEgoVehicle } from '../game/vehicleRenderer.ts';
import { trackLocalEvent } from '../utils/localAnalytics.ts';
import type { VehicleState } from '../core/types.ts';

export type FirstBrakeSurface = 'dry' | 'rain';

interface RunOutcome {
  surface: FirstBrakeSurface;
  stopped: boolean;
  crashed: boolean;
  speedAtBrakeKmh: number;
  reactionSec: number;
  gapAtBrakeM: number;
  reactionM: number;
  brakingM: number;
  neededM: number;
  marginM: number;
}

interface ReplayFrame {
  s: number;
  v: number;
  aLong: number;
  braking: boolean;
  slipping: boolean;
  crashed: boolean;
}

const START_SPEED_KMH = 54;
const COW_S = 36;
const DRY_MU = DEMO_ROAD_GRIP.dry;
const RAIN_MU = DEMO_ROAD_GRIP.monsoon;
const CAR_HALF_LEN = 2.25;
const COW_HALF_LEN = 1.2;

export function simulateFirstBrakeRun(args: {
  surface: FirstBrakeSurface;
  brakeDelaySec: number;
  startSpeedKmh?: number;
}): { outcome: RunOutcome; frames: ReplayFrame[] } {
  const mu = args.surface === 'rain' ? RAIN_MU : DRY_MU;
  const startSpeedKmh = args.startSpeedKmh ?? START_SPEED_KMH;
  const v0 = startSpeedKmh / 3.6;

  const ego: VehicleState = {
    id: 'first-brake',
    policy: 'manual',
    s: 0,
    d: 0,
    x: 0,
    y: 0,
    yaw: 0,
    v: v0,
    delta: 0,
    aLong: 0,
    aLat: 0,
    jerk: 0,
    prevALong: 0,
    wheelbase: 2.7,
    width: 1.9,
    length: 4.5,
    mu,
    slipping: false,
    crashed: false,
    finished: false,
    distance: 0,
    minTtc: 99,
    maxJerk: 0,
    jerkSqSum: 0,
    ticks: 0,
    throttle: 0,
    stateLabel: 'CRUISE',
    rayDists: [],
    rayAngles: [],
    rayTtc: [],
    frontTtc: 99,
    shieldActive: false,
    mrmActive: false,
    score: 0,
    saliency: [],
    counterfactual: '',
    latencyMs: { perception: 0, fusion: 0, planning: 0, control: 0 },
    skidTrail: [],
  };

  const reactionSec = Math.max(0.15, Math.min(2.2, args.brakeDelaySec));
  const stopMath = computeStoppingDistance(v0, mu, reactionSec);
  const gapAvailableM = COW_S - CAR_HALF_LEN - COW_HALF_LEN;

  const frames: ReplayFrame[] = [];
  let crashed = false;
  for (let tick = 0; tick < 360; tick++) {
    const t = tick * FIXED_DT;
    const braking = t >= reactionSec;
    stepBicycleVehicle(ego, 0, braking ? -1.0 : 0, mu, FIXED_DT, 36);
    ego.s = ego.x;
    if (ego.s + CAR_HALF_LEN >= COW_S - COW_HALF_LEN) {
      ego.s = COW_S - COW_HALF_LEN - CAR_HALF_LEN;
      ego.crashed = true;
      crashed = true;
    }
    frames.push({
      s: ego.s,
      v: ego.v,
      aLong: ego.aLong,
      braking,
      slipping: ego.slipping,
      crashed,
    });
    if (crashed || (braking && ego.v <= 0.05)) break;
  }

  return {
    outcome: {
      surface: args.surface,
      stopped: !crashed,
      crashed,
      speedAtBrakeKmh: startSpeedKmh,
      reactionSec: Number(reactionSec.toFixed(2)),
      gapAtBrakeM: Number(gapAvailableM.toFixed(1)),
      reactionM: Number(stopMath.reaction.toFixed(1)),
      brakingM: Number(stopMath.braking.toFixed(1)),
      neededM: Number(stopMath.total.toFixed(1)),
      marginM: Number((gapAvailableM - stopMath.total).toFixed(1)),
    },
    frames,
  };
}

/**
 * First 60 Seconds (§4) — Direction A (NH Signboard).
 * Strict user rules:
 *  - Kerb yellow #f2b705 is strictly for road art only (never buttons, text, or status).
 *  - Every safe/caution/danger state has an icon AND word, never colour alone.
 *  - Direction B monsoon asphalt (#121826 + rain streaks) appears ONLY in rain mode.
 */
export function FirstBrakeChallenge() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [surface, setSurface] = useState<FirstBrakeSurface>('dry');
  const [reactionSec, setReactionSec] = useState<number>(DEMO_REACTION_DELAY_SEC.human);
  const [phase, setPhase] = useState<'ready' | 'replaying' | 'done'>('ready');
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [liveGapM, setLiveGapM] = useState(Math.round(COW_S - CAR_HALF_LEN - COW_HALF_LEN));
  const [liveCarS, setLiveCarS] = useState(0);
  const [liveBraking, setLiveBraking] = useState(false);

  const startedAtRef = useRef<number>(0);
  const carSRef = useRef(0);
  const brakingRef = useRef(false);
  const framesRef = useRef<ReplayFrame[]>([]);
  const replayIdxRef = useRef(0);
  const reactionSecRef = useRef(reactionSec);
  reactionSecRef.current = reactionSec;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const surfaceRef = useRef(surface);
  surfaceRef.current = surface;
  const outcomeRef = useRef(outcome);
  outcomeRef.current = outcome;

  const isReducedMotion = () => {
    if (typeof window === 'undefined') return false;
    return (
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    );
  };

  const resetChallenge = (nextSurface: FirstBrakeSurface) => {
    setSurface(nextSurface);
    setOutcome(null);
    setPhase('ready');
    carSRef.current = 0;
    brakingRef.current = false;
    framesRef.current = [];
    replayIdxRef.current = 0;
    startedAtRef.current = performance.now();
    setLiveCarS(0);
    setLiveBraking(false);
    setLiveGapM(Math.round(COW_S - CAR_HALF_LEN - COW_HALF_LEN));
  };

  const handleBrake = () => {
    if (phaseRef.current !== 'ready') return;
    trackLocalEvent('first_brake');
    // Use the explicit learner-controlled reaction time instead of an invisible page-mount timer
    // so reading the hero above never forces a fake 2.0 s delay / guaranteed cow collision.
    const { outcome: nextOut, frames } = simulateFirstBrakeRun({
      surface: surfaceRef.current,
      brakeDelaySec: reactionSecRef.current,
    });
    setOutcome(nextOut);
    framesRef.current = frames;
    replayIdxRef.current = 0;
    brakingRef.current = true;
    setLiveBraking(true);

    if (isReducedMotion()) {
      replayIdxRef.current = Math.max(0, frames.length - 1);
      const last = frames[replayIdxRef.current];
      carSRef.current = last?.s ?? 0;
      setLiveCarS(carSRef.current);
      setLiveGapM(Math.max(0, Math.round(COW_S - CAR_HALF_LEN - COW_HALF_LEN - carSRef.current)));
      setPhase('done');
    } else {
      setPhase('replaying');
    }
  };

  // Keyboard Space/Enter shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (phaseRef.current === 'ready' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        handleBrake();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    startedAtRef.current = performance.now();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = 390;
    let h = 420;
    let tick = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = Math.max(260, r.width);
      h = Math.max(240, r.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      tick++;

      const isRain = surfaceRef.current === 'rain';
      const curPhase = phaseRef.current;
      const curOut = outcomeRef.current;

      // Advance slow-mo replay (0.25x = 1 frame every 4 animation frames)
      let curFrame: ReplayFrame | null = null;
      if (curPhase === 'replaying' && framesRef.current.length > 0) {
        if (tick % 3 === 0) {
          replayIdxRef.current = Math.min(framesRef.current.length - 1, replayIdxRef.current + 1);
        }
        curFrame = framesRef.current[replayIdxRef.current];
        carSRef.current = curFrame.s;
        if (replayIdxRef.current >= framesRef.current.length - 1) {
          setPhase('done');
          setLiveCarS(curFrame.s);
          setLiveGapM(Math.max(0, Math.round(COW_S - CAR_HALF_LEN - COW_HALF_LEN - curFrame.s)));
        }
      } else if (curPhase === 'done' && framesRef.current.length > 0) {
        curFrame = framesRef.current[framesRef.current.length - 1];
        carSRef.current = curFrame.s;
      }

      // Verge & Direction A matte NH tarmac vs Direction B monsoon asphalt (ONLY in rain!)
      ctx.fillStyle = isRain ? '#0d131d' : '#18211a';
      ctx.fillRect(0, 0, w, h);

      const roadW = w < 480 ? Math.min(220, w * 0.6) : Math.min(310, w * 0.68);
      const rx = (w - roadW) / 2;

      // Shoulders
      ctx.fillStyle = isRain ? '#1a202c' : '#2a3137';
      ctx.fillRect(rx - 18, 0, roadW + 36, h);

      // Asphalt surface
      ctx.fillStyle = isRain ? '#121826' : '#1f252b';
      ctx.fillRect(rx, 0, roadW, h);

      // Rain streaks ONLY in rain mode (Direction B monsoon look)
      if (isRain) {
        ctx.strokeStyle = 'rgba(186,230,253,0.18)';
        ctx.lineWidth = 1.2;
        const drift = isReducedMotion() ? 0 : (tick * 4) % h;
        for (let i = 0; i < 36; i++) {
          const lx = rx + ((i * 47) % roadW);
          const ly = (i * 63 + drift) % h;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx - 4, ly + 18);
          ctx.stroke();
        }
      }

      // Painted NH kerb blocks (kerb yellow #f2b705 strictly for road art ONLY!)
      const kh = 24;
      const scrollY = curPhase === 'ready' && !isReducedMotion() ? (tick * 2.2) % (kh * 2) : 0;
      for (let y = -kh * 2; y < h + kh; y += kh) {
        const idx = Math.floor((y + scrollY) / kh);
        ctx.fillStyle = idx % 2 === 0 ? '#f2b705' : '#14181c';
        ctx.fillRect(rx - 8, y, 8, kh);
        ctx.fillRect(rx + roadW, y, 8, kh);
      }

      // Chalk-white road markings (Indian Left-Hand Traffic)
      ctx.strokeStyle = '#eef2f5';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(rx + 4, 0);
      ctx.lineTo(rx + 4, h);
      ctx.moveTo(rx + roadW - 4, 0);
      ctx.lineTo(rx + roadW - 4, h);
      ctx.stroke();

      ctx.setLineDash([22, 22]);
      ctx.lineDashOffset = curPhase === 'ready' && !isReducedMotion() ? -tick * 2.2 : 0;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Distance mapping from s = 0..COW_S
      const topY = Math.max(70, h * 0.2);
      const botY = h - 54;
      const pxPerM = (botY - topY) / (COW_S + 2);
      const yForS = (s: number) => botY - s * pxPerM;
      const laneX = w / 2 - roadW * 0.24;

      // NH Milestone marker on left shoulder (road art only)
      const mx = rx - 46;
      if (mx > 4) {
        const my = h * 0.44;
        ctx.fillStyle = '#f3f5f6';
        ctx.beginPath();
        ctx.roundRect(mx, my + 12, 32, 32, 3);
        ctx.fill();
        ctx.fillStyle = '#f2b705';
        ctx.beginPath();
        ctx.roundRect(mx, my, 32, 16, [12, 12, 0, 0]);
        ctx.fill();
        ctx.fillStyle = '#11161b';
        ctx.font = '700 9.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('NH', mx + 16, my + 11);
        ctx.font = '700 11px ui-monospace, monospace';
        ctx.fillText('12', mx + 16, my + 30);
        ctx.font = '600 8.5px ui-monospace, monospace';
        ctx.fillText('km', mx + 16, my + 40);
      }

      // Stopping distance ruler during replay / done (amber reaction + red/cyan braking)
      const rulerX = Math.min(w - 44, rx + roadW + 18);
      if (curOut && rulerX > rx + 40) {
        const y0 = yForS(0);
        const yReact = yForS(curOut.reactionM);
        const yNeed = yForS(Math.min(COW_S + 2, curOut.neededM));
        const yCow = yForS(COW_S - COW_HALF_LEN);

        // Reaction strip
        ctx.fillStyle = 'rgba(245,158,11,0.55)';
        ctx.fillRect(rulerX - 6, yReact, 8, Math.max(2, y0 - yReact));
        // Braking strip
        ctx.fillStyle = curOut.crashed ? 'rgba(244,63,94,0.65)' : 'rgba(56,189,248,0.6)';
        ctx.fillRect(rulerX - 6, yNeed, 8, Math.max(2, yReact - yNeed));

        // Cow line tick
        ctx.strokeStyle = '#f43f5e';
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(rx, yCow);
        ctx.lineTo(rulerX + 12, yCow);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#eef2f5';
        ctx.font = '700 11px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${curOut.neededM.toFixed(0)}m`, rulerX + 6, Math.max(22, yNeed + 4));
      }

      // Skid marks when slipping during braking
      if (curFrame && (curFrame.slipping || (isRain && curFrame.braking))) {
        const startSkid = Math.max(0, curOut ? curOut.reactionM : 6);
        if (carSRef.current > startSkid) {
          ctx.strokeStyle = isRain ? 'rgba(186,230,253,0.35)' : 'rgba(15,20,26,0.65)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(laneX - 10, yForS(startSkid));
          ctx.lineTo(laneX - 10, yForS(carSRef.current));
          ctx.moveTo(laneX + 10, yForS(startSkid));
          ctx.lineTo(laneX + 10, yForS(carSRef.current));
          ctx.stroke();
        }
      }

      // Distinct, tasteful top-down Indian highway cow silhouette (warm desi coat, horns, ears, tail, calm warning halo)
      const cowY = yForS(COW_S);
      ctx.save();
      ctx.translate(laneX, cowY);

      // Subtle caution/impact halo
      ctx.fillStyle = curOut?.crashed ? 'rgba(244,63,94,0.12)' : 'rgba(245,158,11,0.09)';
      ctx.strokeStyle = curOut?.crashed ? '#f43f5e' : 'rgba(245,158,11,0.75)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath();
      ctx.ellipse(2, 3, 21, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Swishing tail (left/rear side)
      const tailSway = isReducedMotion() ? 0 : Math.sin(tick * 0.08) * 3;
      ctx.strokeStyle = '#9c7d63';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.quadraticCurveTo(-27, -1 + tailSway, -29, 3 + tailSway);
      ctx.stroke();

      // Small tucked shoulders/haunches (4 subtle hooves peeking underneath)
      ctx.fillStyle = '#4a3526';
      ctx.beginPath();
      ctx.ellipse(-11, -9, 3.5, 2.6, 0.2, 0, Math.PI * 2);
      ctx.ellipse(-11, 9, 3.5, 2.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(10, -8.5, 3.5, 2.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(10, 8.5, 3.5, 2.6, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Rounded back torso (warm ivory cream)
      ctx.fillStyle = '#f3ece0';
      ctx.strokeStyle = '#cbbba4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.bezierCurveTo(-20, -10, -7, -12, 4, -11);
      ctx.bezierCurveTo(13, -10.5, 19, -7, 19, 0);
      ctx.bezierCurveTo(19, 7, 13, 10.5, 4, 11);
      ctx.bezierCurveTo(-7, 12, -20, 10, -20, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Organic desi brown coat patches + subtle spine ridge
      ctx.fillStyle = '#734f35';
      ctx.beginPath();
      ctx.ellipse(-7, -3.5, 7, 4.8, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(7, 4, 5.5, 3.8, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,242,0.55)';
      ctx.beginPath();
      ctx.ellipse(2, -1.5, 9, 3.2, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Neck & ears
      ctx.fillStyle = '#e7dfd1';
      ctx.beginPath();
      ctx.ellipse(20, 0, 5.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#734f35';
      ctx.beginPath();
      ctx.ellipse(21, -8, 4.2, 2.2, -0.65, 0, Math.PI * 2);
      ctx.ellipse(21, 8, 4.2, 2.2, 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Head & muzzle
      ctx.fillStyle = '#f3ece0';
      ctx.strokeStyle = '#cbbba4';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(26, 0, 7.2, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d4b8a8';
      ctx.beginPath();
      ctx.ellipse(31.5, 0, 2.4, 3.1, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curved horns
      ctx.strokeStyle = '#c4a982';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(23.5, -3.5);
      ctx.quadraticCurveTo(21.5, -8.5, 17.5, -9.5);
      ctx.moveTo(23.5, 3.5);
      ctx.quadraticCurveTo(21.5, 8.5, 17.5, 9.5);
      ctx.stroke();

      // Clean readable badge above halo
      ctx.fillStyle = curOut?.crashed ? '#fecdd3' : '#fef3c7';
      ctx.font = '700 10.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('COW', 0, -25);
      ctx.restore();

      // Unit 404 — reuse Pass 2's sleek top-down EV silhouette with headlights, brake flare & nose dive
      const carY = yForS(carSRef.current);
      const isBrk = Boolean(curFrame?.braking || brakingRef.current);
      drawEgoVehicle({
        ctx,
        x: laneX,
        y: carY,
        yaw: 0,
        widthPx: 36,
        lengthPx: 62,
        accentColor: '#38bdf8',
        policy: 'math',
        isFocus: true,
        crashed: Boolean(curOut?.crashed),
        aLong: isBrk ? -7.5 : 0,
        deltaRad: 0,
        weather: isRain ? 'monsoon' : 'dry',
        timeSec: tick / 60,
        reducedMotion: isReducedMotion(),
      });
      // Extra dynamic brake-light flare strip when actively braking
      if (isBrk) {
        ctx.save();
        ctx.fillStyle = 'rgba(244,63,94,0.28)';
        ctx.beginPath();
        ctx.ellipse(laneX, carY + 33, 18, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff2a55';
        ctx.fillRect(laneX - 13, carY + 29, 9, 3.5);
        ctx.fillRect(laneX + 4, carY + 29, 9, 3.5);
        ctx.restore();
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '700 10.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', laneX, carY + 46);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const isRain = surface === 'rain';

  return (
    <section
      className="dnf-firstbrake-wrap w-full max-w-[1160px] mx-auto px-3 sm:px-6 pt-3 pb-6"
      aria-label="First braking challenge"
    >
      <div className="dnf-firstbrake-grid rounded-[12px] border-2 border-[#f4f7f5]/35 bg-[#121a21] overflow-hidden shadow-2xl grid lg:grid-cols-[1.25fr_0.9fr]">
        {/* Dark Road Canvas */}
        <div className="dnf-firstbrake-canvas relative h-[270px] sm:h-[360px] lg:h-[460px] bg-[#18211a]">
          <canvas ref={canvasRef} className="w-full h-full block" />
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#0c6b45] border border-[#f4f7f5] text-[#ffffff] font-mono-tab text-[12px] font-bold">
              {isRain ? <CloudRain className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              {isRain ? 'RAIN ROAD (LOW GRIP)' : 'DRY ROAD'}
            </span>
          </div>
          {phase === 'replaying' && (
            <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-[5px] bg-[#141b22]/90 border border-[#f4f7f5]/60 text-[#ffffff] font-mono-tab text-[12px] font-bold">
              0.25x REPLAY
            </div>
          )}
        </div>

        {/* NH Signboard Prompt + Single Big Control */}
        <div className="dnf-firstbrake-panel flex flex-col justify-between gap-3 sm:gap-4 p-3.5 sm:p-5 bg-[#121a21] border-t-2 lg:border-t-0 lg:border-l-2 border-[#f4f7f5]/20">
            <div className="dnf-firstbrake-sign rounded-[10px] bg-[#0c6b45] border border-[#f4f7f5]/70 p-3.5 sm:p-4">
            <div className="font-mono-tab text-[12px] font-bold uppercase tracking-[0.04em] text-[#e6f5ee] mb-1">
              Chapter 1 · Stop in time · First Drive
            </div>
            <h2 className="font-display text-[22px] sm:text-[26px] font-bold leading-tight text-[#ffffff] m-0">
              A cow is ahead. When will you brake?
            </h2>
            <p className="text-[14px] text-[#eaf4ef] mt-1.5 mb-0">
              You are moving at <strong>{START_SPEED_KMH} km/h</strong> on a {isRain ? 'wet monsoon' : 'dry'} Indian road.
            </p>
          </div>

          {/* Live Readout (tonal stepping, zero nested card borders) */}
          <div className="grid grid-cols-3 gap-2 font-mono-tab text-[12px]">
            <div className="rounded-[7px] bg-[#0b1116] p-2.5">
              <div className="text-[#9fb0c4]">Speed</div>
              <div className="text-[15px] font-bold text-[#f4f7f8] mt-0.5">{START_SPEED_KMH} km/h</div>
            </div>
            <div className="rounded-[7px] bg-[#0b1116] p-2.5">
              <div className="text-[#9fb0c4]">Had</div>
              <div className="text-[15px] font-bold text-[#f4f7f8] mt-0.5">
                {outcome ? `${outcome.gapAtBrakeM.toFixed(1)} m` : `${liveGapM} m`}
              </div>
            </div>
            <div className="rounded-[7px] bg-[#0b1116] p-2.5">
              <div className="text-[#9fb0c4]">Needed</div>
              <div className="text-[15px] font-bold text-[#f4f7f8] mt-0.5">
                {outcome ? `${outcome.neededM.toFixed(1)} m` : '? m'}
              </div>
            </div>
          </div>

          {/* Outcome Card (after BRAKE replay) — Crisp Verdict + Visual Stopping-Distance Ruler */}
          {outcome && phase === 'done' && (() => {
            const maxScaleM = Math.max(outcome.gapAtBrakeM, outcome.neededM, 36) * 1.06;
            const reactPct = Math.min(100, (outcome.reactionM / maxScaleM) * 100);
            const brakePct = Math.min(100 - reactPct, (outcome.brakingM / maxScaleM) * 100);
            const cowPct = Math.min(98, (outcome.gapAtBrakeM / maxScaleM) * 100);
            return (
              <div
                className={`rounded-[10px] border p-3.5 text-[13.5px] leading-snug flex flex-col gap-2.5 ${
                  outcome.stopped
                    ? 'bg-[#09241a] border-[#34d399]/70 text-[#d1fae5]'
                    : 'dnf-signal-warn'
                }`}
                role="status"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold flex items-center gap-1.5 text-[14.5px]">
                    {outcome.stopped ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0" />
                        <span>SAFE — Stopped in time</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-4 h-4 text-[#f43f5e] shrink-0" />
                        <span>DANGER — Hit the cow</span>
                      </>
                    )}
                  </div>
                  <span className="font-mono-tab text-[12px] font-bold opacity-95 whitespace-nowrap">
                    {outcome.stopped
                      ? `+${Math.abs(outcome.marginM).toFixed(1)} m spare`
                      : `−${Math.abs(outcome.marginM).toFixed(1)} m short`}
                  </span>
                </div>

                {/* Visual stopping-distance ruler: Thinking + Braking vs. Cow line */}
                <div className="flex flex-col gap-1">
                  <div className="relative h-5 rounded-[5px] bg-[#0b1116]/90 overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 left-0 bg-[#d98a4a]"
                      style={{ width: `${reactPct}%` }}
                      title={`Thinking: ${outcome.reactionM.toFixed(1)} m`}
                    />
                    <div
                      className={`absolute top-0 bottom-0 ${outcome.stopped ? 'bg-[#38bdf8]' : 'bg-[#f43f5e]'}`}
                      style={{ left: `${reactPct}%`, width: `${brakePct}%` }}
                      title={`Braking: ${outcome.brakingM.toFixed(1)} m`}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-[2.5px] bg-[#f4f7f8]"
                      style={{ left: `${cowPct}%` }}
                      title={`Cow position: ${outcome.gapAtBrakeM.toFixed(1)} m`}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono-tab text-[11px] opacity-90">
                    <span>Think {outcome.reactionM.toFixed(1)} m + Brake {outcome.brakingM.toFixed(1)} m</span>
                    <span>Cow {outcome.gapAtBrakeM.toFixed(1)} m</span>
                  </div>
                </div>

                <div className="text-[12.5px] opacity-95">
                  You needed <strong>{outcome.neededM.toFixed(1)} m</strong> ({outcome.reactionM.toFixed(1)} m thinking +{' '}
                  {outcome.brakingM.toFixed(1)} m braking). You had <strong>{outcome.gapAtBrakeM.toFixed(1)} m</strong>.
                </div>
                <div className="text-[12px] opacity-90 flex items-center gap-1">
                  {outcome.stopped ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {outcome.surface === 'rain'
                      ? 'Wet monsoon tarmac slashes tyre grip — braking stretches much longer.'
                      : 'Every blink of delay rolls forward at full speed before the brakes even bite.'}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Explicit Reaction Time Control (transparent real physics, no hidden timer trap) */}
          <div className="rounded-[8px] bg-[#0b1116] p-3 flex flex-col gap-1.5">
            <div className="flex items-center justify-between font-mono-tab text-[12px]">
              <label htmlFor="first-brake-reaction" className="text-[#c9d6e5]">Human reaction delay</label>
              <span className="font-bold text-[#f4f7f8]">{reactionSec.toFixed(2)} s</span>
            </div>
            <input
              id="first-brake-reaction"
              type="range"
              min={0.25}
              max={1.5}
              step={0.05}
              value={reactionSec}
              disabled={phase === 'replaying'}
              onChange={(e) => {
                setReactionSec(Number(e.target.value));
                if (phase === 'done') resetChallenge(surface);
              }}
              className="w-full h-2 rounded-lg appearance-none bg-[#1e2736] accent-[#38bdf8] cursor-pointer"
            />
            <div className="flex justify-between font-mono-tab text-[12px] text-[#9fb0c4]">
              <span>Alert (0.25s)</span>
              <span>Distracted (1.5s)</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col gap-2.5">
            {phase === 'ready' ? (
              <button
                type="button"
                onClick={handleBrake}
                className="dnf-firstbrake-btn w-full min-h-[56px] sm:min-h-[60px] rounded-[10px] border-2 border-[#ffffff] bg-[#d92d4a] hover:bg-[#e11d48] active:translate-y-[2px] text-[#ffffff] font-display text-[20px] font-bold tracking-[0.04em] cursor-pointer flex items-center justify-center gap-2 shadow-lg"
              >
                <ShieldAlert className="w-5 h-5" />
                BRAKE NOW
              </button>
            ) : phase === 'replaying' ? (
              <div className="min-h-[54px] rounded-[10px] border border-[#f4f7f5]/35 bg-[#0b1116] text-[#f4f7f8] font-mono-tab text-[14px] flex items-center justify-center">
                Replaying stop in slow motion…
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                {!isRain ? (
                  <button
                    type="button"
                    onClick={() => resetChallenge('rain')}
                    className="dnf-btn dnf-btn-cyan flex-1 !min-h-[48px] !text-[14px]"
                  >
                    <CloudRain className="w-4 h-4" />
                    Try it in rain
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => resetChallenge('dry')}
                    className="dnf-btn flex-1 !min-h-[48px] !text-[14px]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Retry dry road
                  </button>
                )}
                <Link
                  to="/academy/module-1?unit=1.1"
                  className="dnf-btn dnf-signal-go flex-1 !min-h-[48px] !text-[14px]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Chapter 1
                </Link>
              </div>
            )}

            {phase === 'ready' && (
              <div className="flex items-center justify-between gap-2 text-[12px] text-[#b6c2d4]">
                <span>Press Space or tap BRAKE.</span>
                <Link to="/academy/module-1?unit=1.1" className="text-[#7dd3fc] no-underline hover:underline inline-flex items-center min-h-[40px] px-1">
                  Skip to Chapter 1 →
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
