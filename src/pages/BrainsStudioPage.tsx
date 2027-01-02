import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Cpu,
  Gauge,
  Pause,
  Play,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { SHIPPED_NEAT_CHAMPION, SHIPPED_PPO_CHECKPOINT } from '../ai/shippedDrivers.ts';
import {
  AtlasLogicCircuit,
  DarwinBrainGraph,
  EchoFlashcardStage,
  MiniRoadStage,
  NovaPpoStage,
  UNTRAINED_GEN0_GENOME,
  evaluateAllFourBrains,
  getBrainDecision,
  usePrefersReducedMotion,
  type ArenaScenarioPreset,
} from '../components/BrainVisualStage.tsx';
import { MathTex } from '../components/MathTex.tsx';
import { TopBar } from '../components/TopBar.tsx';
import {
  AUTONOMOUS_DRIVER_IDS,
  DRIVER_REGISTRY,
  type AutonomousDriverId,
} from '../core/driverRegistry.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { audioEngine, type BrainAudioPersona } from '../audio/audioEngine.ts';

export type BrainsStudioTabId = AutonomousDriverId | 'compare';
export type BrainsDepthLevel = 'simple' | 'interactive' | 'technical';

export interface BrainsStudioTabMeta {
  id: BrainsStudioTabId;
  stepNum: number;
  label: string;
  shortLabel: string;
  color: string;
  nextLabel: string;
  nextTarget: BrainsStudioTabId | 'exam';
}

export const BRAINS_STUDIO_TABS: readonly BrainsStudioTabMeta[] = [
  {
    id: 'math',
    stepNum: 1,
    label: `1. ${DRIVER_REGISTRY.math.pairedLabel}`,
    shortLabel: `1. ${DRIVER_REGISTRY.math.shortLabel}`,
    color: DRIVER_REGISTRY.math.color,
    nextLabel: `Next: Meet ${DRIVER_REGISTRY.clone.shortLabel} (${DRIVER_REGISTRY.clone.pairedLabel.split(' · ')[1]}) →`,
    nextTarget: 'clone',
  },
  {
    id: 'clone',
    stepNum: 2,
    label: `2. ${DRIVER_REGISTRY.clone.pairedLabel}`,
    shortLabel: `2. ${DRIVER_REGISTRY.clone.shortLabel}`,
    color: DRIVER_REGISTRY.clone.color,
    nextLabel: `Next: Meet ${DRIVER_REGISTRY.neat.shortLabel} (${DRIVER_REGISTRY.neat.pairedLabel.split(' · ')[1]}) →`,
    nextTarget: 'neat',
  },
  {
    id: 'neat',
    stepNum: 3,
    label: `3. ${DRIVER_REGISTRY.neat.pairedLabel}`,
    shortLabel: `3. ${DRIVER_REGISTRY.neat.shortLabel}`,
    color: DRIVER_REGISTRY.neat.color,
    nextLabel: `Next: Meet ${DRIVER_REGISTRY.rl.shortLabel} (${DRIVER_REGISTRY.rl.pairedLabel.split(' · ')[1]}) →`,
    nextTarget: 'rl',
  },
  {
    id: 'rl',
    stepNum: 4,
    label: `4. ${DRIVER_REGISTRY.rl.pairedLabel}`,
    shortLabel: `4. ${DRIVER_REGISTRY.rl.shortLabel}`,
    color: DRIVER_REGISTRY.rl.color,
    nextLabel: 'Compare All 4 Live →',
    nextTarget: 'compare',
  },
  {
    id: 'compare',
    stepNum: 5,
    label: '5. Compare All 4 Live',
    shortLabel: '5. Compare',
    color: '#d98a4a',
    nextLabel: 'Test All 4 in 100-Road Exam →',
    nextTarget: 'exam',
  },
];

interface BrainGuideCopy {
  problem: string;
  howItDecides: string;
  analogy: string;
  howItLearns: string;
  formulaLatex: string;
  formulaCaption: string;
  inputsOutputs: string;
  limits: string;
  labPath: string;
  labLabel: string;
}

