import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Eye,
  Gauge,
  GitBranch,
  Lock,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { TopBar } from '../components/TopBar.tsx';
import { FirstBrakeChallenge } from '../components/FirstBrakeChallenge.tsx';
import { MathTex } from '../components/MathTex.tsx';
import { LIGHT_MODULES } from '../academy/curriculumMeta.ts';
import {
  DRIVER_DISPLAY,
  SHIPPED_EVAL_200,
  SHIPPED_NEAT_ARTIFACT,
  SHIPPED_PPO_ARTIFACT,
  isDriverLocked,
} from '../ai/shippedDrivers.ts';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { getReadyDriversLabel } from '../core/driverRegistry.ts';
import { GRAVITY, computeStoppingDistance } from '../core/physics.ts';
import { DEMO_REACTION_DELAY_SEC, DEMO_ROAD_GRIP } from '../core/scenarios.ts';
import { CORRIDOR_LIST } from '../core/roadSpline.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';

const ANATOMY_LAYERS = [
  {
    num: 1,
    slug: 'module-1',
    label: '01 Chassis & Control',
    short: '01 · Chassis',
    zone: 'Wheels & steering geometry',
    startIdea: 'Why a car spills masala chai when you slam the brake.',
    masterySkill: 'Stopping distance, friction circle, PID, Pure Pursuit & Stanley steering.',
    color: '#38bdf8',
  },
  {
    num: 2,
    slug: 'module-2',
    label: '02 Optical Eyes & Kalman',
    short: '02 · Sensors',
    zone: 'Sensor fan & blind-spot cone',
    startIdea: 'How a tall city bus hides a scooter right behind its corner.',
    masterySkill: 'Gaussian noise, log-odds grids, 2D Kalman & particle filtering.',
    color: '#34d399',
  },
  {
    num: 3,
    slug: 'module-3',
    label: '03 Fast Algorithms & A*',
    short: '03 · Planning',
    zone: 'Forward corridor & path arcs',
    startIdea: 'Why one brief brake tap turns into a standstill traffic wave.',
    masterySkill: 'Quadtrees, IDM waves, A* path search, Frenet curves & safety shields.',
    color: '#38bdf8',
  },
  {
    num: 4,
    slug: 'module-4',
    label: '04 Neural Minds',
    short: '04 · Neural AI',
    zone: 'On-board compute core',
    startIdea: 'Teaching a tiny brain using driving examples instead of rules.',
    masterySkill: 'MLP + Adam + DAgger, NEAT evolution & PPO reward shaping.',
    color: '#a78bfa',
  },
  {
    num: 5,
    slug: 'module-5',
    label: '05 Safety & Forensics',
    short: '05 · Safety',
    zone: 'Outer verification halo',
    startIdea: 'Checking why a car braked or crashed — never trusting black-box magic.',
    masterySkill: 'Saliency attribution, SOTIF risk, ODD pullovers & 100-road exams.',
    color: '#d98a4a',
  },
];

const LEARNING_LOOP = [
  { step: '01', title: 'Predict', desc: 'Call the outcome before the car rolls.', icon: Eye, color: '#7dd3fc' },
  { step: '02', title: 'Drive', desc: 'One or two controls on live Indian roads.', icon: Gauge, color: '#4ade80' },
  { step: '03', title: 'See why', desc: 'Inspect slow-mo replays and exact numbers.', icon: GitBranch, color: '#f5b982' },
  { step: '04', title: 'Fix it', desc: 'Tune the rule, model, or reward and retest.', icon: ShieldCheck, color: '#c4b5fd' },
];

