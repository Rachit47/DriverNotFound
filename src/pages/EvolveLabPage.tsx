import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GitBranch,
  Play,
  ArrowRight,
  ChevronDown,
  Shuffle,
  Lock,
  AlertTriangle,
  BarChart3,
} from 'lucide-react';
import {
  createInnovationCounter,
  createMinimalGenome,
  mutateWeights,
  type NeatConnection,
  type NeatGenome,
  type SpeciesMemberSummary,
} from '../ai/neatEngine.ts';
import {
  DEFAULT_PPO_REWARDS,
  makeTrainedPpoPolicy,
  type PpoIterationMetrics,
  type PpoRewardWeights,
  type PpoTrainingMode,
} from '../ai/ppoTrainer.ts';
import type { PpoEvalSummary } from '../ai/ppoSimEnv.ts';
import { makeNeatPolicy } from '../ai/starterChampion.ts';
import { SHIPPED_NEAT_CHAMPION } from '../ai/shippedDrivers.ts';
import { MiniTestTrack } from '../components/MiniTestTrack.tsx';
import { ProfessorDirectorBar } from '../components/ProfessorDirectorBar.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { getDirectorMessage } from '../core/directorRules.ts';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { Mulberry32 } from '../core/prng.ts';
import { CORRIDOR_LIST } from '../core/roadSpline.ts';
import { nextDynamicSeed } from '../core/scenarios.ts';
import type { CorridorId, WeatherId } from '../core/types.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { audioEngine } from '../audio/audioEngine.ts';

const INPUT_LABELS = ['Far L', 'Near L', 'Centre', 'Near R', 'Far R', 'Speed', 'Offset', 'Yaw', 'Grip'];
const OUTPUT_LABELS = ['Steer', 'Pedal'];

function makeDefaultGen0(): NeatGenome {
  const rng = new Mulberry32(40488);
  const counter = createInnovationCounter();
  const g = createMinimalGenome(9, 2, rng, counter, 'gen0-default');
  mutateWeights(g, rng, 0.9, 0.55);
  g.generation = 0;
  return g;
}

const EVOLUTION_GLOSSARY = [
  { term: 'Population', plain: 'A group of tiny driving brains tested together each round.' },
  { term: 'Generation', plain: 'One full round of driving tests, keeping the best brains and mutating copies.' },
  { term: 'Genome', plain: 'The wiring blueprint (nodes and weighted connections) for one car brain.' },
  { term: 'Mutation', plain: 'A tiny random tweak to a wire weight, or adding a brand-new wire or neuron.' },
  { term: 'Species', plain: 'Brains grouped by similar wiring so brand-new experiments get a fair chance.' },
  { term: 'Fitness', plain: 'Scorecard rewarding distance + clean driving minus a heavy crash penalty.' },
];