const BRAIN_GUIDES: Record<AutonomousDriverId, BrainGuideCopy> = {
  math: {
    problem: 'Drive safely on known highway hazards with crystal-clear rules you can verify every split second.',
    howItDecides: 'Measures speed, distance ahead, and road grip, calculates stopping distance and time-to-hit, then triggers whichever fixed rule matches first.',
    analogy: 'Like a pilot following a laminated cockpit checklist — calm, repeatable, and zero guesswork.',
    howItLearns: 'It never trains from examples. Engineers write the physics checks directly.',
    formulaLatex: 'd_{\\text{stop}} = v \\cdot t_r + \\frac{v^2}{2\\mu g}, \\quad \\text{TTC} = \\frac{\\text{gap}}{\\max(v_{\\text{close}}, \\epsilon)}',
    formulaCaption: 'Stopping distance combines reaction distance plus friction-limited braking.',
    inputsOutputs: 'Reads vehicle speed, lane clearances, obstacle gaps, and road grip → outputs lane-target steering angle and gas/brake pedal.',
    limits: 'Excels on expected hazards, but fixed rules cannot invent brand-new strategies for surprise edge cases nobody wrote down.',
    labPath: '/play',
    labLabel: 'Practise in Proving Ground →',
  },
  clone: {
    problem: 'Capture smooth, human-like driving habits directly from demonstrations instead of writing every rule by hand.',
    howItDecides: 'Sends 9 road readings through a tiny trained neural network that mimics the steering and pedal habits it saw during practice.',
    analogy: 'Like a learner driver watching hours of dashcam clips — great on familiar roads, nervous the first time they drift onto gravel.',
    howItLearns: 'Copies human driving flashcards, then improves further when DAgger rescue adds corrections from drifted spots.',
    formulaLatex: 'D_{k+1} = D_k \\cup \\left\\{\\big(s_{\\text{drifted}},\\; \\pi^*(s_{\\text{drifted}})\\big)\\right\\}',
    formulaCaption: 'DAgger adds corrective examples right where the student actually drifts.',
    inputsOutputs: 'Reads 5 distance rays, speed, lane offset, heading, and road grip → outputs smooth steering and throttle predictions.',
    limits: 'Low flashcard error alone never guarantees zero crashes — unfamiliar rain or cut-ins expose compounding drift until rescued.',
    labPath: '/clone',
    labLabel: 'Practise in Clone Lab →',
  },
  neat: {
    problem: 'Discover compact neural wiring from scratch without needing human driving clips or calculus backpropagation.',
    howItDecides: 'Signals travel left-to-right across an evolved loop-free graph of sensor inputs, hidden neurons, and weighted wires straight to steering and pedal.',
    analogy: 'Like breeding generations of paper planes — keep the designs that glide farthest without crashing, tweak their folds slightly, and repeat.',
    howItLearns: 'Evolves both connection weights and new neurons across generations by rewarding safe forward distance.',
    formulaLatex: 'y_j = \\tanh\\!\\left(b_j + \\sum_{i \\to j} w_{ij} \\cdot y_i\\right)',
    formulaCaption: 'Each neuron blends its incoming weighted signals and squashes the result smoothly between −1 and +1.',
    inputsOutputs: 'Reads 9 road signals into input nodes → evolved hidden nodes & skip wires → steering angle and gas/brake output.',
    limits: 'Hard to explain one single wire in plain words, and performance can dip on unseen road mixes outside training seeds.',
    labPath: '/evolve',
    labLabel: 'Practise in Evolution Lab →',
  },
  rl: {
    problem: 'Balance long-term trade-offs between making progress, riding smoothly, staying centred, and avoiding crashes.',
    howItDecides: 'Uses two paired networks: an Actor that chooses steering and pedal, and a Critic that estimates how good the current road situation is.',
    analogy: 'Like learning to cycle with a coach calling out small points for steady progress and gentle turns — never taking wild risks all at once.',
    howItLearns: 'Repeats simulated driving trials using exact reward weights (pace, smoothness, lane centering, crash penalty) with clipped PPO updates.',
    formulaLatex: 'L^{\\text{CLIP}} = \\mathbb{E}\\!\\left[\\min\\!\\left(r_t A_t,\\; \\operatorname{clip}(r_t, 1-\\epsilon, 1+\\epsilon) A_t\\right)\\right]',
    formulaCaption: 'Clipping keeps each training step inside a calm trust band so one bad trial cannot break the driver.',
    inputsOutputs: 'Reads 9 road signals → Actor outputs steering/pedal while Critic predicts expected future score using PPO env rewards.',
    limits: 'Sensitive to reward design: if progress is rewarded too weakly, the driver can stall timidly; under-trained checkpoints miss rare hazards.',
    labPath: '/evolve',
    labLabel: 'Practise in Evolution Lab →',
  },
};

