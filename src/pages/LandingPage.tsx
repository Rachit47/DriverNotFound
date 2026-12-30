import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Play, AlertTriangle, CloudRain, Radar } from 'lucide-react';
import { TopBar } from '../components/TopBar.tsx';
import { MathTex } from '../components/MathTex.tsx';
import { ALL_MODULES } from '../academy/curriculum.ts';
import { CORRIDOR_LIST } from '../core/roadSpline.ts';
import { POLICY_META } from '../core/types.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';

interface LivePreviewStats {
  distanceM: number;
  closingMs: number;
  ttcSec: number;
  speedKmh: number;
  mu: number;
  caption: string;
}

function HeroProvingStrip({
  coneNonce,
  monsoon,
  xray,
  onStats,
}: {
  coneNonce: number;
  monsoon: boolean;
  xray: boolean;
  onStats: (s: LivePreviewStats) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coneRef = useRef<{ active: boolean; y: number; lane: number }>({
    active: false,
    y: 0,
    lane: 1,
  });
  const monsoonRef = useRef(monsoon);
  monsoonRef.current = monsoon;
  const xrayRef = useRef(xray);
  xrayRef.current = xray;
  const onStatsRef = useRef(onStats);
  onStatsRef.current = onStats;

  useEffect(() => {
    if (coneNonce > 0) {
      const lane = coneNonce % 2 === 0 ? 1 : 0;
      coneRef.current = { active: true, y: 42, lane };
      audioEngine.unlock();
      audioEngine.playSonar(lane === 0 ? -0.45 : 0.45, 1.3);
    }
  }, [coneNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = 520;
    let h = 340;
    let t = 0;
    let egoLaneX = 0;
    let speedKmh = 84;
    let lastReport = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(260, r.width);
      h = Math.max(260, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      t += 1 / 60;

      const isWet = monsoonRef.current;
      const showXray = xrayRef.current;
      const mu = isWet ? 0.48 : 0.95;
      const targetV = isWet ? 58 : 84;
      speedKmh += (targetV - speedKmh) * 0.04;
      const vMs = speedKmh / 3.6;

      ctx.fillStyle = isWet ? '#070c12' : '#090d13';
      ctx.fillRect(0, 0, w, h);

      const roadW = Math.min(264, w * 0.64);
      const curveAt = (py: number) => Math.sin((py / h) * 2.1 - t * (isWet ? 0.4 : 0.58)) * 22;

      // Asphalt surface
      for (let py = 0; py < h; py += 6) {
        const cx = w * 0.5 + curveAt(py);
        ctx.fillStyle = isWet ? '#0e1621' : '#131a26';
        ctx.fillRect(cx - roadW / 2 - 5, py, roadW + 10, 7);
        ctx.fillStyle = isWet ? '#131e2c' : '#182130';
        ctx.fillRect(cx - roadW / 2, py, roadW, 7);
      }

      // Shoulders
      ctx.strokeStyle = isWet ? 'rgba(56,189,248,0.34)' : 'rgba(217,138,74,0.36)';
      ctx.lineWidth = 2;
      [-roadW / 2, roadW / 2].forEach((off) => {
        ctx.beginPath();
        for (let py = 0; py <= h; py += 8) {
          const x = w * 0.5 + curveAt(py) + off;
          if (py === 0) ctx.moveTo(x, py);
          else ctx.lineTo(x, py);
        }
        ctx.stroke();
      });

      // Lane dashes
      const scroll = (t * vMs * 7.2) % 44;
      ctx.strokeStyle = 'rgba(180,194,214,0.22)';
      ctx.lineWidth = 1.5;
      [-roadW / 6, roadW / 6].forEach((off) => {
        for (let py = -44 + scroll; py < h; py += 44) {
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + curveAt(py) + off, py);
          ctx.lineTo(w * 0.5 + curveAt(py + 22) + off, py + 22);
          ctx.stroke();
        }
      });

      // Monsoon rain streaks
      if (isWet) {
        ctx.strokeStyle = 'rgba(125,211,252,0.16)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 28; i++) {
          const rx = ((i * 73 + t * 240) % (w + 40)) - 20;
          const ry = ((i * 41 + t * 520) % (h + 40)) - 20;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 6, ry + 18);
          ctx.stroke();
        }
      }

      const cone = coneRef.current;
      const egoY = h * 0.68;
      let targetOffset = 0;
      let distM = 48;
      let caption = isWet
        ? 'Monsoon active (grip μ = 0.48): Unit 404 slowed gently to protect wet braking margin.'
        : 'Dry corridor ahead: Unit 404 sweeps rays forward and holds the center line.';

      if (cone.active) {
        cone.y += isWet ? 1.95 : 2.65;
        const coneOff = cone.lane === 0 ? -roadW / 3 : 0;
        const cx = w * 0.5 + curveAt(cone.y) + coneOff;

        if (cone.y < egoY) {
          distM = Math.max(1.5, ((egoY - cone.y) / 10));
          targetOffset = cone.lane === 0 ? roadW / 3 : -roadW / 3;
          caption =
            cone.y < egoY - 60
              ? 'Hazard detected early — shifting gently into the open adjacent lane.'
              : 'Passing cone smoothly with comfortable lateral clearance.';
        } else {
          distM = 48;
          caption = 'Cone cleared! Drifting smoothly back toward lane center.';
        }

        ctx.strokeStyle = 'rgba(245,158,11,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cone.y, 14 + Math.sin(t * 9) * 2.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(cx, cone.y - 11);
        ctx.lineTo(cx + 9, cone.y + 8);
        ctx.lineTo(cx - 9, cone.y + 8);
        ctx.closePath();
        ctx.fill();

        if (cone.y > h + 26) cone.active = false;
      }

      egoLaneX += (targetOffset - egoLaneX) * (isWet ? 0.055 : 0.085);
      const egoX = w * 0.5 + curveAt(egoY) + egoLaneX;

      if (showXray) {
        // Planned smooth curve ribbon
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.56)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(egoX, egoY - 22);
        for (let py = egoY - 28; py >= egoY - 122; py -= 12) {
          ctx.lineTo(w * 0.5 + curveAt(py) + egoLaneX * 0.9, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Sensor TTC fan
        for (let i = -3; i <= 3; i++) {
          const ang = -Math.PI / 2 + i * 0.16;
          const coneHit =
            cone.active &&
            cone.y < egoY &&
            Math.abs(
              w * 0.5 +
                curveAt(cone.y) +
                (cone.lane === 0 ? -roadW / 3 : 0) -
                (egoX + Math.cos(ang) * (egoY - cone.y))
            ) < 26;
          const rDist = coneHit ? Math.max(20, egoY - cone.y) : 118;
          ctx.strokeStyle = coneHit
            ? rDist < 70
              ? 'rgba(244,63,94,0.85)'
              : 'rgba(245,158,11,0.8)'
            : 'rgba(52,211,153,0.34)';
          ctx.lineWidth = coneHit ? 2.2 : 1.3;
          ctx.beginPath();
          ctx.moveTo(egoX, egoY - 12);
          ctx.lineTo(egoX + Math.cos(ang) * rDist, egoY - 12 + Math.sin(ang) * rDist);
          ctx.stroke();
        }
      }

      // Unit 404 chassis silhouette
      ctx.save();
      ctx.translate(egoX, egoY);
      ctx.fillStyle = '#090d13';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-13, -24, 26, 48, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(-9, -17, 18, 10, 2);
      ctx.fill();
      ctx.restore();

      if (now - lastReport > 140) {
        lastReport = now;
        const closingMs = cone.active && cone.y < egoY ? vMs : 4.2;
        const ttcSec = Math.min(9.9, distM / Math.max(0.5, closingMs));
        onStatsRef.current({ distanceM: distM, closingMs, ttcSec, speedKmh, mu, caption });
      }
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="w-full h-[300px] sm:h-[340px] block" />;
}

const ANATOMY_LAYERS = [
  {
    num: 1,
    slug: 'module-1',
    label: '01 Chassis & Control',
    zone: 'Wheels & steering geometry',
    startIdea: 'Why a car spills masala chai when you slam the brake.',
    masterySkill: 'Bicycle model, friction circle, PID, Pure Pursuit & Stanley steering.',
    color: '#38bdf8',
  },
  {
    num: 2,
    slug: 'module-2',
    label: '02 Optical Eyes & Kalman',
    zone: 'Sensor fan & blind-spot cone',
    startIdea: 'How a tall city bus hides a scooter right behind its corner.',
    masterySkill: 'Gaussian noise, log-odds grids, 2D Kalman & particle filtering.',
    color: '#34d399',
  },
  {
    num: 3,
    slug: 'module-3',
    label: '03 Fast Algorithms & A*',
    zone: 'Forward corridor & path arcs',
    startIdea: 'Why one brief brake tap turns into a standstill traffic wave.',
    masterySkill: 'Quadtrees, IDM waves, A* min-heap, Frenet curves & safety shields.',
    color: '#38bdf8',
  },
  {
    num: 4,
    slug: 'module-4',
    label: '04 Neural Minds',
    zone: 'On-board compute core',
    startIdea: 'Teaching a tiny brain using driving flashcards instead of rules.',
    masterySkill: 'Float32Array MLP + Adam + DAgger, DAG NEAT evolution & reward shaping.',
    color: '#a78bfa',
  },
  {
    num: 5,
    slug: 'module-5',
    label: '05 Safety & Forensics',
    zone: 'Outer verification halo',
    startIdea: 'Checking why a car braked or crashed — never trusting black-box magic.',
    masterySkill: 'Saliency attribution, SOTIF risk, ODD pullovers & 100-seed exams.',
    color: '#d98a4a',
  },
];

export function LandingPage() {
  useDocumentTitle('DriverNotFound — Interactive Self-Driving Studio');

  const completedUnits = useAppStore((s) => s.completedUnits);
  const completedCount = completedUnits.length;

  const [coneNonce, setConeNonce] = useState(0);
  const [monsoon, setMonsoon] = useState(false);
  const [xray, setXray] = useState(true);
  const [activeLayer, setActiveLayer] = useState(0);
  const [demoSpeedKmh, setDemoSpeedKmh] = useState(60);
  const [demoMonsoon, setDemoMonsoon] = useState(false);
  const [stats, setStats] = useState<LivePreviewStats>({
    distanceM: 48,
    closingMs: 4.2,
    ttcSec: 9.9,
    speedKmh: 84,
    mu: 0.95,
    caption: 'Dry corridor ahead: Unit 404 sweeps rays forward and holds the center line.',
  });

  // Compute next unfinished unit for returning learners
  const resumeTarget = useMemo(() => {
    if (completedCount === 0) return null;
    for (const m of ALL_MODULES) {
      for (const u of m.units) {
        if (!completedUnits.includes(u.id)) {
          return { slug: m.slug, unitId: u.id, title: u.shortTitle };
        }
      }
    }
    return { slug: 'module-5', unitId: '5.7', title: 'Capstone Licence' };
  }, [completedUnits, completedCount]);

  const demoMu = demoMonsoon ? 0.48 : 0.85;
  const demoVms = demoSpeedKmh / 3.6;
  const demoReaction = demoVms * 0.15;
  const demoBraking = (demoVms * demoVms) / (2 * demoMu * 9.81);
  const demoTotal = demoReaction + demoBraking;
  const baseBraking60 = ((60 / 3.6) ** 2) / (2 * demoMu * 9.81);
  const ratioVs60 = demoBraking / baseBraking60;
  const maxBarM = 128;

  const selectedMod = ALL_MODULES[activeLayer] ?? ALL_MODULES[0];
  const selectedMeta = ANATOMY_LAYERS[activeLayer] ?? ANATOMY_LAYERS[0];
  const modDone = selectedMod.units.filter((u) => completedUnits.includes(u.id)).length;

  return (
    <div className="min-h-screen bg-[#07090d] text-[#f2f4f8] relative overflow-x-clip">
      {/* Ultra-subtle GPU-composited drifting contour backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.36]"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 75% 45% at 18% 0%, rgba(217,138,74,0.08), transparent 62%), radial-gradient(ellipse 65% 40% at 85% 18%, rgba(56,189,248,0.06), transparent 60%), linear-gradient(to right, rgba(180,194,214,0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(180,194,214,0.025) 1px, transparent 1px)',
          backgroundSize: 'auto, auto, 48px 48px, 48px 48px',
        }}
        aria-hidden="true"
      />

      <TopBar />

      <main className="relative max-w-[1220px] mx-auto px-4 sm:px-6 pb-24">
        {/* 1. Editorial Architectural Hero */}
        <section className="grid lg:grid-cols-[1.06fr_0.94fr] gap-10 lg:gap-12 items-start py-10 sm:py-16 border-b border-[rgba(180,194,214,0.14)]">
          <div className="lg:pr-4">
            <div className="anim-enter font-mono-tab text-[11px] tracking-[0.12em] uppercase text-[#d98a4a] mb-5">
              Autonomous Research Studio · Unit 404
            </div>

            <h1 className="anim-enter anim-delay-1 font-display text-[clamp(28px,6vw,56px)] font-bold tracking-[-0.038em] leading-[1.03] m-0 mb-5">
              Can you teach a car to{' '}
              <span className="text-[#d98a4a]">understand</span> the road?
            </h1>

            <p className="anim-enter anim-delay-2 prose-workshop text-[16.5px] sm:text-[17.5px] max-w-[50ch] mb-7">
              Start with everyday driving ideas—no maths degree, coding, or robotics background needed. Experiment on live Indian highways, inspect every equation cleanly, and build real self-driving intelligence step by step.
            </p>

            {/* Returning-learner continuity bar */}
            {resumeTarget && (
              <Link
                to={`/academy/${resumeTarget.slug}?unit=${resumeTarget.unitId}`}
                className="anim-enter anim-delay-2 mb-4 flex items-center justify-between gap-3 px-4 py-3 max-w-[500px] bg-[#121822] border border-[#d98a4a]/45 rounded-[6px] no-underline text-[#f2f4f8] hover:border-[#d98a4a] transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-mono-tab text-[10px] uppercase tracking-[0.08em] text-[#f5b982]">
                    Continue Where You Left Off · {completedCount}/35 completed
                  </div>
                  <div className="text-[14px] font-semibold truncate">
                    Unit {resumeTarget.unitId} · {resumeTarget.title}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#f5b982] shrink-0" />
              </Link>
            )}

            <div className="anim-enter anim-delay-3 flex flex-col xs:flex-row sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <Link
                to="/academy/module-1?unit=1.1"
                className="dnf-btn dnf-btn-primary !min-h-[44px] !px-5 !py-3 !text-[14.5px]"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Lesson 1.1
              </Link>
              <Link
                to="/play"
                className="dnf-btn dnf-btn-warm !min-h-[44px] !px-5 !py-3 !text-[14.5px]"
              >
                Open Proving Ground <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 mt-9 pt-5 border-t border-[rgba(180,194,214,0.12)] font-mono-tab text-[11px] text-[#8e9cb2]">
              <span>35 Interactive Benches</span>
              <span>Real KaTeX Maths</span>
              <span>Zero Sign-Up · Local Vault</span>
            </div>
          </div>

          {/* Interactive Proof-of-Craft Hero Viewport */}
          <div className="anim-enter anim-delay-2 border border-[rgba(180,194,214,0.2)] rounded-[10px] bg-[#121822] overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#090d13] border-b border-[rgba(180,194,214,0.14)] font-mono-tab text-[10.5px] text-[#8e9cb2]">
              <span>HYDERABAD ORR · LIVE 60 HZ PROOF</span>
              <span className="text-[#34d399]">μ = {stats.mu.toFixed(2)} · {Math.round(stats.speedKmh)} km/h</span>
            </div>

            <HeroProvingStrip
              coneNonce={coneNonce}
              monsoon={monsoon}
              xray={xray}
              onStats={setStats}
            />

            {/* 3 Tactile Switches */}
            <div className="grid grid-cols-3 gap-2 p-2.5 bg-[#090d13] border-t border-[rgba(180,194,214,0.14)]">
              <button
                type="button"
                onClick={() => setConeNonce((n) => n + 1)}
                className="dnf-btn dnf-btn-amber !min-h-[40px] !px-2 !text-[12px]"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Drop Cone
              </button>
              <button
                type="button"
                onClick={() => setMonsoon((m) => !m)}
                className={`dnf-btn !min-h-[40px] !px-2 !text-[12px] ${monsoon ? 'dnf-btn-cyan' : ''}`}
              >
                <CloudRain className="w-3.5 h-3.5 shrink-0" /> Monsoon
              </button>
              <button
                type="button"
                onClick={() => setXray((x) => !x)}
                className={`dnf-btn !min-h-[40px] !px-2 !text-[12px] ${xray ? 'dnf-btn-emerald' : ''}`}
              >
                <Radar className="w-3.5 h-3.5 shrink-0" /> X-Ray
              </button>
            </div>

            {/* Live 1-line KaTeX substitution strip */}
            <div className="px-3.5 py-2.5 bg-[#121822] border-t border-[rgba(180,194,214,0.14)] flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <span className="font-mono-tab text-[10.5px] uppercase text-[#d98a4a]">Live Margin</span>
                <MathTex
                  latex={`\\text{TTC} = \\frac{d}{\\Delta v} = \\frac{${stats.distanceM.toFixed(1)}\\text{ m}}{${stats.closingMs.toFixed(1)}\\text{ m/s}} = ${stats.ttcSec.toFixed(1)}\\text{ s}`}
                />
              </div>
              <p className="text-[12px] text-[#b6c2d4] m-0 leading-snug">{stats.caption}</p>
            </div>
          </div>
        </section>

        {/* 2. Interactive "Anatomy of Unit 404" 5-Module Blueprint */}
        <section className="py-14 border-b border-[rgba(180,194,214,0.14)]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <div className="font-mono-tab text-[11px] uppercase tracking-[0.1em] text-[#d98a4a] mb-2">
                Anatomy of Unit 404
              </div>
              <h2 className="font-display text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] m-0">
                Five layers turn steel into a careful driver.
              </h2>
            </div>
            <span className="text-[13px] text-[#8e9cb2]">Tap any layer to inspect the module</span>
          </div>

          <div className="grid lg:grid-cols-[1.05fr_1fr] gap-8 items-center">
            {/* Top-down SVG Chassis Schematic */}
            <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[10px] p-4 sm:p-6">
              <svg viewBox="0 0 460 220" className="w-full h-auto block" role="img" aria-label="Interactive top-down schematic of Unit 404 showing all 5 autonomy layers">
                {/* Layer 5: Outer safety halo */}
                <rect
                  x="22"
                  y="24"
                  width="416"
                  height="172"
                  rx="26"
                  fill={activeLayer === 4 ? 'rgba(217,138,74,0.09)' : 'transparent'}
                  stroke={activeLayer === 4 ? '#d98a4a' : 'rgba(180,194,214,0.18)'}
                  strokeWidth={activeLayer === 4 ? 2.5 : 1.2}
                  strokeDasharray="6 5"
                  className="cursor-pointer transition-all"
                  onClick={() => setActiveLayer(4)}
                  onMouseEnter={() => setActiveLayer(4)}
                />

                {/* Layer 3: Forward path corridor */}
                <path
                  d="M 276 110 C 330 110, 352 84, 422 84 M 276 110 C 330 110, 352 136, 422 136"
                  fill="none"
                  stroke={activeLayer === 2 ? '#38bdf8' : 'rgba(56,189,248,0.28)'}
                  strokeWidth={activeLayer === 2 ? 3.5 : 1.6}
                  className="cursor-pointer anim-dash-flow"
                  onClick={() => setActiveLayer(2)}
                  onMouseEnter={() => setActiveLayer(2)}
                />

                {/* Layer 2: LiDAR optical fan */}
                <path
                  d="M 262 110 L 386 48 L 386 172 Z"
                  fill={activeLayer === 1 ? 'rgba(52,211,153,0.16)' : 'rgba(52,211,153,0.04)'}
                  stroke={activeLayer === 1 ? '#34d399' : 'rgba(52,211,153,0.28)'}
                  strokeWidth={activeLayer === 1 ? 2.2 : 1.1}
                  className="cursor-pointer transition-all"
                  onClick={() => setActiveLayer(1)}
                  onMouseEnter={() => setActiveLayer(1)}
                />

                {/* Layer 1: Wheels & chassis */}
                <g
                  className="cursor-pointer"
                  onClick={() => setActiveLayer(0)}
                  onMouseEnter={() => setActiveLayer(0)}
                >
                  <rect x="108" y="64" width="168" height="92" rx="18" fill="#121822" stroke={activeLayer === 0 ? '#38bdf8' : 'rgba(180,194,214,0.42)'} strokeWidth={activeLayer === 0 ? 2.8 : 1.6} />
                  {[
                    [126, 56],
                    [224, 56],
                    [126, 152],
                    [224, 152],
                  ].map(([wx, wy]) => (
                    <rect key={`${wx}-${wy}`} x={wx} y={wy} width="32" height="12" rx="4" fill={activeLayer === 0 ? '#38bdf8' : '#334158'} />
                  ))}
                  <rect x="234" y="76" width="24" height="68" rx="4" fill="#090d13" stroke="rgba(180,194,214,0.28)" />
                </g>

                {/* Layer 4: Neural compute core */}
                <g
                  className="cursor-pointer"
                  onClick={() => setActiveLayer(3)}
                  onMouseEnter={() => setActiveLayer(3)}
                >
                  <rect
                    x="152"
                    y="88"
                    width="64"
                    height="44"
                    rx="8"
                    fill={activeLayer === 3 ? 'rgba(167,139,250,0.26)' : '#090d13'}
                    stroke={activeLayer === 3 ? '#a78bfa' : 'rgba(167,139,250,0.5)'}
                    strokeWidth={activeLayer === 3 ? 2.6 : 1.4}
                  />
                  <text x="184" y="114" textAnchor="middle" fill="#e9d5ff" fontSize="11" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                    MIND
                  </text>
                </g>

                <text x="38" y="42" fill="#8e9cb2" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  UNIT 404 SCHEMATIC · TOP VIEW
                </text>
              </svg>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mt-4">
                {ANATOMY_LAYERS.map((layer, idx) => (
                  <button
                    key={layer.slug}
                    type="button"
                    onClick={() => setActiveLayer(idx)}
                    className={`px-2 py-2 min-h-[40px] rounded-[5px] border text-[11px] font-mono-tab cursor-pointer transition-colors ${
                      idx === 4 ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      activeLayer === idx
                        ? 'bg-[#171f2c] text-[#f2f4f8]'
                        : 'bg-transparent text-[#8e9cb2] border-[rgba(180,194,214,0.12)] hover:text-[#f2f4f8]'
                    }`}
                    style={activeLayer === idx ? { borderColor: layer.color } : undefined}
                  >
                    0{layer.num} · {selectedMod && layer.label.split(' ')[1]}
                  </button>
                ))}
              </div>
            </div>

            {/* Adjacent Editorial Panel */}
            <div key={selectedMod.slug} className="anim-enter flex flex-col gap-4 border-l-2 pl-6 py-2" style={{ borderColor: selectedMeta.color }}>
              <div className="font-mono-tab text-[11px] uppercase tracking-[0.09em]" style={{ color: selectedMeta.color }}>
                {selectedMeta.label} · {selectedMeta.zone}
              </div>
              <h3 className="font-display text-[26px] font-bold tracking-[-0.02em] m-0 leading-tight">
                {selectedMod.title}
              </h3>
              <p className="prose-workshop m-0">
                <strong className="text-[#f2f4f8]">Where you start:</strong> {selectedMeta.startIdea}
              </p>
              <p className="prose-workshop m-0">
                <strong className="text-[#f2f4f8]">Where you finish:</strong> {selectedMeta.masterySkill}
              </p>

              <div className="max-w-xs">
                <div className="flex justify-between font-mono-tab text-[11px] text-[#8e9cb2] mb-1.5">
                  <span>Progress</span>
                  <span style={{ color: selectedMeta.color }}>{modDone} / 7 units</span>
                </div>
                <div className="h-1.5 bg-[#171f2c] rounded-full overflow-hidden">
                  <div
                    className="h-full progress-fill rounded-full"
                    style={{ width: `${Math.round((modDone / 7) * 100)}%`, background: selectedMeta.color }}
                  />
                </div>
              </div>

              <div className="pt-1">
                <Link to={`/academy/${selectedMod.slug}`} className="dnf-btn dnf-btn-warm">
                  Open Module {selectedMod.num} <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 3. From Static Equation to Living Physics */}
        <section className="py-14 border-b border-[rgba(180,194,214,0.14)]">
          <div className="font-mono-tab text-[11px] uppercase tracking-[0.1em] text-[#d98a4a] mb-2">
            From Static Equation to Living Physics
          </div>
          <h2 className="font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.025em] mb-7">
            Clear theory paired with live simulations from minute one.
          </h2>

          <div className="grid md:grid-cols-2 gap-4 items-stretch">
            {/* Left Panel — On Paper */}
            <div className="bg-[#090d13] border border-[rgba(180,194,214,0.18)] rounded-[10px] p-5 flex flex-col justify-between gap-5">
              <div>
                <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.08em] text-[#b6c2d4] mb-3">
                  On Paper (Static Equation)
                </div>
                <div className="bg-[#121822] border border-[rgba(180,194,214,0.16)] px-4 py-5 rounded-[6px] text-center overflow-x-auto">
                  <MathTex
                    latex="d_{\text{stop}} = v \cdot t_{\text{delay}} + \frac{v^2}{2\mu g}"
                    displayMode
                  />
                </div>
              </div>
              <p className="prose-workshop text-[14.5px] m-0">
                A clean formula states the exact physics, but on a static page it is hard to feel how fast{' '}
                <MathTex latex="v^2" /> escalates or how rain reshapes your safety margin.
              </p>
            </div>

            {/* Right Panel — In DriverNotFound */}
            <div className="bg-[#121822] border border-[#34d399]/35 rounded-[10px] p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tab text-[10.5px] uppercase tracking-[0.08em] text-[#4ade80]">
                  In DriverNotFound (Interactive Intuition)
                </span>
                <div className="dnf-seg" role="group" aria-label="Road surface grip">
                  <button
                    type="button"
                    onClick={() => setDemoMonsoon(false)}
                    className={`dnf-seg-btn !min-h-[30px] !py-1 !px-2.5 !text-[11.5px] ${!demoMonsoon ? 'active' : ''}`}
                  >
                    Dry (μ 0.85)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoMonsoon(true)}
                    className={`dnf-seg-btn !min-h-[30px] !py-1 !px-2.5 !text-[11.5px] ${demoMonsoon ? 'active' : ''}`}
                  >
                    Monsoon (μ 0.48)
                  </button>
                </div>
              </div>

              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.18)] px-3.5 py-3 rounded-[6px] text-center overflow-x-auto">
                <MathTex
                  latex={`d_{\\text{stop}} = ${demoVms.toFixed(1)} \\cdot 0.15 + \\frac{${demoVms.toFixed(1)}^2}{2 \\cdot ${demoMu.toFixed(2)} \\cdot 9.81} = ${demoTotal.toFixed(1)}\\text{ m}`}
                  displayMode
                />
              </div>

              {/* Colour-coded symbol chips with units */}
              <div className="flex flex-wrap gap-2 text-[12px]">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#38bdf8]/14 border border-[#38bdf8]/40 text-[#7dd3fc]">
                  <MathTex latex="v" /> Speed ({demoVms.toFixed(1)} m/s)
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#d98a4a]/14 border border-[#d98a4a]/40 text-[#f5b982]">
                  <MathTex latex="t_{\text{delay}}" /> Delay (0.15 s)
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#34d399]/14 border border-[#34d399]/40 text-[#6ee7b7]">
                  <MathTex latex="\mu" /> Grip ({demoMu.toFixed(2)})
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-white/[0.06] border border-[rgba(180,194,214,0.22)] text-[#dbe6f5]">
                  <MathTex latex="g" /> 9.81 m/s²
                </span>
              </div>

              {/* Live speed slider + proportional stopping-zone bar */}
              <div className="pt-2 border-t border-[rgba(180,194,214,0.12)]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] mb-1">
                  <span className="text-[#b6c2d4]">Speed (40–120 km/h):</span>
                  <strong className="font-mono-tab text-[#f2f4f8]">
                    {demoSpeedKmh} km/h → {demoTotal.toFixed(1)} m ({ratioVs60.toFixed(1)}× braking vs 60)
                  </strong>
                </div>
                <input
                  type="range"
                  className="dnf-dial"
                  min={40}
                  max={120}
                  step={10}
                  value={demoSpeedKmh}
                  onChange={(e) => setDemoSpeedKmh(Number(e.target.value))}
                  aria-label="Test speed from 40 to 120 km/h"
                />
                <div className="h-3 bg-[#090d13] border border-[rgba(180,194,214,0.12)] rounded-full overflow-hidden flex mt-1">
                  <div
                    className="h-full bg-[#d98a4a] progress-fill"
                    title={`Reaction distance: ${demoReaction.toFixed(1)} m`}
                    style={{ width: `${Math.min(100, (demoReaction / maxBarM) * 100)}%` }}
                  />
                  <div
                    className="h-full progress-fill"
                    title={`Braking distance: ${demoBraking.toFixed(1)} m`}
                    style={{
                      width: `${Math.min(100 - Math.min(100, (demoReaction / maxBarM) * 100), (demoBraking / maxBarM) * 100)}%`,
                      background: demoMonsoon ? '#f59e0b' : '#38bdf8',
                    }}
                  />
                </div>
                <div className="flex justify-between font-mono-tab text-[10.5px] text-[#8e9cb2] mt-1.5">
                  <span>Reaction: {demoReaction.toFixed(1)} m · Braking: {demoBraking.toFixed(1)} m</span>
                  <span>Scale: 0 → {maxBarM} m</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Competing Minds & Indian Corridors */}
        <section className="py-12 grid lg:grid-cols-2 gap-10">
          <div>
            <div className="font-mono-tab text-[11px] uppercase tracking-[0.1em] text-[#8e9cb2] mb-2">
              Four Driving Minds
            </div>
            <h2 className="font-display text-[24px] font-bold mb-5">
              Honest labels on every AI driver.
            </h2>
            <div className="flex flex-col divide-y divide-[rgba(180,194,214,0.12)]">
              {(['math', 'neat', 'clone', 'rl'] as const).map((pid) => {
                const pm = POLICY_META[pid];
                return (
                  <div key={pid} className="py-3.5 flex items-start gap-3">
                    <span className="w-2.5 h-2.5 rounded-[2px] mt-1.5 shrink-0" style={{ background: pm.color }} />
                    <div>
                      <div className="text-[14.5px] font-semibold text-[#f2f4f8]">{pm.shortLabel}</div>
                      <div className="text-[13.5px] text-[#b6c2d4] leading-relaxed">{pm.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="font-mono-tab text-[11px] uppercase tracking-[0.1em] text-[#8e9cb2] mb-2">
              Seven Indian Corridors
            </div>
            <h2 className="font-display text-[24px] font-bold mb-5">
              Distinct road curves, grip, and traffic.
            </h2>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {CORRIDOR_LIST.map((c) => (
                <Link
                  key={c.id}
                  to={`/play?preset=${c.id}&mode=battle`}
                  className="p-3.5 rounded-[6px] bg-[#121822] border border-[rgba(180,194,214,0.14)] hover:border-[rgba(180,194,214,0.34)] no-underline text-[#f2f4f8] transition-colors"
                >
                  <div className="flex items-center justify-between font-mono-tab text-[10.5px] mb-1">
                    <span style={{ color: c.accent }} className="font-bold">{c.city}</span>
                    <span className="text-[#8e9cb2]">μ {c.baseMu.toFixed(2)}</span>
                  </div>
                  <div className="font-display font-semibold text-[14.5px]">{c.name}</div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