function AnnotatedGenomeSvg({ genome }: { genome: NeatGenome }) {
  const [selectedConn, setSelectedConn] = useState<NeatConnection | null>(null);

  const ins = genome.nodes.filter((n) => n.kind === 'input');
  const hids = genome.nodes.filter((n) => n.kind === 'hidden');
  const outs = genome.nodes.filter((n) => n.kind === 'output');

  const pos = new Map<number, { x: number; y: number }>();
  ins.forEach((n, i) => pos.set(n.id, { x: 76, y: 18 + ((i + 0.5) / Math.max(1, ins.length)) * 214 }));
  hids.forEach((n, i) => pos.set(n.id, { x: 240, y: 26 + ((i + 0.5) / Math.max(1, hids.length)) * 198 }));
  outs.forEach((n, i) => pos.set(n.id, { x: 400, y: 60 + ((i + 0.5) / Math.max(1, outs.length)) * 130 }));

  const nodeLabel = (id: number, kind: string) => {
    if (kind === 'input') return INPUT_LABELS[id] ?? `In ${id}`;
    if (kind === 'output') return OUTPUT_LABELS[id - genome.inputCount] ?? `Out ${id}`;
    return `H${id}`;
  };

  return (
    <div className="flex flex-col gap-2">
      <svg viewBox="0 0 476 250" className="w-full h-auto block bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px]" role="img" aria-label="Annotated NEAT neural genome graph">
        {genome.connections
          .filter((c) => c.enabled)
          .map((c) => {
            const a = pos.get(c.from);
            const b = pos.get(c.to);
            if (!a || !b) return null;
            const isSel = selectedConn?.innovation === c.innovation;
            const col = c.weight >= 0 ? '#34d399' : '#f43f5e';
            return (
              <g key={c.innovation} className="cursor-pointer" onMouseEnter={() => setSelectedConn(c)} onClick={() => setSelectedConn(c)}>
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={col}
                  strokeOpacity={isSel ? 1 : 0.48}
                  strokeWidth={isSel ? 3.8 : Math.min(3.2, Math.max(1.0, Math.abs(c.weight) * 1.5))}
                />
                {/* Subtle animated signal pulse flowing left -> right */}
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="#f2f4f8"
                  strokeOpacity={isSel ? 0.85 : 0.25}
                  strokeWidth={1.2}
                  className="anim-dash-flow"
                />
              </g>
            );
          })}

        {genome.nodes.map((n) => {
          const p = pos.get(n.id);
          if (!p) return null;
          const col = n.kind === 'input' ? '#38bdf8' : n.kind === 'output' ? '#34d399' : '#a78bfa';
          return (
            <g key={n.id}>
              <circle cx={p.x} cy={p.y} r={n.kind === 'hidden' ? 9 : 7} fill="#090d13" stroke={col} strokeWidth={2.2} />
              {n.kind === 'input' && (
                <text x={p.x - 13} y={p.y + 4} textAnchor="end" fill="#b6c2d4" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {nodeLabel(n.id, n.kind)}
                </text>
              )}
              {n.kind === 'output' && (
                <text x={p.x + 14} y={p.y + 4} textAnchor="start" fill="#f2f4f8" fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif">
                  {nodeLabel(n.id, n.kind)}
                </text>
              )}
              {n.kind === 'hidden' && (
                <text x={p.x} y={p.y + 3} textAnchor="middle" fill="#e9d5ff" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                  {nodeLabel(n.id, n.kind)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[5px] px-3 py-2">
        <div className="flex items-center gap-3 text-[11.5px]">
          <span className="text-[#34d399]">● Positive Push</span>
          <span className="text-[#fda4af]">● Negative Pull</span>
        </div>
        {selectedConn ? (
          <span className="font-mono-tab text-[11px] text-[#f2f4f8]">
            Inn #{selectedConn.innovation}: {nodeLabel(selectedConn.from, genome.nodes.find((x) => x.id === selectedConn.from)?.kind ?? 'input')} →{' '}
            {nodeLabel(selectedConn.to, genome.nodes.find((x) => x.id === selectedConn.to)?.kind ?? 'output')}{' '}
            ({selectedConn.weight >= 0 ? 'pushes +' : 'pulls '}
            {selectedConn.weight.toFixed(2)})
          </span>
        ) : (
          <span className="text-[#8e9cb2]">Tap or hover any wire to inspect its weight</span>
        )}
      </div>
    </div>
  );
}

interface GenPoint {
  gen: number;
  best: number;
  mean: number;
  species: number;
  hiddenNodes: number;
  enabledConns: number;
}

export function EvolveLabPage() {
  useDocumentTitle('Evolution Lab — DriverNotFound');
  const savedChamp = useAppStore((s) => s.neatChampion);
  const setNeatChampion = useAppStore((s) => s.setNeatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);
  const setPpoModel = useAppStore((s) => s.setPpoModel);

  const [labTab, setLabTab] = useState<'neat' | 'ppo'>('neat');
  const [guideOpen, setGuideOpen] = useState(false);
  const [neatAdvOpen, setNeatAdvOpen] = useState(false);
  const [ppoAdvOpen, setPpoAdvOpen] = useState(false);
  const [generations, setGenerations] = useState(14);
  const [popSize, setPopSize] = useState(18);
  const [corridorId, setCorridorId] = useState<CorridorId>('sector-09');
  const [weather, setWeather] = useState<WeatherId>('dry');
  const [dynamicSeed, setDynamicSeed] = useState(true);
  const [seed, setSeed] = useState(40488);

  const [running, setRunning] = useState(false);
  const [workerError, setWorkerError] = useState('');
  const [history, setHistory] = useState<GenPoint[]>([]);
  const [speciesBreakdown, setSpeciesBreakdown] = useState<SpeciesMemberSummary[]>([]);
  const [deltaThreshold, setDeltaThreshold] = useState<number>(1.05);
  const [champion, setChampion] = useState<NeatGenome>(savedChamp ?? SHIPPED_NEAT_CHAMPION);
  const [gen0Genome, setGen0Genome] = useState<NeatGenome>(() => makeDefaultGen0());
  const [watchTarget, setWatchTarget] = useState<'gen0' | 'champ'>('champ');
  const workerRef = useRef<Worker | null>(null);
  const saltRef = useRef(1);

  // Real Browser PPO Lab state
  const [ppoTrainingMode, setPpoTrainingMode] = useState<PpoTrainingMode>('full-sim');
  const [ppoRewards, setPpoRewards] = useState<PpoRewardWeights>({ ...DEFAULT_PPO_REWARDS });
  const [ppoIterations, setPpoIterations] = useState(12);
  const [ppoClipEps, setPpoClipEps] = useState(0.2);
  const [ppoRunning, setPpoRunning] = useState(false);
  const [ppoHistory, setPpoHistory] = useState<PpoIterationMetrics[]>([]);
  const [ppoComparisons, setPpoComparisons] = useState<PpoEvalSummary[]>([]);
  const [ppoShieldOnTrack, setPpoShieldOnTrack] = useState(true);
  const [ppoError, setPpoError] = useState('');
  const [ppoStatus, setPpoStatus] = useState('');
  const ppoWorkerRef = useRef<Worker | null>(null);

  useEffect(() => () => {
    workerRef.current?.terminate();
    ppoWorkerRef.current?.terminate();
  }, []);

  const cancelPpoTraining = () => {
    if (!ppoWorkerRef.current) return;
    ppoWorkerRef.current.postMessage({ type: 'cancel' });
    setPpoStatus('Stopping after current round…');
  };

  const startPpoTraining = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    setPpoError('');
    setPpoComparisons([]);
    setPpoStatus(
      ppoTrainingMode === 'full-sim'
        ? 'Training on the full highway simulation in the background so the page stays smooth…'
        : 'Training on the simplified Quick Practice Track…'
    );
    ppoWorkerRef.current?.terminate();
    const w = new Worker(new URL('../workers/ppo.worker.ts', import.meta.url), { type: 'module' });
    ppoWorkerRef.current = w;
    setPpoRunning(true);
    setPpoHistory([]);

    w.onerror = (err) => {
      setPpoRunning(false);
      setPpoStatus('');
      setPpoError(err.message || 'Training stopped unexpectedly. Please try again.');
      w.terminate();
    };
    w.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as {
        type: string;
        history?: PpoIterationMetrics[];
        comparisons?: PpoEvalSummary[];
        checkpoint?: Parameters<typeof setPpoModel>[0];
      };
      if (msg.type === 'progress' && msg.history) {
        setPpoHistory(msg.history);
      } else if (msg.type === 'cancelled') {
        if (msg.history) setPpoHistory(msg.history);
        setPpoRunning(false);
        setPpoStatus('Training cancelled safely. Previous saved model kept.');
        w.terminate();
      } else if (msg.type === 'done' && msg.checkpoint) {
        if (msg.history) setPpoHistory(msg.history);
        if (msg.comparisons) setPpoComparisons(msg.comparisons);
        setPpoModel(msg.checkpoint);
        setPpoRunning(false);
        setPpoStatus('Done! Model saved on this device and tested on unseen roads.');
        audioEngine.playGoalChime();
        w.terminate();
      }
    };
    w.postMessage({
      type: 'train',
      trainingMode: ppoTrainingMode,
      seed: 404600,
      iterations: ppoIterations,
      rolloutSteps: ppoTrainingMode === 'full-sim' ? 64 : 128,
      clipEps: ppoClipEps,
      rewards: ppoRewards,
    });
  };

  const startEvolution = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    setWorkerError('');
    workerRef.current?.terminate();
    const w = new Worker(new URL('../workers/evolution.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    setRunning(true);
    setHistory([]);

    w.onerror = (err) => {
      setRunning(false);
      setWorkerError(err.message || 'Evolution worker failed unexpectedly. Please try again.');
      w.terminate();
    };

    w.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as {
        type: string;
        generation?: number;
        bestFitness?: number;
        meanFitness?: number;
        avgFitness?: number;
        speciesCount?: number;
        speciesBreakdown?: SpeciesMemberSummary[];
        deltaThreshold?: number;
        championHiddenNodes?: number;
        championEnabledConns?: number;
        gen0SampleGenome?: NeatGenome;
        champion?: NeatGenome;
      };
      if (msg.type === 'generation' && msg.generation && msg.champion) {
        if (msg.gen0SampleGenome) setGen0Genome(msg.gen0SampleGenome);
        if (msg.speciesBreakdown) setSpeciesBreakdown(msg.speciesBreakdown);
        if (msg.deltaThreshold !== undefined) setDeltaThreshold(msg.deltaThreshold);
        setHistory((h) => [
          ...h,
          {
            gen: msg.generation!,
            best: msg.bestFitness ?? 0,
            mean: msg.meanFitness ?? msg.avgFitness ?? 0,
            species: msg.speciesCount ?? 1,
            hiddenNodes: msg.championHiddenNodes ?? 0,
            enabledConns: msg.championEnabledConns ?? 0,
          },
        ]);
        setChampion(msg.champion);
      } else if (msg.type === 'done' && msg.champion) {
        if (msg.gen0SampleGenome) setGen0Genome(msg.gen0SampleGenome);
        setChampion(msg.champion);
        setNeatChampion(msg.champion);
        setRunning(false);
        audioEngine.playGoalChime();
        w.terminate();
      }
    };

    w.postMessage({
      type: 'start',
      seed,
      generations,
      popSize,
      corridorId,
      weather,
      dynamicSeed,
    });
  };

  const gen0Policy = useMemo(() => makeNeatPolicy(gen0Genome), [gen0Genome]);
  const champPolicy = useMemo(() => makeNeatPolicy(champion), [champion]);
  const trainedPpoPolicy = useMemo(
    () => makeTrainedPpoPolicy(ppoModel, { applyShield: ppoShieldOnTrack }),
    [ppoModel, ppoShieldOnTrack]
  );
  const lastPpo = ppoHistory[ppoHistory.length - 1];

  const maxFit = Math.max(220, ...history.map((h) => h.best));
  const minFit = Math.min(0, ...history.map((h) => h.mean));
  const fitSpan = Math.max(100, maxFit - minFit);
  const lastGen = history[history.length - 1];

  return (
    <div className="min-h-screen grid-bg text-[#f2f4f8]">
      <TopBar subtitle="NEAT Evolution Lab · Speciated DAG Arena" />
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 py-7 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono-tab text-[10.5px] text-[#c4b5fd] uppercase tracking-[0.09em] flex items-center gap-1.5 mb-2">
              <GitBranch className="w-3.5 h-3.5" /> Acyclic Neuroevolution (No Backprop) <TermBadge termId="neat" />
            </div>
            <h1 className="font-display text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] m-0">
              Evolve a Driving Brain (Evolution Lab)
            </h1>
            <p className="prose-workshop max-w-[62ch] mt-1.5 mb-0">
              <strong>What you&apos;re building:</strong> an AI that discovers driving on its own through trial and error. <strong>Try first:</strong> press the button below — higher score means driving further without crashing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="dnf-seg">
              <button
                type="button"
                onClick={() => setLabTab('neat')}
                className={`dnf-seg-btn ${labTab === 'neat' ? 'active' : ''}`}
              >
                Speciated NEAT
              </button>
              <button
                type="button"
                onClick={() => setLabTab('ppo')}
                className={`dnf-seg-btn ${labTab === 'ppo' ? 'active' : ''}`}
              >
                Browser PPO RL Lab
              </button>
            </div>
            <Link to="/exam" className="dnf-btn dnf-btn-warm">
              <BarChart3 className="w-4 h-4" /> Test in 100-Road Exam →
            </Link>
          </div>
        </div>

        {labTab === 'ppo' ? (
          <section className="flex flex-col gap-4">
            <div className="workshop-card p-4 border-l-[3px] border-l-[#2dd4bf]">
              <div className="font-mono-tab text-[10.5px] uppercase text-[#2dd4bf] font-bold mb-1">
                Real On-Device Learning · Full Highway Simulation vs. Quick Practice Track
              </div>
              <p className="prose-workshop m-0 text-[13.5px]">
                Unlike the built-in <strong>Risk-Aware Heuristic</strong> baseline in Proving Ground, this lab trains a real trial-and-error driving model directly on your device — running in the background so the page stays smooth. It trains on one set of roads and is scored on a <strong>separate set of unseen roads</strong>. Drop <em>Forward Pace</em> to <strong>0.0</strong> to see why poor rewards cause a timid stalling exploit!
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <div className="reticle p-4 flex flex-col gap-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tab text-[10.5px] text-[#2dd4bf] uppercase font-bold">
                    Training Environment &amp; Rewards
                  </span>
                  <div className="dnf-seg">
                    <button
                      type="button"
                      onClick={() => setPpoTrainingMode('full-sim')}
                      disabled={ppoRunning}
                      className={`dnf-seg-btn !py-1 !px-2 !text-[11px] ${ppoTrainingMode === 'full-sim' ? 'active' : ''}`}
                    >
                      Full Highway
                    </button>
                    <button
                      type="button"
                      onClick={() => setPpoTrainingMode('quick-practice')}
                      disabled={ppoRunning}
                      className={`dnf-seg-btn !py-1 !px-2 !text-[11px] ${ppoTrainingMode === 'quick-practice' ? 'active' : ''}`}
                    >
                      Quick Practice (Simplified)
                    </button>
                  </div>
                </div>
                {ppoTrainingMode === 'quick-practice' && (
                  <div className="text-[11.5px] text-[#fcd34d] bg-[#f59e0b]/12 border border-[#f59e0b]/40 rounded-[5px] px-2.5 py-1.5">
                    Simplified teaching track only — scores here are for fast intuition, not full highway performance.
                  </div>
                )}
                <label className="block">
                  <div className="flex justify-between text-[12.5px] text-[#b6c2d4]">
                    <span>Training Rounds</span>
                    <strong className="font-mono-tab text-[#f2f4f8]">{ppoIterations}</strong>
                  </div>
                  <input type="range" className="dnf-dial" min={2} max={40} step={2} value={ppoIterations} onChange={(e) => setPpoIterations(Number(e.target.value))} />
                </label>

                <div className="flex gap-2">
                  <button type="button" onClick={startPpoTraining} disabled={ppoRunning} className="dnf-btn dnf-signal-go flex-1 !min-h-[48px] !text-[14px]">
                    <Play className="w-4 h-4 fill-current" />
                    {ppoRunning ? `Training Round ${ppoHistory.length}/${ppoIterations}…` : 'Train & Save PPO Model →'}
                  </button>
                  {ppoRunning && (
                    <button type="button" onClick={cancelPpoTraining} className="dnf-btn dnf-btn-danger">
                      Stop
                    </button>
                  )}
                </div>

                <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPpoAdvOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2.5 min-h-[40px] bg-transparent border-0 text-[12.5px] text-[#dbe6f5] font-medium cursor-pointer"
                    aria-expanded={ppoAdvOpen}
                  >
                    <span>Advanced Tuning (Rewards &amp; Clip ε)</span>
                    <ChevronDown className={`w-4 h-4 text-[#8e9cb2] transition-transform duration-200 ${ppoAdvOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <div className="dnf-accordion" data-open={ppoAdvOpen ? 'true' : 'false'}>
                    <div>
                      <div className="px-3 pb-3.5 pt-2 flex flex-col gap-3 border-t border-[rgba(180,194,214,0.1)]">
                        {([
                          { key: 'forwardPace' as const, label: 'Forward Pace Reward', min: 0, max: 2.0, step: 0.1 },
                          { key: 'crashPenalty' as const, label: 'Crash Penalty', min: 0, max: 16, step: 1 },
                          { key: 'smoothness' as const, label: 'Smoothness (Low Jerk)', min: 0, max: 1.5, step: 0.05 },
                          { key: 'laneCentering' as const, label: 'Lane Centering', min: 0, max: 1.5, step: 0.05 },
                        ]).map((sl) => (
                          <label key={sl.key} className="block">
                            <div className="flex justify-between text-[12.5px] text-[#b6c2d4]">
                              <span>{sl.label}</span>
                              <strong className="font-mono-tab text-[#f2f4f8]">{ppoRewards[sl.key].toFixed(2)}</strong>
                            </div>
                            <input
                              type="range"
                              className="dnf-dial"
                              min={sl.min}
                              max={sl.max}
                              step={sl.step}
                              value={ppoRewards[sl.key]}
                              onChange={(e) => setPpoRewards((prev) => ({ ...prev, [sl.key]: Number(e.target.value) }))}
                            />
                          </label>
                        ))}
                        <label className="block">
                          <div className="flex justify-between text-[12px] text-[#b6c2d4]">
                            <span>Step Limit (Clip ε)</span>
                            <strong className="font-mono-tab text-[#f2f4f8]">±{ppoClipEps.toFixed(2)}</strong>
                          </div>
                          <input type="range" className="dnf-dial" min={0.05} max={0.5} step={0.05} value={ppoClipEps} onChange={(e) => setPpoClipEps(Number(e.target.value))} />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
                {ppoStatus && !ppoError && (
                  <div className="text-[11.5px] text-[#6ee7b7] font-mono-tab">{ppoStatus}</div>
                )}
                {ppoError && (
                  <div className="text-[12px] text-[#fecdd3] bg-[#f43f5e]/12 border border-[#f43f5e]/45 rounded-[5px] p-2.5">
                    {ppoError}
                  </div>
                )}
              </div>

              <div className="reticle p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tab text-[10.5px] uppercase">
                  <span className="text-[#4ade80] font-bold">Training vs. Unseen Road Score</span>
                  <span className="text-[#8e9cb2]">
                    {ppoModel
                      ? `Saved: ${ppoModel.iterationsTrained} rds (${ppoModel.trainingMode === 'quick-practice' ? 'Quick' : 'Full Sim'})`
                      : 'Not trained yet'}
                  </span>
                </div>

                {lastPpo?.timidParkerDetected && (
                  <ProfessorDirectorBar
                    compact
                    message={getDirectorMessage({
                      route: '/evolve',
                      currentStep: getCurrentJourneyStep({
                        completedUnits: [],
                        missionStars: {},
                        hasCloneModel: false,
                        hasNeatChampion: Boolean(savedChamp),
                        hasPpoModel: Boolean(ppoModel),
                      }),
                      ppoTimidParker: true,
                    })}
                  />
                )}
                {lastPpo?.timidParkerDetected && (
                  <div className="bg-[#f59e0b]/15 border border-[#f59e0b]/55 rounded-[6px] p-2.5 text-[12.5px] text-[#fde68a]">
                    <strong>Reward Hack Detected (Timid Parker):</strong> Your PPO model learned that parking near 0 km/h avoids crashes! Raise <em>Forward Pace Reward</em> above 0.5 and retrain.
                  </div>
                )}

                <svg viewBox="0 0 400 155" className="w-full h-auto block bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px]" role="img" aria-label="PPO training and unseen evaluation reward curves">
                  <line x1="36" y1="128" x2="388" y2="128" stroke="rgba(180,194,214,0.28)" />
                  <line x1="36" y1="12" x2="36" y2="128" stroke="rgba(180,194,214,0.28)" />
                  {ppoHistory.length > 1 ? (() => {
                    const vals = ppoHistory.flatMap((h) => (h.evalAvgReward !== undefined ? [h.avgReward, h.evalAvgReward] : [h.avgReward]));
                    const maxR = Math.max(10, ...vals);
                    const minR = Math.min(-10, ...vals);
                    const span = Math.max(10, maxR - minR);
                    const evalPts = ppoHistory
                      .map((h, i) => ({ h, i }))
                      .filter((x) => x.h.evalAvgReward !== undefined);
                    return (
                      <>
                        <text x="31" y="18" textAnchor="end" fill="#8e9cb2" fontSize="9" fontFamily="JetBrains Mono, monospace">{Math.round(maxR)}</text>
                        <text x="31" y="128" textAnchor="end" fill="#8e9cb2" fontSize="9" fontFamily="JetBrains Mono, monospace">{Math.round(minR)}</text>
                        <polyline
                          fill="none"
                          stroke="#2dd4bf"
                          strokeWidth="2.4"
                          points={ppoHistory
                            .map((h, i) => `${36 + (i / Math.max(1, ppoHistory.length - 1)) * 350},${126 - ((h.avgReward - minR) / span) * 110}`)
                            .join(' ')}
                        />
                        {evalPts.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="#d98a4a"
                            strokeWidth="2"
                            strokeDasharray="5 3"
                            points={evalPts
                              .map(({ h, i }) => `${36 + (i / Math.max(1, ppoHistory.length - 1)) * 350},${126 - (((h.evalAvgReward ?? 0) - minR) / span) * 110}`)
                              .join(' ')}
                          />
                        )}
                      </>
                    );
                  })() : (
                    <text x="212" y="72" textAnchor="middle" fill="#8e9cb2" fontSize="11" fontFamily="Inter, sans-serif">
                      Train to see live training &amp; unseen road scores
                    </text>
                  )}
                </svg>

                <div className="flex flex-wrap gap-3 text-[11px] font-mono-tab text-[#b6c2d4]">
                  <span className="inline-flex items-center gap-1.5"><span className="w-3 h-[3px] bg-[#2dd4bf] rounded" /> Training Roads</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-3 h-[3px] bg-[#d98a4a] rounded" /> Unseen Test Roads</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tab">
                  <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2 rounded-[5px]">
                    <div className="text-[10px] text-[#8e9cb2] uppercase">Train Score</div>
                    <div className="text-[13.5px] font-bold text-[#2dd4bf]">{lastPpo ? lastPpo.avgReward.toFixed(1) : '—'}</div>
                  </div>
                  <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2 rounded-[5px]">
                    <div className="text-[10px] text-[#8e9cb2] uppercase">Avg Speed</div>
                    <div className="text-[13.5px] font-bold text-[#f2f4f8]">{lastPpo ? `${lastPpo.avgSpeedKmh.toFixed(0)} km/h` : '—'}</div>
                  </div>
                  <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2 rounded-[5px]">
                    <div className="text-[10px] text-[#8e9cb2] uppercase">Crash Rate</div>
                    <div className="text-[13.5px] font-bold text-[#fda4af]">{lastPpo ? `${lastPpo.crashRatePct.toFixed(0)}%` : '—'}</div>
                  </div>
                  <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2 rounded-[5px]">
                    <div className="text-[10px] text-[#8e9cb2] uppercase">Unseen Score</div>
                    <div className="text-[13.5px] font-bold text-[#f5b982]">{lastPpo?.evalAvgReward !== undefined ? lastPpo.evalAvgReward.toFixed(1) : '—'}</div>
                  </div>
                </div>
              </div>
            </div>

            {ppoComparisons.length > 0 && (
              <div className="reticle p-4 flex flex-col gap-3">
                <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#f5b982]">
                  Fair Comparison on 6 Unseen Roads (Dry · Wet · Fog · Monsoon)
                </div>

                {/* Mobile Stacked Cards (< 768px) */}
                <div className="flex flex-col gap-2.5 md:hidden">
                  {ppoComparisons.map((c) => (
                    <div key={c.label} className="bg-[#090d13] border border-[rgba(180,194,214,0.18)] rounded-[7px] p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[13.5px] text-[#f2f4f8]">{c.label}</span>
                        <span className="font-mono-tab text-[14px] font-bold text-[#2dd4bf]">Score {c.avgReward.toFixed(1)}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 font-mono-tab text-[11px] pt-2 border-t border-[rgba(180,194,214,0.12)]">
                        <div><span className="text-[#8e9cb2] block text-[10px]">Crash %</span><strong>{c.crashRatePct.toFixed(0)}%</strong></div>
                        <div><span className="text-[#8e9cb2] block text-[10px]">Finished %</span><strong className="text-[#6ee7b7]">{c.completionRatePct.toFixed(0)}%</strong></div>
                        <div><span className="text-[#8e9cb2] block text-[10px]">Avg Speed</span><strong>{c.avgSpeedKmh.toFixed(0)} km/h</strong></div>
                        <div><span className="text-[#8e9cb2] block text-[10px]">Shield Help %</span><strong className="text-[#f5b982]">{c.shieldOverridePct.toFixed(1)}%</strong></div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[12px] min-w-[600px]">
                    <thead>
                      <tr className="border-b border-[rgba(180,194,214,0.2)] text-[#8e9cb2] font-mono-tab text-[10px] uppercase">
                        <th className="py-2 pr-2">Driver</th>
                        <th className="py-2 px-2">Score</th>
                        <th className="py-2 px-2">Crash %</th>
                        <th className="py-2 px-2">Finished %</th>
                        <th className="py-2 px-2">Avg Speed</th>
                        <th className="py-2 px-2">Stop %</th>
                        <th className="py-2 px-2">Min TTC</th>
                        <th className="py-2 pl-2">Shield Help %</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-tab">
                      {ppoComparisons.map((c) => (
                        <tr key={c.label} className="border-b border-[rgba(180,194,214,0.1)]">
                          <td className="py-2.5 pr-2 font-sans font-semibold text-[#f2f4f8]">{c.label}</td>
                          <td className="py-2.5 px-2 text-[#2dd4bf] font-bold">{c.avgReward.toFixed(1)}</td>
                          <td className="py-2.5 px-2">{c.crashRatePct.toFixed(0)}%</td>
                          <td className="py-2.5 px-2 text-[#6ee7b7]">{c.completionRatePct.toFixed(0)}%</td>
                          <td className="py-2.5 px-2">{c.avgSpeedKmh.toFixed(0)} km/h</td>
                          <td className="py-2.5 px-2">{c.excessiveStopPct.toFixed(0)}%</td>
                          <td className="py-2.5 px-2">{c.avgMinTtc.toFixed(2)}s</td>
                          <td className="py-2.5 pl-2 text-[#f5b982]">{c.shieldOverridePct.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11.5px] text-[#8e9cb2] m-0">
                  <strong>Shield Help %</strong> shows how often the safety brake stepped in to override the learned driving choice — keeping both actions strictly separate so you see the model&apos;s true skill.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] text-[#b6c2d4]">
                Preview saved PPO model on live road:
              </span>
              <button
                type="button"
                onClick={() => setPpoShieldOnTrack((v) => !v)}
                className={`dnf-btn !min-h-[32px] !text-[11.5px] ${ppoShieldOnTrack ? 'dnf-btn-emerald' : ''}`}
              >
                Safety Shield: {ppoShieldOnTrack ? 'ON (Protected)' : 'OFF (Raw Learned Action)'}
              </button>
            </div>

            <MiniTestTrack
              policyId="rl"
              policyFn={trainedPpoPolicy}
              corridorId={corridorId}
              weather={weather}
              label={
                ppoModel
                  ? `Trained PPO (${ppoModel.iterationsTrained} rds · ${ppoShieldOnTrack ? '+ Shield' : 'Raw Action'})`
                  : 'Not Trained Yet — Train PPO Above'
              }
              accentColor="#2dd4bf"
              resetKey={`${ppoModel?.iterationsTrained ?? 0}-${ppoShieldOnTrack}`}
            />
          </section>
        ) : (
        <>

        {/* Collapsible Plain-English Guided Walkthrough */}
        <div className="workshop-card overflow-hidden">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 bg-[#d98a4a]/10 border-0 border-b border-[#d98a4a]/30 text-[#fcd39c] text-[14px] font-semibold cursor-pointer hover:bg-[#d98a4a]/18 transition-colors"
          >
            <span className="inline-flex items-center gap-2 text-left">
              <span className="dnf-signal-dot" aria-hidden="true" />
              Plain-English Walkthrough: 6 Evolution Ideas Before You Press Start
            </span>
            <ChevronDown className={`w-4 h-4 text-[#f5b982] shrink-0 transition-transform duration-200 ${guideOpen ? 'rotate-180' : ''}`} />
          </button>
          <div className="dnf-accordion" data-open={guideOpen ? 'true' : 'false'}>
            <div>
              <div className="px-4 pb-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {EVOLUTION_GLOSSARY.map((g) => (
                  <div key={g.term} className="bg-[#090d13] border border-[rgba(180,194,214,0.12)] rounded-[6px] p-3">
                    <div className="font-mono-tab text-[11px] font-bold text-[#c4b5fd] mb-1">{g.term}</div>
                    <p className="text-[13px] text-[#b6c2d4] m-0 leading-snug">{g.plain}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          {/* Controls + Fitness Chart */}
          <div className="reticle p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-mono-tab text-[10.5px] text-[#c4b5fd] uppercase font-bold">
                Evolution Training Arena
              </span>
              <span className="font-mono-tab text-[10.5px] text-[#8e9cb2]">
                Seed #{seed}
              </span>
            </div>

            <button type="button" onClick={startEvolution} disabled={running} className="dnf-btn dnf-signal-go w-full !min-h-[48px] !text-[14px]">
              <Play className="w-4 h-4 fill-current" />
              {running ? `Evolving Gen ${history.length}/${generations}...` : 'Step 1: Evolve New Champion →'}
            </button>

            <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] overflow-hidden">
              <button
                type="button"
                onClick={() => setNeatAdvOpen((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2.5 min-h-[40px] bg-transparent border-0 text-[12.5px] text-[#dbe6f5] font-medium cursor-pointer"
                aria-expanded={neatAdvOpen}
              >
                <span>Advanced Tuning (Road, weather, population)</span>
                <ChevronDown className={`w-4 h-4 text-[#8e9cb2] transition-transform duration-200 ${neatAdvOpen ? 'rotate-180' : ''}`} />
              </button>
              <div className="dnf-accordion" data-open={neatAdvOpen ? 'true' : 'false'}>
                <div>
                  <div className="px-3 pb-3.5 pt-2 flex flex-col gap-3 border-t border-[rgba(180,194,214,0.1)]">
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <label className="block text-[12px] text-[#b6c2d4]">
                        <span className="block mb-1">Training Corridor</span>
                        <select
                          value={corridorId}
                          onChange={(e) => setCorridorId(e.target.value as CorridorId)}
                          className="w-full px-2.5 py-2 bg-[#121822] border border-[rgba(180,194,214,0.22)] rounded-[5px] text-[13px] text-[#f2f4f8]"
                        >
                          {CORRIDOR_LIST.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-[12px] text-[#b6c2d4]">
                        <span className="block mb-1">Weather</span>
                        <select
                          value={weather}
                          onChange={(e) => setWeather(e.target.value as WeatherId)}
                          className="w-full px-2.5 py-2 bg-[#121822] border border-[rgba(180,194,214,0.22)] rounded-[5px] text-[13px] text-[#f2f4f8]"
                        >
                          <option value="dry">Dry Clear</option>
                          <option value="wet">Wet Asphalt</option>
                          <option value="fog">Winter Fog</option>
                          <option value="monsoon">Heavy Monsoon</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <label className="block">
                        <div className="flex justify-between text-[12.5px] text-[#b6c2d4]">
                          <span>Generations</span>
                          <strong className="font-mono-tab text-[#f2f4f8]">{generations}</strong>
                        </div>
                        <input type="range" className="dnf-dial" min={5} max={40} step={1} value={generations} onChange={(e) => setGenerations(Number(e.target.value))} />
                      </label>
                      <label className="block">
                        <div className="flex justify-between text-[12.5px] text-[#b6c2d4]">
                          <span>Population Size</span>
                          <strong className="font-mono-tab text-[#f2f4f8]">{popSize}</strong>
                        </div>
                        <input type="range" className="dnf-dial" min={10} max={32} step={2} value={popSize} onChange={(e) => setPopSize(Number(e.target.value))} />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !dynamicSeed;
                        setDynamicSeed(next);
                        if (next) {
                          saltRef.current += 1;
                          setSeed(nextDynamicSeed(seed, saltRef.current));
                        }
                      }}
                      className={`dnf-btn w-full ${dynamicSeed ? 'dnf-btn-cyan' : ''}`}
                    >
                      {dynamicSeed ? <Shuffle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {dynamicSeed ? 'Dynamic Traffic per Gen' : 'Fixed Seed'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {workerError && (
              <div className="bg-[#f43f5e]/12 border border-[#f43f5e]/45 text-[#fecdd3] text-[12.5px] p-3 rounded-[6px] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>{workerError}</div>
              </div>
            )}

            {/* Fitness Chart */}
            <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-1.5">
                <span className="font-mono-tab uppercase text-[#8e9cb2]">Fitness = Distance + Clean − Crash</span>
                <div className="flex items-center gap-3">
                  <span className="text-[#c4b5fd]">— Best</span>
                  <span className="text-[#7dd3fc]">-- Mean</span>
                </div>
              </div>
              <svg viewBox="0 0 400 155" className="w-full h-auto block" role="img" aria-label="Best and average fitness over generations">
                <line x1="36" y1="128" x2="388" y2="128" stroke="rgba(180,194,214,0.28)" />
                <line x1="36" y1="12" x2="36" y2="128" stroke="rgba(180,194,214,0.28)" />
                <text x="31" y="18" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  {Math.round(maxFit)}
                </text>
                <text x="31" y="128" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  {Math.round(minFit)}
                </text>
                <text x="212" y="146" textAnchor="middle" fill="#8e9cb2" fontSize="9.5" fontFamily="Inter, sans-serif">
                  Generation (1 → {generations})
                </text>
                {history.length > 1 ? (
                  <>
                    <polyline
                      fill="none"
                      stroke="#a78bfa"
                      strokeWidth="2.5"
                      points={history
                        .map((h, i) => `${36 + (i / Math.max(1, history.length - 1)) * 350},${126 - ((h.best - minFit) / fitSpan) * 110}`)
                        .join(' ')}
                    />
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.8"
                      strokeDasharray="4 4"
                      points={history
                        .map((h, i) => `${36 + (i / Math.max(1, history.length - 1)) * 350},${126 - ((h.mean - minFit) / fitSpan) * 110}`)
                        .join(' ')}
                    />
                  </>
                ) : (
                  <text x="212" y="72" fill="#8e9cb2" fontSize="11" fontFamily="Inter, sans-serif" textAnchor="middle">
                    Press &quot;Evolve New Champion&quot; to watch fitness climb
                  </text>
                )}
              </svg>
            </div>
          </div>

          {/* Interactive Annotated Genome */}
          <div className="reticle p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between font-mono-tab text-[10.5px] uppercase">
              <span className="text-[#4ade80] font-bold">Interactive Champion Genome</span>
              <span className="text-[#b6c2d4]">Gen {champion.generation} · Fit {champion.fitness.toFixed(1)}</span>
            </div>

            <AnnotatedGenomeSvg genome={champion} />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tab">
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2.5 rounded-[5px]">
                <div className="text-[10px] text-[#8e9cb2] uppercase">Hidden</div>
                <div className="text-[14.5px] font-bold text-[#c4b5fd]">
                  {champion.nodes.filter((n) => n.kind === 'hidden').length}
                </div>
              </div>
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2.5 rounded-[5px]">
                <div className="text-[10px] text-[#8e9cb2] uppercase">Wires</div>
                <div className="text-[14.5px] font-bold text-[#4ade80]">
                  {champion.connections.filter((c) => c.enabled).length}
                </div>
              </div>
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2.5 rounded-[5px]">
                <div className="text-[10px] text-[#8e9cb2] uppercase">Species (δ={deltaThreshold.toFixed(2)})</div>
                <div className="text-[14.5px] font-bold text-[#7dd3fc]">
                  {lastGen ? lastGen.species : '—'}
                </div>
              </div>
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2.5 rounded-[5px]">
                <div className="text-[10px] text-[#8e9cb2] uppercase">Cycles</div>
                <div className="text-[14.5px] font-bold text-[#4ade80]">0 ✓</div>
              </div>
            </div>

            {speciesBreakdown.length > 0 && (
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-2.5 flex flex-col gap-1.5">
                <div className="font-mono-tab text-[10px] uppercase text-[#7dd3fc] font-bold">
                  Live Species Breakdown (Fitness Sharing)
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono-tab text-[10.5px]">
                  {speciesBreakdown.slice(0, 8).map((sp) => (
                    <span
                      key={sp.speciesId}
                      className="px-2 py-1 rounded-[4px] bg-[#121822] border border-[rgba(180,194,214,0.16)] text-[#dbe6f5]"
                    >
                      S{sp.speciesId} ({sp.size}) · best {sp.bestFitness.toFixed(0)} · adj {sp.avgAdjustedFitness.toFixed(0)}
                      {sp.stagnantGens > 0 ? ` · stag ${sp.stagnantGens}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live Gen-0 vs Evolved Champion Mini-Track */}
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[21px] font-bold m-0">
                Compare Gen 0 (Untrained) vs. Evolved Champion Live
              </h2>
              <p className="text-[13px] text-[#b6c2d4] m-0 mt-0.5">
                Watch both brains drive the exact same real physics road.
              </p>
            </div>
            <div className="dnf-seg">
              <button
                type="button"
                onClick={() => setWatchTarget('gen0')}
                className={`dnf-seg-btn ${watchTarget === 'gen0' ? 'active' : ''}`}
              >
                Watch Gen 0 (Untrained)
              </button>
              <button
                type="button"
                onClick={() => setWatchTarget('champ')}
                className={`dnf-seg-btn ${watchTarget === 'champ' ? 'active' : ''}`}
              >
                Watch Evolved Champion
              </button>
            </div>
          </div>

          <MiniTestTrack
            policyId="neat"
            policyFn={watchTarget === 'gen0' ? gen0Policy : champPolicy}
            corridorId={corridorId}
            weather={weather}
            label={
              watchTarget === 'gen0'
                ? 'Generation 0 (Random Untrained Wiring)'
                : `Evolved Champion (Gen ${champion.generation})`
            }
            accentColor={watchTarget === 'gen0' ? '#f59e0b' : '#a78bfa'}
            resetKey={`${watchTarget}-${champion.generation}-${champion.id}`}
          />

          <div className="bg-[#090d13] border border-[#d98a4a]/35 rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13.5px] text-[#dbe6f5] m-0 flex-1 min-w-[240px]">
              <strong className="text-[#f5b982]">Honesty check:</strong> Surviving one corridor shows progress, not full mastery — test your Champion on 100 unseen roads in the Exam!
            </p>
            <div className="flex flex-wrap gap-2">
              <Link to="/play?mode=battle&focus=neat" className="dnf-btn dnf-btn-violet">
                Race in Proving Ground
              </Link>
              <Link to="/exam" className="dnf-btn dnf-btn-warm">
                Test Champion in 100-Road Exam <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
        </>
        )}
      </main>
    </div>
  );
}