export function LandingPage() {
  useDocumentTitle('DriverNotFound — Can you teach a car to understand the road?');

  const completedUnits = useAppStore((s) => s.completedUnits);
  const completedCount = completedUnits.length;
  const missionStars = useAppStore((s) => s.missionStars);
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);

  const journeyStep = useMemo(
    () =>
      getCurrentJourneyStep({
        completedUnits,
        missionStars,
        hasCloneModel: Boolean(cloneModel),
        hasNeatChampion: Boolean(neatChampion),
        hasPpoModel: Boolean(ppoModel),
      }),
    [completedUnits, missionStars, cloneModel, neatChampion, ppoModel]
  );

  const [activeLayer, setActiveLayer] = useState(0);
  const [demoSpeedKmh, setDemoSpeedKmh] = useState(60);
  const [demoMonsoon, setDemoMonsoon] = useState(false);

  const demoMu = demoMonsoon ? DEMO_ROAD_GRIP.monsoon : DEMO_ROAD_GRIP.dry;
  const demoVms = demoSpeedKmh / 3.6;
  const demoDelay = DEMO_REACTION_DELAY_SEC.avStack;
  const demoStop = computeStoppingDistance(demoVms, demoMu, demoDelay);
  const demoReaction = demoStop.reaction;
  const demoBraking = demoStop.braking;
  const demoTotal = demoStop.total;
  const baseBraking60 = computeStoppingDistance(60 / 3.6, demoMu, demoDelay).braking;
  const ratioVs60 = demoBraking / Math.max(0.01, baseBraking60);
  const maxBarM = 128;

  const selectedMod = LIGHT_MODULES[activeLayer] ?? LIGHT_MODULES[0];
  const selectedMeta = ANATOMY_LAYERS[activeLayer] ?? ANATOMY_LAYERS[0];
  const modDone = selectedMod.units.filter((u) => completedUnits.includes(u.id)).length;

  return (
    <div className="min-h-screen bg-[#080c11] text-[#f2f4f8] relative overflow-x-clip">
      {/* Subtle NH-night atmospheric backdrop (pure CSS, GPU composited) */}
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 68% 44% at 18% 0%, rgba(16,185,129,0.14), transparent 62%), radial-gradient(ellipse 56% 42% at 88% 8%, rgba(56,189,248,0.10), transparent 58%), linear-gradient(to right, rgba(238,242,245,0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(238,242,245,0.025) 1px, transparent 1px)',
          backgroundSize: 'auto, auto, 56px 56px, 56px 56px',
        }}
        aria-hidden="true"
      />

      <TopBar />

      <main className="relative max-w-[1180px] mx-auto px-4 sm:px-6 pb-20">
        {/* 1. Flagship Hero — Editorial Value Prop + Live Highway Telemetry Card */}
        <section className="grid lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-12 items-center pt-8 pb-10 sm:pt-14 sm:pb-14 border-b border-[rgba(238,242,245,0.1)]">
          <div className="flex flex-col">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-[#0c1b18] border border-[#34d399]/35 font-mono-tab text-[12px] text-[#6ee7b7] mb-5">
              <span className="w-2 h-2 rounded-full bg-[#34d399] motion-safe:animate-pulse" aria-hidden="true" />
              Self-Driving Studio · 100% In-Browser
            </div>

            <h1 className="font-display text-[clamp(30px,5vw,56px)] font-bold tracking-[-0.03em] leading-[1.07] m-0 mb-5 text-[#f7fafc]">
              Can you teach a car to{' '}
              <span
                className="text-transparent bg-clip-text"
                style={{ backgroundImage: 'linear-gradient(100deg, #4ade80 0%, #2dd4bf 55%, #38bdf8 100%)' }}
              >
                understand the road?
              </span>
            </h1>

            <p className="prose-workshop text-[16px] sm:text-[17.5px] leading-[1.58] max-w-[49ch] m-0 mb-7 text-[#c9d6e5]">
              35 interactive physics benches, a real 60 Hz highway proving ground, and driving brains you can inspect, train, and crash-test with zero sign-up.
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <Link
                to={completedCount === 0 ? '/academy/module-1?unit=1.1' : journeyStep.route}
                className="dnf-btn dnf-signal-go !min-h-[48px] !px-6 !text-[15px] transition-transform hover:-translate-y-0.5"
              >
                <Play className="w-4 h-4 fill-current" />
                {completedCount === 0
                  ? 'Start Chapter 1'
                  : `Continue: ${journeyStep.stepTitle}`}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#try-it"
                className="dnf-btn dnf-signal-help !min-h-[48px] !px-5 !text-[14.5px] transition-transform hover:-translate-y-0.5"
              >
                <span className="dnf-signal-dot" aria-hidden="true" />
                Try 10-sec challenge <ArrowDown className="w-4 h-4" />
              </a>
            </div>

            {completedCount > 0 && (
              <div className="mt-3">
                <Link to="/home" className="inline-flex py-2 text-[13px] text-[#7dd3fc] no-underline hover:underline">
                  Open 5-Chapter Journey ({journeyStep.percentComplete}% complete) →
                </Link>
              </div>
            )}

            <dl className="grid grid-cols-4 gap-3 sm:gap-5 mt-8 pt-6 border-t border-[rgba(238,242,245,0.1)] max-w-[460px] m-0">
              {[
                { v: '35', l: 'Live benches' },
                { v: '4', l: 'AI & rule brains' },
                { v: '7', l: 'Indian roads' },
                { v: '0', l: 'Servers needed' },
              ].map((s) => (
                <div key={s.l}>
                  <dt className="sr-only">{s.l}</dt>
                  <dd className="m-0">
                    <div className="font-display text-[22px] sm:text-[26px] font-bold text-[#f7fafc] leading-none">{s.v}</div>
                    <div className="text-[12px] text-[#9fb0c4] mt-1 leading-tight">{s.l}</div>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Right Hero Visual — Crisp Stylized Top-Down Highway Telemetry Card (zero heavy bundle) */}
          <div className="relative rounded-[16px] bg-[#0e141c] border border-[rgba(238,242,245,0.15)] shadow-[0_24px_70px_rgba(0,0,0,0.52)] overflow-hidden">
            {/* Instrument header */}
            <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#0a0f16] border-b border-[rgba(238,242,245,0.1)] font-mono-tab text-[12px]">
              <span className="inline-flex items-center gap-1.5 sm:gap-2 text-[#d3dde8] min-w-0 truncate">
                <span className="w-2 h-2 rounded-full bg-[#38bdf8] shrink-0" aria-hidden="true" />
                <span className="truncate">NH-44 · Live Preview</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#09241a] border border-[#34d399]/50 text-[#6ee7b7] whitespace-nowrap shrink-0">
                <CheckCircle2 className="w-3 h-3 shrink-0" /> SAFE · 2.8s
              </span>
            </div>

            {/* Minimal top-down 3-lane highway telemetry SVG */}
            <svg
              viewBox="0 0 460 280"
              className="w-full h-auto block bg-[#111820]"
              role="img"
              aria-label="Top-down preview of Unit 404 scanning a three-lane highway with radar fan and safe path curve"
            >
              <defs>
                <linearGradient id="dnfSensorCone" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="dnfRoadAsphalt" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1b222a" />
                  <stop offset="50%" stopColor="#202832" />
                  <stop offset="100%" stopColor="#1a2129" />
                </linearGradient>
              </defs>

              {/* Verge */}
              <rect x="0" y="0" width="460" height="280" fill="#101816" />
              {/* Shoulders */}
              <rect x="0" y="34" width="460" height="212" fill="#28303a" />
              {/* Matte NH tarmac */}
              <rect x="0" y="44" width="460" height="192" fill="url(#dnfRoadAsphalt)" />

              {/* Kerb yellow markings — locked in exact sync with white lane dashes */}
              <line
                x1="0"
                y1="41"
                x2="496"
                y2="41"
                stroke="#f2b705"
                strokeWidth="6"
                opacity="0.88"
                className="anim-road-flow"
              />
              <line
                x1="-12"
                y1="239"
                x2="496"
                y2="239"
                stroke="#f2b705"
                strokeWidth="6"
                opacity="0.88"
                className="anim-road-flow"
              />

              {/* Animated white lane dashes — exact same period (36 px) & speed */}
              <line
                x1="0"
                y1="108"
                x2="496"
                y2="108"
                stroke="rgba(242,244,248,0.42)"
                strokeWidth="2.4"
                className="anim-road-flow"
              />
              <line
                x1="0"
                y1="172"
                x2="496"
                y2="172"
                stroke="rgba(242,244,248,0.42)"
                strokeWidth="2.4"
                className="anim-road-flow"
              />

              {/* Radar / Lidar sensor fan */}
              <path d="M 134 140 L 385 62 L 385 218 Z" fill="url(#dnfSensorCone)" />
              <line x1="134" y1="140" x2="316" y2="140" stroke="#34d399" strokeWidth="1.6" strokeDasharray="5 5" opacity="0.8" />
              <line x1="134" y1="140" x2="365" y2="86" stroke="#38bdf8" strokeWidth="1.1" opacity="0.45" />
              <line x1="134" y1="140" x2="365" y2="196" stroke="#38bdf8" strokeWidth="1.1" opacity="0.45" />

              {/* Planned smooth lane-change Frenet arc (visual telemetry) */}
              <path
                d="M 136 140 C 205 140, 225 76, 310 76 L 430 76"
                fill="none"
                stroke="#4ade80"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.9"
              />
              <circle cx="310" cy="76" r="4" fill="#4ade80" />

              {/* Braking margin band ahead of Ego */}
              <rect x="138" y="132" width="112" height="16" rx="4" fill="#38bdf8" opacity="0.16" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 3" />
              <text x="194" y="164" textAnchor="middle" fill="#7dd3fc" fontSize="12" fontFamily="JetBrains Mono, monospace">
                Stop 24.4 m
              </text>

              {/* Lead slow vehicle in middle lane (bounding box detected) */}
              <g transform="translate(320 124)">
                <rect x="-8" y="-8" width="70" height="48" rx="6" fill="none" stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="4 3" />
                <rect x="0" y="0" width="54" height="32" rx="7" fill="#3b2f1e" stroke="#f59e0b" strokeWidth="1.8" />
                <rect x="34" y="5" width="11" height="22" rx="3" fill="#1b2430" />
                <rect x="-28" y="-33" width="110" height="20" rx="5" fill="#0b1118" fillOpacity="0.94" stroke="#f59e0b" strokeOpacity="0.45" strokeWidth="1" />
                <text x="27" y="-19" textAnchor="middle" fill="#fde68a" fontSize="12" fontFamily="JetBrains Mono, monospace">
                  Slow · 34 km/h
                </text>
              </g>

              {/* Distant traffic in right lane */}
              <g transform="translate(242 189)">
                <rect x="0" y="0" width="46" height="28" rx="6" fill="#232c38" stroke="#64748b" strokeWidth="1.5" />
                <rect x="29" y="4" width="9" height="20" rx="2" fill="#0f151d" />
              </g>

              {/* Ego car — Unit 404 */}
              <g transform="translate(76 123)">
                <rect x="-6" y="-6" width="68" height="46" rx="10" fill="#38bdf8" opacity="0.12" />
                <rect x="0" y="0" width="56" height="34" rx="8" fill="#0b3a53" stroke="#38bdf8" strokeWidth="2.2" />
                <rect x="31" y="5" width="14" height="24" rx="3" fill="#09131c" />
                <rect x="52" y="5" width="3" height="6" rx="1" fill="#e0f2fe" />
                <rect x="52" y="23" width="3" height="6" rx="1" fill="#e0f2fe" />
                <rect x="1" y="6" width="3" height="6" rx="1" fill="#fb7185" />
                <rect x="1" y="22" width="3" height="6" rx="1" fill="#fb7185" />
                <rect x="-10" y="-32" width="76" height="20" rx="5" fill="#0b1118" fillOpacity="0.94" stroke="#38bdf8" strokeOpacity="0.5" strokeWidth="1" />
                <text x="28" y="-18" textAnchor="middle" fill="#e0f2fe" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  UNIT 404
                </text>
              </g>

              {/* Planned overtake callout */}
              <text x="372" y="64" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontFamily="JetBrains Mono, monospace">
                Clear lane →
              </text>
            </svg>

            {/* Clean instrument telemetry footer */}
            <div className="grid grid-cols-4 divide-x divide-[rgba(238,242,245,0.09)] bg-[#0a0f16] border-t border-[rgba(238,242,245,0.1)] font-mono-tab text-center">
              {[
                { k: 'Speed', v: '68 km/h', c: '#f7fafc' },
                { k: 'Grip μ', v: '0.85', c: '#6ee7b7' },
                { k: 'TTC', v: '2.8 s', c: '#7dd3fc' },
                { k: 'Sim', v: '60 Hz', c: '#d3dde8' },
              ].map((m) => (
                <div key={m.k} className="py-2.5 px-1">
                  <div className="text-[12px] text-[#9fb0c4]">{m.k}</div>
                  <div className="text-[13px] font-bold mt-0.5" style={{ color: m.c }}>{m.v}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 2. Honest Drivers Snapshot — live status right under hero */}
        <section className="py-8 border-b border-[rgba(238,242,245,0.1)]" aria-label="Driving brains status">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span className="font-mono-tab text-[12px] uppercase tracking-[0.07em] text-[#9fb0c4]">
              Driving Brains · {getReadyDriversLabel(Boolean(cloneModel))}
            </span>
            <Link to="/exam" className="inline-flex items-center gap-1 py-1.5 text-[13px] text-[#7dd3fc] no-underline hover:underline min-h-[40px]">
              Compare on 100 unseen roads <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(['math', 'neat', 'rl', 'clone'] as const).map((pid) => {
              const d = DRIVER_DISPLAY[pid];
              const locked = isDriverLocked(pid, {
                hasCloneModel: Boolean(cloneModel),
                hasPpoModel: Boolean(ppoModel),
              });
              const evalEntry = SHIPPED_EVAL_200.drivers[pid].native;
              const badge = locked
                ? 'Locked'
                : evalEntry
                  ? `${evalEntry.completionRatePct}%`
                  : 'Ready';
              const metaNote = locked
                ? 'Record a drive in Clone Lab to unlock'
                : pid === 'math' && evalEntry
                  ? `If-then physics rules · ${SHIPPED_EVAL_200.seedCount} unseen roads`
                  : pid === 'neat' && evalEntry
                    ? `Gen ${SHIPPED_NEAT_ARTIFACT.genome.generation} evolved · ${SHIPPED_EVAL_200.seedCount} unseen roads`
                    : pid === 'rl' && !ppoModel && SHIPPED_PPO_ARTIFACT.shipped && evalEntry
                      ? `PPO trained (seed ${SHIPPED_PPO_ARTIFACT.seed}) · ${SHIPPED_EVAL_200.seedCount} unseen roads`
                      : 'Trained from your recorded drive';
              return (
                <Link
                  key={pid}
                  to={pid === 'clone' && locked ? '/clone' : '/exam'}
                  className="rounded-[10px] bg-[#10161e] border p-3.5 no-underline text-[#f2f4f8] flex flex-col justify-between gap-2.5 transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#141c26]"
                  style={{ borderColor: locked ? 'rgba(245,158,11,0.38)' : `${d.color}4d` }}
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-[15px] inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span style={{ color: d.color }} aria-hidden="true">{d.shapeGlyph}</span>
                        {d.name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono-tab text-[12px] px-2 py-0.5 rounded-[4px] border shrink-0 whitespace-nowrap ${
                          locked
                            ? 'bg-[#2b1f08] border-[#f59e0b]/55 text-[#fde68a]'
                            : 'bg-[#09241a] border-[#34d399]/55 text-[#a7f3d0]'
                        }`}
                      >
                        {locked ? <Lock className="w-3 h-3 shrink-0" /> : <CheckCircle2 className="w-3 h-3 shrink-0" />}
                        {badge}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#b6c2d4] m-0 leading-snug">{d.whatIsIt}</p>
                  </div>
                  <div className="font-mono-tab text-[11px] text-[#9fb0c4] pt-2 border-t border-[rgba(238,242,245,0.08)]">
                    {metaNote}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3. Interactive 10-Second Braking Challenge (moved below hero where it belongs!) */}
        <section id="try-it" className="py-12 sm:py-16 border-b border-[rgba(238,242,245,0.1)] scroll-mt-16">
          <div className="max-w-[64ch] mb-6">
            <div className="font-mono-tab text-[12px] uppercase tracking-[0.08em] text-[#4ade80] mb-2">
              Hands-On Warmup · 10 Seconds
            </div>
            <h2 className="font-display text-[26px] sm:text-[34px] font-bold tracking-[-0.025em] m-0 mb-2 text-[#f7fafc]">
              Test your instinct before reading a single formula.
            </h2>
            <p className="prose-workshop text-[15px] m-0 text-[#b6c2d4]">
              Most drivers underestimate wet-road braking distance. Try one stop on dry tarmac, then flip on monsoon rain and watch the numbers change.
            </p>
          </div>
          <FirstBrakeChallenge />
        </section>

        {/* 4. Four-Step Learning Loop */}
        <section className="py-12 sm:py-14 border-b border-[rgba(238,242,245,0.1)]">
          <div className="font-mono-tab text-[12px] uppercase tracking-[0.08em] text-[#7dd3fc] mb-2">
            How Every Lesson Works
          </div>
          <h2 className="font-display text-[26px] sm:text-[32px] font-bold tracking-[-0.025em] m-0 mb-7 text-[#f7fafc]">
            Intuition first. Equations second.
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {LEARNING_LOOP.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-[12px] bg-[#10161e] border border-[rgba(238,242,245,0.12)] p-5 flex flex-col gap-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(238,242,245,0.28)]"
                  style={{ borderTop: `2px solid ${item.color}` }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tab text-[12px] font-bold" style={{ color: item.color }}>
                      STEP {item.step}
                    </span>
                    <Icon className="w-4 h-4" style={{ color: item.color }} />
                  </div>
                  <div className="font-display font-bold text-[19px] text-[#f7fafc]">{item.title}</div>
                  <p className="text-[14px] leading-snug text-[#b6c2d4] m-0">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Static Equation → Live Physics Intuition (KaTeX lazy-loaded off initial paint) */}
        <section className="py-12 sm:py-14 border-b border-[rgba(238,242,245,0.1)]">
          <div className="font-mono-tab text-[12px] uppercase tracking-[0.08em] text-[#f5b982] mb-2">
            From Static Equation to Living Physics
          </div>
          <h2 className="font-display text-[26px] sm:text-[32px] font-bold tracking-[-0.025em] mb-6 mt-0 text-[#f7fafc]">
            Clear theory paired with live simulations from minute one.
          </h2>

          <div className="grid md:grid-cols-2 gap-4 items-stretch">
            {/* Left: Static paper equation (KaTeX) */}
            <div className="bg-[#0e141c] border border-[rgba(238,242,245,0.14)] rounded-[12px] p-5 flex flex-col justify-between gap-5">
              <div>
                <div className="font-mono-tab text-[12px] uppercase tracking-[0.06em] text-[#9fb0c4] mb-3">
                  On Paper (Static Equation)
                </div>
                <div
                  role="img"
                  className="bg-[#080c11] border border-[rgba(238,242,245,0.14)] px-4 py-7 rounded-[8px] flex items-center justify-center text-[#f7fafc]"
                  aria-label="Stopping distance equals speed times delay plus speed squared divided by 2 mu g"
                >
                  <MathTex
                    latex="d_{\text{stop}} = v \cdot t_{\text{delay}} + \frac{v^2}{2\mu g}"
                    displayMode
                  />
                </div>
              </div>
              <p className="prose-workshop text-[14.5px] m-0 text-[#c9d6e5]">
                A clean formula states the exact physics, but on a static page it is hard to feel how fast <MathTex latex="v^2" /> jumps or how monsoon rain shrinks your safety margin.
              </p>
            </div>

            {/* Right: Live interactive formula (KaTeX) + color-coded variable chips */}
            <div className="bg-[#0e171c] border border-[#34d399]/40 rounded-[12px] p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tab text-[12px] uppercase tracking-[0.06em] text-[#4ade80]">
                  In DriverNotFound (Interactive)
                </span>
                <div className="dnf-seg" role="group" aria-label="Road surface grip">
                  <button
                    type="button"
                    onClick={() => setDemoMonsoon(false)}
                    className={`dnf-seg-btn !min-h-[40px] !px-3 !text-[12.5px] ${!demoMonsoon ? 'active' : ''}`}
                  >
                    Dry (μ {DEMO_ROAD_GRIP.dry.toFixed(2)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoMonsoon(true)}
                    className={`dnf-seg-btn !min-h-[40px] !px-3 !text-[12.5px] ${demoMonsoon ? 'active' : ''}`}
                  >
                    Monsoon (μ {DEMO_ROAD_GRIP.monsoon.toFixed(2)})
                  </button>
                </div>
              </div>

              {/* Real KaTeX display math with live substituted colored values */}
              <div className="bg-[#080c11] border border-[rgba(238,242,245,0.14)] px-3 py-4 rounded-[8px] flex items-center justify-center text-[#f7fafc] overflow-x-auto">
                <MathTex
                  latex={`d_{\\text{stop}} = \\textcolor{#7dd3fc}{${demoVms.toFixed(1)}} \\cdot \\textcolor{#f5b982}{${demoDelay.toFixed(2)}} + \\frac{\\textcolor{#7dd3fc}{${demoVms.toFixed(1)}}^2}{2 \\cdot \\textcolor{#6ee7b7}{${demoMu.toFixed(2)}} \\cdot ${GRAVITY.toFixed(2)}} = \\textcolor{#4ade80}{${demoTotal.toFixed(1)}\\text{ m}}`}
                  displayMode
                  ariaLabel={`Stopping distance equals ${demoTotal.toFixed(1)} metres`}
                />
              </div>

              {/* Color-coded variable chips matching the equation & bar */}
              <div className="flex flex-wrap gap-1.5 font-mono-tab text-[12px]" aria-label="Equation variables legend">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#0b2538] border border-[#38bdf8]/55 text-[#7dd3fc]">
                  <MathTex latex="v" /> Speed ({demoVms.toFixed(1)} m/s)
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#2a1b0d] border border-[#d98a4a]/60 text-[#fcd39c]">
                  <MathTex latex="t_{\text{delay}}" /> Car delay ({demoDelay.toFixed(2)} s)
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#0b261e] border border-[#34d399]/55 text-[#6ee7b7]">
                  <MathTex latex="\mu" /> Grip ({demoMu.toFixed(2)})
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#141a24] border border-[rgba(180,194,214,0.28)] text-[#cbd5e1]">
                  <MathTex latex="g" /> {GRAVITY.toFixed(2)} m/s²
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap justify-between items-center gap-1 text-[12.5px] sm:text-[13px] font-mono-tab">
                  <label htmlFor="landing-speed-slider" className="text-[#c9d6e5]">Speed (40–120 km/h):</label>
                  <span className="text-[#f7fafc] font-semibold">
                    {demoSpeedKmh} km/h → {demoTotal.toFixed(1)} m ({ratioVs60.toFixed(1)}× braking vs 60)
                  </span>
                </div>
                <input
                  id="landing-speed-slider"
                  type="range"
                  min={40}
                  max={120}
                  step={5}
                  value={demoSpeedKmh}
                  onChange={(e) => setDemoSpeedKmh(Number(e.target.value))}
                  className="w-full h-2 rounded-lg appearance-none bg-[#1e2736] accent-[#4ade80] cursor-pointer"
                />
                <div className="h-3 w-full bg-[#080c11] rounded-full overflow-hidden flex border border-[rgba(238,242,245,0.12)] mt-1">
                  <div
                    className="h-full bg-[#d98a4a] transition-all duration-200"
                    style={{ width: `${Math.min(100, (demoReaction / maxBarM) * 100)}%` }}
                    title={`Reaction travel: ${demoReaction.toFixed(1)} m`}
                  />
                  <div
                    className="h-full bg-[#38bdf8] transition-all duration-200"
                    style={{ width: `${Math.min(100, (demoBraking / maxBarM) * 100)}%` }}
                    title={`Braking distance: ${demoBraking.toFixed(1)} m`}
                  />
                </div>
                <div className="flex flex-wrap justify-between gap-2 font-mono-tab text-[12px] text-[#9fb0c4]">
                  <span>
                    <span className="inline-block w-2 h-2 rounded-[2px] bg-[#d98a4a] mr-1.5" aria-hidden="true" />
                    Reaction: {demoReaction.toFixed(1)} m ·{' '}
                    <span className="inline-block w-2 h-2 rounded-[2px] bg-[#38bdf8] mr-1.5 ml-1" aria-hidden="true" />
                    Braking: {demoBraking.toFixed(1)} m
                  </span>
                  <span>Scale: 0 → {maxBarM} m</span>
                </div>
                <div className="text-[12px] text-[#9fb0c4] leading-snug">
                  Car computer reacts in {DEMO_REACTION_DELAY_SEC.avStack.toFixed(2)} s (vs {DEMO_REACTION_DELAY_SEC.human.toFixed(2)} s average human in the cow challenge above).
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Interactive Five-Chapter Blueprint */}
        <section className="py-12 sm:py-14 border-b border-[rgba(238,242,245,0.1)]">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
            <div>
              <div className="font-mono-tab text-[12px] uppercase tracking-[0.08em] text-[#4ade80] mb-2">
                Five-Chapter Path
              </div>
              <h2 className="font-display text-[26px] sm:text-[32px] font-bold tracking-[-0.025em] m-0 text-[#f7fafc]">
                Five layers turn steel into a careful driver.
              </h2>
            </div>
            <span className="text-[13px] text-[#9fb0c4]">Tap any layer to preview</span>
          </div>

          <div className="grid lg:grid-cols-[1.05fr_1fr] gap-8 items-center">
            <div className="bg-[#0c1118] border border-[rgba(238,242,245,0.13)] rounded-[12px] p-4 sm:p-6">
              <svg
                viewBox="0 0 460 220"
                className="w-full h-auto block"
                role="img"
                aria-label="Interactive five-layer schematic of Unit 404"
              >
                <rect
                  x="48"
                  y="24"
                  width="364"
                  height="172"
                  rx="24"
                  fill="none"
                  stroke={activeLayer === 4 ? '#d98a4a' : 'rgba(238,242,245,0.12)'}
                  strokeWidth={activeLayer === 4 ? 2.5 : 1.5}
                  strokeDasharray="6 6"
                />
                <path
                  d="M 278 110 L 408 42 L 408 178 Z"
                  fill={activeLayer === 1 ? 'rgba(52,211,153,0.18)' : 'rgba(52,211,153,0.04)'}
                  stroke={activeLayer === 1 ? '#34d399' : 'rgba(52,211,153,0.28)'}
                  strokeWidth={activeLayer === 1 ? 2.2 : 1.2}
                />
                <path
                  d="M 278 110 Q 345 110 398 76"
                  fill="none"
                  stroke={activeLayer === 2 ? '#38bdf8' : 'rgba(56,189,248,0.28)'}
                  strokeWidth={activeLayer === 2 ? 3 : 1.6}
                  className="anim-dash-flow"
                />
                <path
                  d="M 278 110 Q 345 110 398 144"
                  fill="none"
                  stroke={activeLayer === 2 ? '#38bdf8' : 'rgba(56,189,248,0.18)'}
                  strokeWidth={activeLayer === 2 ? 2.2 : 1.2}
                  strokeDasharray="4 4"
                />
                <rect
                  x="130"
                  y="68"
                  width="152"
                  height="84"
                  rx="18"
                  fill="#121822"
                  stroke={activeLayer === 0 ? '#38bdf8' : 'rgba(238,242,245,0.34)'}
                  strokeWidth={activeLayer === 0 ? 2.8 : 1.6}
                />
                <rect x="148" y="60" width="32" height="10" rx="3" fill={activeLayer === 0 ? '#38bdf8' : '#3d4859'} />
                <rect x="148" y="150" width="32" height="10" rx="3" fill={activeLayer === 0 ? '#38bdf8' : '#3d4859'} />
                <rect x="234" y="60" width="32" height="10" rx="3" fill={activeLayer === 0 ? '#38bdf8' : '#3d4859'} />
                <rect x="234" y="150" width="32" height="10" rx="3" fill={activeLayer === 0 ? '#38bdf8' : '#3d4859'} />
                <rect
                  x="176"
                  y="88"
                  width="56"
                  height="44"
                  rx="8"
                  fill={activeLayer === 3 ? 'rgba(167,139,250,0.22)' : '#090d13'}
                  stroke={activeLayer === 3 ? '#a78bfa' : 'rgba(238,242,245,0.28)'}
                  strokeWidth={activeLayer === 3 ? 2.5 : 1.2}
                />
                <text x="204" y="114" textAnchor="middle" fill={activeLayer === 3 ? '#c4b5fd' : '#c9d6e5'} fontSize="12" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                  MIND
                </text>
                <text x="68" y="48" fill="#9fb0c4" fontSize="12" fontFamily="JetBrains Mono, monospace">
                  UNIT 404 · TOP VIEW
                </text>
              </svg>

              <div className="flex flex-wrap gap-2 mt-4">
                {ANATOMY_LAYERS.map((layer, idx) => (
                  <button
                    key={layer.slug}
                    type="button"
                    onClick={() => setActiveLayer(idx)}
                    className="flex-1 min-w-[96px] min-h-[42px] px-2.5 py-2 rounded-[6px] font-mono-tab text-[12px] border cursor-pointer transition-all"
                    style={
                      activeLayer === idx
                        ? { background: `${layer.color}1c`, borderColor: layer.color, color: '#f7fafc' }
                        : { background: '#090d13', borderColor: 'rgba(238,242,245,0.14)', color: '#9fb0c4' }
                    }
                  >
                    {layer.short}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 pl-4 border-l-2" style={{ borderColor: selectedMeta.color }}>
              <div className="font-mono-tab text-[12px] uppercase tracking-[0.06em]" style={{ color: selectedMeta.color }}>
                {selectedMeta.label} · {selectedMeta.zone}
              </div>
              <h3 className="font-display text-[24px] font-bold m-0 text-[#f7fafc]">{selectedMod.title}</h3>
              <p className="prose-workshop text-[14.5px] m-0 text-[#c9d6e5]">
                <strong className="text-[#f7fafc]">Start:</strong> {selectedMeta.startIdea}
              </p>
              <p className="prose-workshop text-[14.5px] m-0 text-[#c9d6e5]">
                <strong className="text-[#f7fafc]">Finish:</strong> {selectedMeta.masterySkill}
              </p>
              <div className="pt-1">
                <div className="flex justify-between font-mono-tab text-[12px] text-[#9fb0c4] mb-1.5">
                  <span>Chapter progress</span>
                  <span>{modDone} of 7</span>
                </div>
                <div className="h-2 bg-[#161e29] rounded-full overflow-hidden">
                  <div
                    className="h-full transition-all duration-300 rounded-full"
                    style={{ width: `${Math.round((modDone / 7) * 100)}%`, background: selectedMeta.color }}
                  />
                </div>
              </div>
              <div className="pt-1">
                <Link to={`/academy/${selectedMod.slug}`} className="dnf-btn dnf-signal-go !min-h-[44px]">
                  Open Chapter {selectedMod.num} <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Seven Indian Corridors */}
        <section className="py-12 border-b border-[rgba(238,242,245,0.1)]">
          <div className="flex flex-wrap items-end justify-between gap-2 mb-6">
            <div>
              <div className="font-mono-tab text-[12px] uppercase tracking-[0.08em] text-[#9fb0c4] mb-2">
                Seven Indian Corridors
              </div>
              <h2 className="font-display text-[24px] sm:text-[28px] font-bold m-0 text-[#f7fafc]">
                Real curves, variable grip, and dense traffic.
              </h2>
            </div>
            <Link to="/play" className="inline-flex items-center gap-1 py-1.5 text-[13px] text-[#7dd3fc] no-underline hover:underline min-h-[40px]">
              Open Proving Ground <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {CORRIDOR_LIST.map((c) => (
              <Link
                key={c.id}
                to={`/play?preset=${c.id}&mode=battle`}
                className="p-4 rounded-[10px] bg-[#10161e] border border-[rgba(238,242,245,0.12)] hover:border-[rgba(238,242,245,0.34)] no-underline text-[#f7fafc] transition-all duration-150 hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between font-mono-tab text-[12px] mb-1.5">
                  <span style={{ color: c.accent }} className="font-bold">{c.city}</span>
                  <span className="text-[#9fb0c4]">μ {c.baseMu.toFixed(2)}</span>
                </div>
                <div className="font-display font-semibold text-[15.5px]">{c.name}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* Minimal Footer */}
        <footer className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[13px] text-[#9fb0c4]">
          <div>
            <strong className="text-[#f7fafc]">DriverNotFound</strong> — runs 100% in your browser. Zero accounts, zero servers, zero trackers.
          </div>
          <div className="flex flex-wrap gap-4">
            <Link to="/academy/module-1?unit=1.1" className="py-1 text-[#c9d6e5] no-underline hover:text-[#f7fafc] min-h-[40px] inline-flex items-center">
              Academy
            </Link>
            <Link to="/exam" className="py-1 text-[#c9d6e5] no-underline hover:text-[#f7fafc] min-h-[40px] inline-flex items-center">
              100-Road Exam
            </Link>
            <Link to="/settings" className="py-1 text-[#c9d6e5] no-underline hover:text-[#f7fafc] min-h-[40px] inline-flex items-center">
              Settings &amp; Privacy
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