const PRESETS: Record<
  ArenaScenarioPreset,
  { label: string; speedKmh: number; gapM: number; rainNoisePct: number; laneOffset: number }
> = {
  cruise: { label: 'Clear Cruise', speedKmh: 62, gapM: 56, rainNoisePct: 5, laneOffset: 0.02 },
  truck: { label: 'Drop Slow Truck', speedKmh: 72, gapM: 17, rainNoisePct: 15, laneOffset: 0.04 },
  'cutin-rain': { label: 'Sudden Cut-In + Rain', speedKmh: 84, gapM: 11, rainNoisePct: 80, laneOffset: 0.28 },
};

export function BrainsStudioPage() {
  useDocumentTitle('How the 4 Brains Work — DriverNotFound');
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);

  const [activeTab, setActiveTab] = useState<BrainsStudioTabId>('math');
  const [depth, setDepth] = useState<BrainsDepthLevel>('simple');
  const [speedKmh, setSpeedKmh] = useState(72);
  const [gapM, setGapM] = useState(17);
  const [rainNoisePct, setRainNoisePct] = useState(15);
  const [laneOffset, setLaneOffset] = useState(0.04);
  const [playing, setPlaying] = useState(true);
  const [roadPhase, setRoadPhase] = useState(0);
  const [daggerRescued, setDaggerRescued] = useState(false);
  const [compareGen0, setCompareGen0] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !playing) return;
    const id = window.setInterval(() => setRoadPhase((p) => p + 4), 110);
    return () => window.clearInterval(id);
  }, [reducedMotion, playing]);

  const activeNeat = compareGen0 ? UNTRAINED_GEN0_GENOME : (neatChampion ?? SHIPPED_NEAT_CHAMPION);
  const activePpo = ppoModel ?? SHIPPED_PPO_CHECKPOINT;

  const evalResult = useMemo(
    () =>
      evaluateAllFourBrains({
        speedKmh,
        gapM,
        rainNoisePct,
        laneOffset,
        cloneModel,
        neatGenome: activeNeat,
        ppoModel: activePpo,
        daggerRescued,
      }),
    [speedKmh, gapM, rainNoisePct, laneOffset, cloneModel, activeNeat, activePpo, daggerRescued]
  );

  const applyPreset = (key: ArenaScenarioPreset) => {
    const p = PRESETS[key];
    setSpeedKmh(p.speedKmh);
    setGapM(p.gapM);
    setRainNoisePct(p.rainNoisePct);
    setLaneOffset(p.laneOffset);
    setDaggerRescued(false);
  };

  const tabMeta = BRAINS_STUDIO_TABS.find((t) => t.id === activeTab) ?? BRAINS_STUDIO_TABS[0];
  const isCompare = activeTab === 'compare';
  const activeBrain: AutonomousDriverId = isCompare ? 'math' : activeTab;
  const guide = BRAIN_GUIDES[activeBrain];
  const entry = DRIVER_REGISTRY[activeBrain];

  const formatPedal = (t: number) =>
    t >= 0 ? `+${Math.round(t * 100)}% gas` : `${Math.round(t * 100)}% brake`;

  const renderControls = () => (
    <div className="rounded-[8px] border border-white/10 bg-[#090d13] p-3.5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(PRESETS) as ArenaScenarioPreset[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className="px-2.5 py-1.5 min-h-[36px] rounded-[6px] border border-[#d98a4a]/45 bg-[#1b150e] hover:bg-[#2a1f13] text-[#fde68a] font-mono-tab text-[11px] cursor-pointer"
            >
              {PRESETS[key].label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="px-2.5 py-1.5 min-h-[36px] rounded-[6px] border border-white/20 bg-[#121822] text-[12px] text-[#f2f4f8] inline-flex items-center gap-1 cursor-pointer"
            aria-label={playing ? 'Pause road animation' : 'Play road animation'}
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setRoadPhase((p) => p + 12);
            }}
            className="px-2.5 py-1.5 min-h-[36px] rounded-[6px] border border-white/20 bg-[#121822] text-[12px] text-[#f2f4f8] inline-flex items-center gap-1 cursor-pointer"
            aria-label="Step road animation"
          >
            <SkipForward className="w-3.5 h-3.5" /> Step
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 text-[12px]">
        <label className="flex flex-col gap-1">
          <span className="flex justify-between text-[#cbd5e1]">
            <span className="inline-flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-[#7dd3fc]" /> Speed
            </span>
            <strong className="font-mono-tab text-[#f2f4f8]">{speedKmh} km/h</strong>
          </span>
          <input
            type="range"
            className="dnf-dial"
            min={25}
            max={110}
            step={1}
            value={speedKmh}
            onChange={(e) => setSpeedKmh(Number(e.target.value))}
            aria-label="Shared speed"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="flex justify-between text-[#cbd5e1]">
            <span className="inline-flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#34d399]" /> Gap Ahead
            </span>
            <strong className="font-mono-tab text-[#f2f4f8]">{gapM} m</strong>
          </span>
          <input
            type="range"
            className="dnf-dial"
            min={4}
            max={68}
            step={1}
            value={gapM}
            onChange={(e) => setGapM(Number(e.target.value))}
            aria-label="Shared gap ahead"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="flex justify-between text-[#cbd5e1]">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#a78bfa]" /> Rain / Noise
            </span>
            <strong className="font-mono-tab text-[#f2f4f8]">{rainNoisePct}%</strong>
          </span>
          <input
            type="range"
            className="dnf-dial"
            min={0}
            max={100}
            step={5}
            value={rainNoisePct}
            onChange={(e) => setRainNoisePct(Number(e.target.value))}
            aria-label="Shared rain and sensor noise"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen grid-bg text-[#f2f4f8] overflow-x-clip">
      <TopBar subtitle="Visual Studio · How the 4 Brains Work" />

      <main className="max-w-[1120px] mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-5 pb-safe">
        {/* Header */}
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.09em] text-[#f5b982] flex items-center gap-1.5 mb-1.5">
              <Cpu className="w-3.5 h-3.5 shrink-0" /> Interactive Visual Museum · Real Policies
            </div>
            <h1 className="font-display text-[26px] sm:text-[34px] font-bold tracking-[-0.025em] m-0">
              How the 4 Brains Work
            </h1>
            <p className="prose-workshop max-w-[64ch] mt-1.5 mb-0">
              Meet all four autonomous drivers one calm step at a time — start with the plain idea, play with a live road test, then peek under the hood when you are ready.
            </p>
          </div>
          <Link to="/home" className="dnf-btn shrink-0">
            <ArrowLeft className="w-3.5 h-3.5" /> My Journey
          </Link>
        </header>

        {/* Top 5-Tab Persona Selector Strip (scrollable on mobile with full padding) */}
        <nav
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
          role="tablist"
          aria-label="Choose a driving brain"
        >
          {BRAINS_STUDIO_TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  audioEngine.unlock();
                  const personaMap: Partial<Record<BrainsStudioTabId, BrainAudioPersona>> = {
                    math: 'atlas',
                    clone: 'echo',
                    neat: 'darwin',
                    rl: 'nova',
                  };
                  const p = personaMap[t.id];
                  if (p) audioEngine.playBrainSignature(p);
                  else audioEngine.playUiTap();
                  setActiveTab(t.id);
                }}
                className="shrink-0 px-3.5 py-2.5 min-h-[42px] rounded-[7px] border font-mono-tab text-[12px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  borderColor: active ? t.color : 'rgba(180,194,214,0.2)',
                  background: active ? '#141d2b' : '#0b1018',
                  color: active ? t.color : '#cbd5e1',
                  boxShadow: active ? `0 0 0 1px ${t.color}44` : 'none',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* Single-Brain Guided 3-Level View */}
        {!isCompare ? (
          <section
            className="reticle p-4 sm:p-6 bg-[#0d131d] flex flex-col gap-5"
            style={{ borderColor: `${entry.color}55` }}
          >
            {/* Title & 3-Level Depth Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-[2px] shrink-0"
                  style={{ background: entry.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h2 className="font-display text-[20px] sm:text-[24px] font-bold m-0 leading-tight">
                    {entry.fullLabel}
                  </h2>
                  <p className="text-[13px] text-[#b6c2d4] m-0 mt-0.5">
                    {entry.plainEnglishSummary}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Explanation depth">
                {(
                  [
                    { id: 'simple', label: '1. Simple Idea' },
                    { id: 'interactive', label: '2. Interactive Sim' },
                    { id: 'technical', label: '3. Under the Hood' },
                  ] as const
                ).map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setDepth(lvl.id)}
                    className={`px-3 py-2 min-h-[38px] rounded-[6px] border font-mono-tab text-[11.5px] font-semibold cursor-pointer ${
                      depth === lvl.id
                        ? 'border-[#d98a4a] bg-[#241910] text-[#fde68a]'
                        : 'border-white/15 bg-[#090d13] text-[#cbd5e1] hover:text-[#f2f4f8]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Level 1: Simple Idea */}
            {depth === 'simple' && (
              <div className="flex flex-col gap-4">
                <div className="grid md:grid-cols-3 gap-3">
                  <div className="rounded-[8px] border border-white/12 bg-[#090d13] p-4">
                    <div className="font-mono-tab text-[10.5px] uppercase text-[#7dd3fc] mb-1">
                      What Problem It Solves
                    </div>
                    <p className="text-[14px] text-[#e6edf7] leading-relaxed m-0">
                      {guide.problem}
                    </p>
                  </div>
                  <div className="rounded-[8px] border border-white/12 bg-[#090d13] p-4">
                    <div className="font-mono-tab text-[10.5px] uppercase text-[#34d399] mb-1">
                      How It Decides
                    </div>
                    <p className="text-[14px] text-[#e6edf7] leading-relaxed m-0">
                      {guide.howItDecides}
                    </p>
                  </div>
                  <div className="rounded-[8px] border border-[#d98a4a]/35 bg-[#16110c] p-4">
                    <div className="font-mono-tab text-[10.5px] uppercase text-[#f5b982] mb-1">
                      Everyday Analogy
                    </div>
                    <p className="text-[14px] text-[#fef3c7] leading-relaxed m-0">
                      {guide.analogy}
                    </p>
                  </div>
                </div>

                {/* 3 Visual Pill Takeaways */}
                <div className="grid sm:grid-cols-3 gap-3 text-[13px]">
                  <div className="rounded-[7px] border border-white/12 bg-[#111926] p-3.5">
                    <div className="font-mono-tab text-[10px] uppercase text-[#94a3b8] mb-1">
                      How It Learns
                    </div>
                    <div className="text-[#f2f4f8]">{guide.howItLearns}</div>
                  </div>
                  <div className="rounded-[7px] border border-[#34d399]/35 bg-[#092018] p-3.5">
                    <div className="font-mono-tab text-[10px] uppercase text-[#6ee7b7] mb-1">
                      Biggest Strength
                    </div>
                    <div className="text-[#d1fae5]">{entry.strength}</div>
                  </div>
                  <div className="rounded-[7px] border border-[#f43f5e]/35 bg-[#230e14] p-3.5">
                    <div className="font-mono-tab text-[10px] uppercase text-[#fda4af] mb-1">
                      Watch Out For
                    </div>
                    <div className="text-[#ffe4e6]">{entry.weakness}</div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDepth('interactive')}
                    className="dnf-btn dnf-signal-go !min-h-[42px]"
                  >
                    <Play className="w-4 h-4 fill-current" /> Try Interactive Simulator →
                  </button>
                </div>
              </div>
            )}

            {/* Level 2: Interactive Visual Simulator */}
            {depth === 'interactive' && (
              <div className="flex flex-col gap-4">
                {renderControls()}
                <div className="grid lg:grid-cols-[1.15fr_1fr] gap-4 items-start">
                  <MiniRoadStage
                    evalResult={evalResult}
                    activeBrain={activeBrain}
                    roadPhase={roadPhase}
                    size="studio"
                  />
                  <div
                    className="rounded-[8px] border bg-[#090d13] p-4 flex flex-col gap-2"
                    style={{ borderColor: `${entry.color}55` }}
                  >
                    <div
                      className="font-mono-tab text-[11.5px] font-bold uppercase"
                      style={{ color: entry.color }}
                    >
                      Inside {entry.shortLabel} Right Now
                    </div>
                    {activeBrain === 'math' && (
                      <AtlasLogicCircuit evalResult={evalResult} technical={false} size="studio" />
                    )}
                    {activeBrain === 'clone' && (
                      <EchoFlashcardStage
                        evalResult={evalResult}
                        daggerRescued={daggerRescued}
                        onToggleRainDrift={() => {
                          setRainNoisePct(80);
                          setGapM(12);
                          setLaneOffset(0.32);
                          setDaggerRescued(false);
                        }}
                        onToggleDaggerRescue={() => setDaggerRescued((v) => !v)}
                        technical={false}
                        size="studio"
                      />
                    )}
                    {activeBrain === 'neat' && (
                      <DarwinBrainGraph
                        evalResult={evalResult}
                        compareGen0={compareGen0}
                        onToggleGen0={() => setCompareGen0((v) => !v)}
                        technical={false}
                        size="studio"
                      />
                    )}
                    {activeBrain === 'rl' && (
                      <NovaPpoStage evalResult={evalResult} technical={false} size="studio" />
                    )}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDepth('technical')}
                    className="dnf-btn dnf-btn-cyan !min-h-[40px]"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Peek Under the Hood →
                  </button>
                </div>
              </div>
            )}

            {/* Level 3: Under the Hood */}
            {depth === 'technical' && (
              <div className="flex flex-col gap-4">
                <div className="rounded-[8px] border border-white/15 bg-[#070a10] p-4 overflow-x-auto">
                  <div className="font-mono-tab text-[10.5px] uppercase text-[#7dd3fc] mb-2">
                    Core Equation
                  </div>
                  <MathTex latex={guide.formulaLatex} displayMode ariaLabel={`${entry.shortLabel} formula`} />
                  <p className="text-[12.5px] text-[#b6c2d4] m-0 mt-2">{guide.formulaCaption}</p>
                </div>

                <div className="grid md:grid-cols-2 gap-3 text-[13.5px]">
                  <div className="rounded-[8px] border border-white/12 bg-[#090d13] p-4">
                    <div className="font-mono-tab text-[10.5px] uppercase text-[#34d399] mb-1">
                      Inputs &amp; Outputs
                    </div>
                    <p className="m-0 text-[#e6edf7] leading-relaxed">{guide.inputsOutputs}</p>
                  </div>
                  <div className="rounded-[8px] border border-[#f59e0b]/35 bg-[#191308] p-4">
                    <div className="font-mono-tab text-[10.5px] uppercase text-[#fcd34d] mb-1">
                      Honest Simulator Limits
                    </div>
                    <p className="m-0 text-[#fef3c7] leading-relaxed">{guide.limits}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[12px] text-[#94a3b8]">
                    Needs training: <strong className="text-[#f2f4f8]">{entry.needsTraining}</strong>
                  </span>
                  <Link to={guide.labPath} className="dnf-btn dnf-signal-go !min-h-[42px]">
                    {guide.labLabel}
                  </Link>
                </div>
              </div>
            )}
          </section>
        ) : (
          /* Tab 5: Compare All 4 Live */
          <section className="reticle p-4 sm:p-6 bg-[#0d131d] flex flex-col gap-5">
            <div>
              <h2 className="font-display text-[22px] sm:text-[26px] font-bold m-0">
                Compare All 4 Brains on the Exact Same Road
              </h2>
              <p className="prose-workshop m-0 mt-1">
                Trigger one hazard below and watch <strong>Atlas</strong>, <strong>Echo</strong>, <strong>Darwin</strong>, and <strong>Nova</strong> react simultaneously using the real policies.
              </p>
            </div>

            {renderControls()}

            {/* Live 4-card reaction grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {AUTONOMOUS_DRIVER_IDS.map((id) => {
                const info = DRIVER_REGISTRY[id];
                const dec = getBrainDecision(evalResult, id);
                return (
                  <div
                    key={id}
                    className="rounded-[8px] border bg-[#090d13] p-3.5 flex flex-col gap-2"
                    style={{ borderColor: `${info.color}66` }}
                  >
                    <div
                      className="font-mono-tab text-[12px] font-bold flex items-center gap-1.5"
                      style={{ color: info.color }}
                    >
                      <span aria-hidden="true">{info.shapeGlyph}</span>
                      {info.pairedLabel}
                    </div>
                    <div className="font-mono-tab text-[18px] font-bold text-[#f2f4f8]">
                      {(dec.steer * 57.3).toFixed(1)}°
                    </div>
                    <div
                      className={`font-mono-tab text-[12px] font-semibold ${
                        dec.throttle >= 0 ? 'text-[#34d399]' : 'text-[#fda4af]'
                      }`}
                    >
                      {formatPedal(dec.throttle)}
                    </div>
                    <div className="text-[11.5px] text-[#b6c2d4] leading-snug">
                      {id === 'math'
                        ? evalResult.atlas.rule.label
                        : id === 'clone'
                          ? evalResult.echo.trained
                            ? `Error ${evalResult.echo.steerErrorDeg.toFixed(1)}° vs expert`
                            : 'Locked — train in Clone Lab first'
                          : id === 'neat'
                            ? `${evalResult.darwin.genome.nodes.length} nodes · ${evalResult.darwin.enabledConnections} active wires`
                            : `Step reward ${evalResult.nova.rewardTerms.totalReward.toFixed(2)} · Value ${evalResult.nova.valueEstimate !== null ? evalResult.nova.valueEstimate.toFixed(2) : 'N/A'}`}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Responsive Comparison Guide: Stacked cards on mobile, table on >= 768px */}
            <div className="flex flex-col gap-2 md:hidden">
              {AUTONOMOUS_DRIVER_IDS.map((id) => {
                const info = DRIVER_REGISTRY[id];
                return (
                  <div
                    key={id}
                    className="rounded-[7px] border border-white/12 bg-[#090d13] p-3 text-[12.5px] flex flex-col gap-1"
                  >
                    <div className="font-mono-tab font-bold" style={{ color: info.color }}>
                      {info.pairedLabel}
                    </div>
                    <div className="text-[#dbe6f5]"><strong>Training?</strong> {info.needsTraining}</div>
                    <div className="text-[#a7f3d0]"><strong>Best at:</strong> {info.strength}</div>
                    <div className="text-[#fecdd3]"><strong>Can fail when:</strong> {info.weakness}</div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px] min-w-[640px]">
                <thead>
                  <tr className="border-b border-white/15 text-[#94a3b8] font-mono-tab text-[10.5px] uppercase">
                    <th className="py-2 pr-3">Driver</th>
                    <th className="py-2 px-3">Needs Training?</th>
                    <th className="py-2 px-3">Best At</th>
                    <th className="py-2 pl-3">Can Fail When</th>
                  </tr>
                </thead>
                <tbody>
                  {AUTONOMOUS_DRIVER_IDS.map((id) => {
                    const info = DRIVER_REGISTRY[id];
                    return (
                      <tr key={id} className="border-b border-white/10">
                        <td className="py-3 pr-3 font-mono-tab font-bold whitespace-nowrap" style={{ color: info.color }}>
                          {info.pairedLabel}
                        </td>
                        <td className="py-3 px-3 text-[#dbe6f5]">{info.needsTraining}</td>
                        <td className="py-3 px-3 text-[#a7f3d0]">{info.strength}</td>
                        <td className="py-3 pl-3 text-[#fecdd3]">{info.weakness}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Clear Linear Direction Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <Link to="/home" className="text-[13px] text-[#94a3b8] hover:text-[#f2f4f8] no-underline inline-flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to My Journey
          </Link>
          {tabMeta.nextTarget === 'exam' ? (
            <Link to="/exam" className="dnf-btn dnf-signal-go !min-h-[44px]">
              {tabMeta.nextLabel}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setActiveTab(tabMeta.nextTarget as BrainsStudioTabId);
                setDepth('simple');
              }}
              className="dnf-btn dnf-signal-go !min-h-[44px]"
            >
              {tabMeta.nextLabel}
              <ArrowRight className="w-3.5 h-3.5 hidden" />
            </button>
          )}
        </footer>
      </main>
    </div>
  );
}
