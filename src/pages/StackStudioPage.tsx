import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Layers,
  Play,
  Save,
  Share2,
  Download,
  Upload,
  AlertTriangle,
  ArrowRight,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  Eye,
  Route,
  Compass,
  HelpCircle,
  X,
} from 'lucide-react';
import {
  CAR_BRAIN_MISSIONS,
  buildStackPolicyFn,
  compareStacksOnSeed,
  decodeStackUrlToken,
  encodeStackUrlToken,
  inspectStackCompatibility,
  runStackHeadless,
  validateStackConfig,
  type AutonomyStackConfig,
  type StackComparison,
  type StackControllerId,
  type StackLearnedBrainId,
  type StackPerceptionId,
  type StackPlannerId,
  type StackRunResult,
  type StackSafetyId,
} from '../core/autonomyStack.ts';
import { getDirectorMessage } from '../core/directorRules.ts';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { CORRIDOR_LIST } from '../core/roadSpline.ts';
import type { CorridorId, WeatherId } from '../core/types.ts';
import { DecisionRecorderPanel } from '../components/DecisionRecorderPanel.tsx';
import { InteractiveTerm } from '../components/InteractiveTerm.tsx';
import { MiniTestTrack } from '../components/MiniTestTrack.tsx';
import { ProfessorDirectorBar } from '../components/ProfessorDirectorBar.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';

const SAVED_STACKS_KEY = 'dnf_saved_stacks_v1';

function readSavedStacks(): AutonomyStackConfig[] {
  try {
    const raw = localStorage.getItem(SAVED_STACKS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => validateStackConfig(item))
      .filter((x): x is AutonomyStackConfig => x !== null)
      .slice(0, 12);
  } catch {
    return [];
  }
}

function writeSavedStacks(stacks: AutonomyStackConfig[]): void {
  try {
    localStorage.setItem(SAVED_STACKS_KEY, JSON.stringify(stacks.slice(0, 12)));
  } catch {
    // Ignore storage errors
  }
}

function DeltaPill({ value, unit, lowerIsBetter = false }: { value: number; unit: string; lowerIsBetter?: boolean }) {
  if (Math.abs(value) < 0.01) {
    return <span className="font-mono-tab text-[10.5px] text-[#8e9cb2]">Same</span>;
  }
  const improved = lowerIsBetter ? value < 0 : value > 0;
  return (
    <span
      className="font-mono-tab text-[10.5px] font-bold px-1.5 py-0.5 rounded-[3px]"
      style={{
        color: improved ? '#4ade80' : '#fda4af',
        background: improved ? 'rgba(52,211,153,0.14)' : 'rgba(244,63,94,0.14)',
      }}
    >
      {value > 0 ? `+${value}` : value}{unit} {improved ? '↑' : '↓'}
    </span>
  );
}

const PIPELINE_STAGES = [
  { num: 1 as const, label: '1. Eyes', sub: 'Read road & rain', color: '#38bdf8', icon: Eye },
  { num: 2 as const, label: '2. Route Planner', sub: 'Pick safe lane', color: '#a78bfa', icon: Route },
  { num: 3 as const, label: '3. Steering', sub: 'Smooth turns', color: '#34d399', icon: Compass },
  { num: 4 as const, label: '4. Emergency Brake', sub: 'Crash guard', color: '#f59e0b', icon: ShieldCheck },
];

export function StackStudioPage() {
  useDocumentTitle('Car Brain Builder — DriverNotFound');
  const [searchParams] = useSearchParams();
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);
  const completedUnits = useAppStore((s) => s.completedUnits);
  const missionStars = useAppStore((s) => s.missionStars);

  const hasUrlStack = Boolean(searchParams.get('stack'));
  const [mode, setMode] = useState<'guided' | 'sandbox'>(hasUrlStack ? 'sandbox' : 'guided');
  const [missionIdx, setMissionIdx] = useState(0);
  const activeMission = CAR_BRAIN_MISSIONS[missionIdx] ?? CAR_BRAIN_MISSIONS[0];

  const [stack, setStack] = useState<AutonomyStackConfig>(() => {
    const tok = searchParams.get('stack');
    const decoded = tok ? decodeStackUrlToken(tok) : null;
    return decoded ?? { ...CAR_BRAIN_MISSIONS[0].brokenStack };
  });

  const [beforeRun, setBeforeRun] = useState<StackRunResult | null>(null);
  const [afterRun, setAfterRun] = useState<StackRunResult | null>(null);
  const [comparison, setComparison] = useState<StackComparison | null>(null);
  const [savedStacks, setSavedStacks] = useState<AutonomyStackConfig[]>(readSavedStacks);
  const [status, setStatus] = useState('');
  const [driveNonce, setDriveNonce] = useState(0);
  const [legendOpen, setLegendOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const extras = useMemo(
    () => ({ cloneModel, neatChampion, ppoModel }),
    [cloneModel, neatChampion, ppoModel]
  );
  const validation = inspectStackCompatibility(stack, extras);
  const livePolicyFn = useMemo(() => buildStackPolicyFn(stack, extras), [stack, extras]);

  // Determine whether the active guided mission's target stage has been upgraded
  const isMissionUpgraded = useMemo(() => {
    const val = stack[activeMission.targetField];
    return activeMission.goodValues.includes(String(val));
  }, [stack, activeMission]);

  // Run baseline "Before" snapshot when switching missions
  useEffect(() => {
    if (mode !== 'guided') return;
    const baseRes = runStackHeadless(activeMission.brokenStack, extras);
    setBeforeRun(baseRes);
    setAfterRun(null);
  }, [missionIdx, mode]);

  // Initial sandbox comparison when entering sandbox
  useEffect(() => {
    if (mode === 'sandbox' && !comparison) {
      setComparison(compareStacksOnSeed(stack, extras));
    }
  }, [mode]);

  const selectMission = (idx: number) => {
    const m = CAR_BRAIN_MISSIONS[idx];
    if (!m) return;
    setMissionIdx(idx);
    setStack({ ...m.brokenStack });
    setDriveNonce((n) => n + 1);
    setStatus('');
  };

  const runMissionTestDrive = () => {
    const res = runStackHeadless(stack, extras);
    setAfterRun(res);
    setDriveNonce((n) => n + 1);
    setStatus(
      isMissionUpgraded
        ? `Test complete! Upgraded build drove ${res.distanceM} m (${res.survived ? 'Survived' : 'Crashed'}).`
        : 'Test complete — try upgrading the highlighted stage to compare!'
    );
  };

  const runSandboxCompare = () => {
    const res = compareStacksOnSeed(stack, extras);
    setComparison(res);
    setDriveNonce((n) => n + 1);
    setStatus(`Ran same-seed comparison (Seed #${stack.seed}, ${stack.weather}).`);
  };

  const handleSave = () => {
    const clean = validateStackConfig({ ...stack, id: `stk-${Date.now()}` });
    if (!clean) {
      setStatus('Build failed validation.');
      return;
    }
    const next = [clean, ...savedStacks.filter((s) => s.name !== clean.name)].slice(0, 12);
    setSavedStacks(next);
    writeSavedStacks(next);
    setStatus(`Saved "${clean.name}" on this device.`);
  };

  const handleShare = async () => {
    const tok = encodeStackUrlToken(stack);
    if (!tok) {
      setStatus('Build too large for share link — use Export JSON.');
      return;
    }
    const url = `${window.location.origin}/stack?stack=${tok}`;
    try {
      await navigator.clipboard.writeText(url);
      setStatus(`Copied Shareable Build Link (${tok.length} bytes)!`);
    } catch {
      setStatus(`Share URL ready: /stack?stack=${tok}`);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(stack, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dnf-car-brain-${stack.seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Exported validated Car Brain JSON.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || f.size > 512 * 1024) {
      setStatus('Invalid or oversized file.');
      return;
    }
    try {
      const parsed = validateStackConfig(JSON.parse(await f.text()));
      if (!parsed) {
        setStatus('Invalid JSON format.');
        return;
      }
      setStack(parsed);
      setMode('sandbox');
      setComparison(compareStacksOnSeed(parsed, extras));
      setDriveNonce((n) => n + 1);
      setStatus(`Loaded "${parsed.name}"!`);
    } catch {
      setStatus('Could not read JSON file.');
    }
  };

  const deleteSaved = (id: string) => {
    const next = savedStacks.filter((s) => s.id !== id);
    setSavedStacks(next);
    writeSavedStacks(next);
  };

  const activeNarrator =
    mode === 'guided'
      ? isMissionUpgraded
        ? activeMission.afterNarrator
        : activeMission.beforeNarrator
      : `Live preview: ${stack.perception} → ${stack.planner} → ${stack.controller} (${stack.safety === 'shield-on' ? 'Emergency Brake ON' : 'Emergency Brake OFF'}).`;

  const highlightStage = mode === 'guided' ? activeMission.targetStage : null;

  return (
    <div className="min-h-screen grid-bg text-[#f2f4f8] overflow-x-clip">
      <TopBar subtitle="Car Brain Builder · 4-Job Visual Pipeline" />

      <main className="max-w-[1220px] mx-auto px-3.5 sm:px-6 py-5 sm:py-7 flex flex-col gap-4 pb-safe">
        {/* Header + Mode Switcher */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tab text-[10.5px] text-[#d98a4a] uppercase tracking-[0.09em] flex items-center gap-1.5 mb-1">
              <Layers className="w-3.5 h-3.5" /> Visual Car Brain Builder
            </div>
            <h1 className="font-display text-[25px] sm:text-[31px] font-bold tracking-[-0.025em] m-0">
              Car Brain Builder
            </h1>
            <p className="prose-workshop max-w-[64ch] mt-1 mb-0 text-[14px] sm:text-[14.5px]">
              Every self-driving car has 4 jobs: <strong>See the road</strong> → <strong>Plan a path</strong> → <strong>Steer smoothly</strong> → <strong>Brake in emergencies</strong>. Build yours and watch it drive.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="dnf-seg" role="tablist" aria-label="Car Brain Builder mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'guided'}
                onClick={() => setMode('guided')}
                className={`dnf-seg-btn !min-h-[40px] ${mode === 'guided' ? 'active' : ''}`}
              >
                Guided Missions (4)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'sandbox'}
                onClick={() => setMode('sandbox')}
                className={`dnf-seg-btn !min-h-[40px] ${mode === 'sandbox' ? 'active' : ''}`}
              >
                Free Sandbox
              </button>
            </div>
          </div>
        </div>

        {/* Compact 4-Stage Visual Pipeline Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {PIPELINE_STAGES.map((st, idx) => {
            const Icon = st.icon;
            const isActive = highlightStage === st.num;
            return (
              <div
                key={st.num}
                className={`relative rounded-[8px] border px-3 py-2 flex items-center gap-2.5 transition-all ${
                  isActive
                    ? 'bg-[#172133] border-[#d98a4a]'
                    : 'bg-[#0c1017] border-[rgba(180,194,214,0.14)]'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0"
                  style={{ background: `${st.color}1c`, color: st.color }}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[#f2f4f8] truncate">{st.label}</div>
                  <div className="text-[10.5px] text-[#8e9cb2] truncate">{st.sub}</div>
                </div>
                {idx < 3 && (
                  <span className="hidden lg:inline text-[#d98a4a]/60 font-mono-tab text-[12px] absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none">
                    →
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Guided Mission Selector Tabs */}
        {mode === 'guided' && (
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
            {CAR_BRAIN_MISSIONS.map((m, idx) => {
              const active = idx === missionIdx;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => selectMission(idx)}
                  className={`px-3 py-2 min-h-[40px] rounded-[6px] border text-[12px] whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                    active
                      ? 'bg-[#172133] border-[#d98a4a] text-[#f2f4f8] font-semibold'
                      : 'bg-[#0c1017] border-[rgba(180,194,214,0.16)] text-[#b6c2d4] hover:text-[#f2f4f8]'
                  }`}
                >
                  M{m.number}: {m.title}
                </button>
              );
            })}
          </div>
        )}

        {/* Primary Visual Stage (60%+ focus on desktop) + Controls */}
        <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4 items-start">
          {/* Live Road Preview + Road Narrator */}
          <div className="flex flex-col gap-3 min-w-0">
            <div className="bg-[#0e1623] border border-[#d98a4a]/35 rounded-[8px] px-3 py-2 text-[12.5px] sm:text-[13px] text-[#e6edf7] flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-2">
              <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
                <span
                  className="font-mono-tab text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[3px] shrink-0"
                  style={{
                    background: isMissionUpgraded || mode === 'sandbox' ? 'rgba(52,211,153,0.18)' : 'rgba(245,158,11,0.18)',
                    color: isMissionUpgraded || mode === 'sandbox' ? '#6ee7b7' : '#fcd34d',
                  }}
                >
                  {mode === 'guided' ? (isMissionUpgraded ? 'Upgraded' : 'Problem') : 'Live View'}
                </span>
                <span className="leading-snug">{activeNarrator}</span>
              </div>
              <button
                type="button"
                onClick={() => setLegendOpen((v) => !v)}
                className={`dnf-btn !min-h-[36px] !px-2.5 !py-1 !text-[11.5px] shrink-0 ${legendOpen ? 'dnf-btn-amber' : ''}`}
                aria-expanded={legendOpen}
                aria-label="Symbols map key"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Symbols
              </button>
            </div>

            {legendOpen && (
              <div className="anim-modal bg-[#121822]/96 border border-[#38bdf8]/45 rounded-[8px] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tab text-[10.5px] font-bold uppercase text-[#7dd3fc]">
                    Active Car Brain Symbols
                  </span>
                  <button
                    type="button"
                    onClick={() => setLegendOpen(false)}
                    className="bg-transparent border-0 text-[#8e9cb2] hover:text-[#f2f4f8] p-1 min-h-[32px] min-w-[32px] flex items-center justify-center cursor-pointer"
                    aria-label="Close symbol legend"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-1.5 text-[11.5px] text-[#dbe6f5] leading-snug">
                  <div className="flex items-start gap-2">
                    <span className="w-3.5 h-2.5 rounded-[2px] shrink-0 mt-1" style={{ background: isMissionUpgraded ? '#34d399' : '#38bdf8' }} />
                    <span><strong className="text-[#f2f4f8]">Unit 404 (Your Build):</strong> Drives using the 4 stages selected on this screen.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-3.5 h-2.5 rounded-[2px] bg-[#38bdf8] shrink-0 mt-1" />
                    <span>
                      <strong className="text-[#f2f4f8]">
                        {stack.perception === 'fused-kalman'
                          ? 'Smoothed Kalman Eyes:'
                          : stack.perception === 'raw-noisy'
                            ? 'Jittery Raw Sensors:'
                            : 'Ideal Clean Sensors:'}
                      </strong>{' '}
                      {stack.perception === 'fused-kalman'
                        ? 'Filters rain noise so obstacle boxes stay steady.'
                        : stack.perception === 'raw-noisy'
                          ? 'Unfiltered readings wobble during rain or fog.'
                          : 'Perfect measurements with zero rain noise.'}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-3.5 h-2.5 rounded-[2px] bg-[#a78bfa] shrink-0 mt-1" />
                    <span>
                      <strong className="text-[#f2f4f8]">Planner ({stack.planner === 'astar' ? 'Grid A*' : stack.planner === 'learned' ? 'Trained AI' : 'Frenet'}):</strong>{' '}
                      Picks open lanes and smooth overtake paths around traffic.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-3.5 h-2.5 rounded-[2px] shrink-0 mt-1" style={{ background: stack.safety === 'shield-on' ? '#f59e0b' : '#f43f5e' }} />
                    <span>
                      <strong className="text-[#f2f4f8]">Emergency Brake ({stack.safety === 'shield-on' ? 'ON' : 'OFF'}):</strong>{' '}
                      {stack.safety === 'shield-on'
                        ? 'Overrides steering/gas automatically if crash margin drops too low.'
                        : 'Disabled for testing — watch how crashes happen without a safety net.'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <MiniTestTrack
              policyId="math"
              policyFn={livePolicyFn}
              corridorId={stack.corridorId}
              weather={stack.weather}
              label={`${stack.name} · ${stack.weather}`}
              accentColor={isMissionUpgraded ? '#34d399' : '#38bdf8'}
              durationMeters={stack.durationMeters}
              initialSeed={stack.seed}
              resetKey={`${stack.perception}-${stack.planner}-${stack.learnedBrain}-${stack.controller}-${stack.safety}-${stack.seed}-${driveNonce}`}
            />

            {/* Guided Before -> After Visual Verdict */}
            {mode === 'guided' && beforeRun && afterRun && (
              <div className="anim-enter workshop-card p-4 flex flex-col gap-3 border-l-[3px] border-l-[#34d399]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tab text-[10.5px] uppercase font-bold text-[#4ade80] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Before → After Verdict
                  </span>
                  {missionIdx < CAR_BRAIN_MISSIONS.length - 1 && (
                    <button
                      type="button"
                      onClick={() => selectMission(missionIdx + 1)}
                      className="dnf-btn dnf-btn-emerald !min-h-[40px] !text-[12.5px]"
                    >
                      Next Mission <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="grid sm:grid-cols-3 gap-2 font-mono-tab text-[12px]">
                  <div className="bg-[#090d13] rounded-[6px] p-2.5">
                    <span className="text-[10px] text-[#8e9cb2] uppercase block">Survived?</span>
                    <strong className={afterRun.survived ? 'text-[#4ade80]' : 'text-[#fda4af]'}>
                      {beforeRun.survived ? 'Yes' : 'Crash'} → {afterRun.survived ? 'Yes ✓' : 'Crash'}
                    </strong>
                  </div>
                  <div className="bg-[#090d13] rounded-[6px] p-2.5">
                    <span className="text-[10px] text-[#8e9cb2] uppercase block">Closest Shave</span>
                    <strong className="text-[#f2f4f8]">
                      {beforeRun.minTtc > 30 ? '∞' : `${beforeRun.minTtc}s`} → {afterRun.minTtc > 30 ? '∞' : `${afterRun.minTtc}s`}
                    </strong>
                  </div>
                  <div className="bg-[#090d13] rounded-[6px] p-2.5">
                    <span className="text-[10px] text-[#8e9cb2] uppercase block">Ride Smoothness</span>
                    <strong className="text-[#f2f4f8]">
                      {beforeRun.rmsJerk} → {afterRun.rmsJerk} m/s³
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {/* Director Tip */}
            {comparison && mode === 'sandbox' && (
              <ProfessorDirectorBar
                compact
                message={getDirectorMessage({
                  route: '/stack',
                  currentStep: getCurrentJourneyStep({
                    completedUnits,
                    missionStars,
                    hasCloneModel: Boolean(cloneModel),
                    hasNeatChampion: Boolean(neatChampion),
                    hasPpoModel: Boolean(ppoModel),
                    hasStackTested: true,
                  }),
                  stackComparisonDone: true,
                  crashed: comparison.custom.crashed,
                  shieldOff: stack.safety === 'shield-off',
                  perceptionMode: stack.perception,
                  weather: stack.weather,
                })}
                onAction={(msg) => {
                  if (msg.actionKind === 'shield-on') {
                    const next = { ...stack, safety: 'shield-on' as const };
                    setStack(next);
                    setComparison(compareStacksOnSeed(next, extras));
                  } else if (msg.actionKind === 'kalman') {
                    const next = { ...stack, perception: 'fused-kalman' as const };
                    setStack(next);
                    setComparison(compareStacksOnSeed(next, extras));
                  }
                }}
              />
            )}
          </div>

          {/* Right Panel: Active Mission Card + 4 Stage Pickers */}
          <div className="flex flex-col gap-3 min-w-0">
            {mode === 'guided' && (
              <div className="workshop-card p-3.5 flex flex-col gap-2 border-l-[3px] border-l-[#d98a4a]">
                <div className="font-mono-tab text-[10px] uppercase font-bold text-[#f5b982]">
                  Mission {activeMission.number} of 4 · {activeMission.stageLabel}
                </div>
                <div className="font-display font-bold text-[17px] text-[#f2f4f8] leading-snug">
                  {activeMission.title}
                </div>
                <p className="text-[12.5px] text-[#dbe6f5] m-0 leading-snug">
                  {activeMission.taskPrompt}
                </p>
                <p className="text-[11.5px] text-[#8e9cb2] m-0">
                  Tip: Tap{' '}
                  <InteractiveTerm
                    termId={
                      activeMission.targetStage === 1
                        ? 'kalman'
                        : activeMission.targetStage === 2
                          ? 'astar'
                          : activeMission.targetStage === 3
                            ? 'pure-pursuit'
                            : 'ttc'
                    }
                  />{' '}
                  to understand the idea in 10 seconds.
                </p>
                <button
                  type="button"
                  onClick={runMissionTestDrive}
                  className="dnf-btn dnf-signal-go w-full !min-h-[46px] mt-1"
                >
                  <Play className="w-4 h-4 fill-current" /> Test Drive &amp; Compare
                </button>
              </div>
            )}

            {/* 4 Swappable Stages (only relevant stage highlighted in Guided Mode) */}
            <div className="flex flex-col gap-2.5">
              {/* Stage 1: Eyes */}
              <div
                className={`rounded-[8px] border p-3 flex flex-col gap-2 transition-colors ${
                  highlightStage === 1
                    ? 'bg-[#121c2c] border-[#38bdf8]'
                    : 'bg-[#0c1017] border-[rgba(180,194,214,0.14)]'
                }`}
              >
                <div className="font-mono-tab text-[10px] font-bold uppercase text-[#38bdf8]">
                  Stage 1 · Eyes (Perception)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {([
                    { id: 'raw-noisy' as StackPerceptionId, label: 'Raw Sensors' },
                    { id: 'fused-kalman' as StackPerceptionId, label: 'Kalman Filter' },
                    { id: 'ground-truth' as StackPerceptionId, label: 'Clean Ideal' },
                  ]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStack({ ...stack, perception: opt.id })}
                      className={`px-2.5 py-2 min-h-[40px] rounded-[6px] border text-[11.5px] font-medium cursor-pointer transition-colors ${
                        stack.perception === opt.id
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#f2f4f8]'
                          : 'bg-[#090d13] border-[rgba(180,194,214,0.16)] text-[#b6c2d4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stage 2: Route Planner */}
              <div
                className={`rounded-[8px] border p-3 flex flex-col gap-2 transition-colors ${
                  highlightStage === 2
                    ? 'bg-[#19162b] border-[#a78bfa]'
                    : 'bg-[#0c1017] border-[rgba(180,194,214,0.14)]'
                }`}
              >
                <div className="font-mono-tab text-[10px] font-bold uppercase text-[#a78bfa]">
                  Stage 2 · Route Planner
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {([
                    { id: 'frenet' as StackPlannerId, label: 'Frenet Scorer' },
                    { id: 'astar' as StackPlannerId, label: 'Grid A*' },
                    { id: 'learned' as StackPlannerId, label: 'Trained AI' },
                  ]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStack({ ...stack, planner: opt.id })}
                      className={`px-2.5 py-2 min-h-[40px] rounded-[6px] border text-[11.5px] font-medium cursor-pointer transition-colors ${
                        stack.planner === opt.id
                          ? 'bg-[#a78bfa]/20 border-[#a78bfa] text-[#f2f4f8]'
                          : 'bg-[#090d13] border-[rgba(180,194,214,0.16)] text-[#b6c2d4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {stack.planner === 'learned' && (
                  <select
                    value={stack.learnedBrain}
                    onChange={(e) => setStack({ ...stack, learnedBrain: e.target.value as StackLearnedBrainId })}
                    className="w-full px-2.5 py-2 bg-[#121822] border border-[#a78bfa]/55 rounded-[5px] text-[12px] text-[#f2f4f8]"
                    aria-label="Choose trained AI brain"
                  >
                    <option value="neat">Darwin · NEAT {neatChampion ? '(Saved)' : '(Starter)'}</option>
                    <option value="clone">Echo · Behaviour Cloning {cloneModel ? '(Saved)' : '(Starter)'}</option>
                    <option value="ppo">Nova · PPO {ppoModel ? '(Saved)' : '(Starter)'}</option>
                  </select>
                )}
              </div>

              {/* Stage 3: Steering Control */}
              <div
                className={`rounded-[8px] border p-3 flex flex-col gap-2 transition-colors ${
                  highlightStage === 3
                    ? 'bg-[#0f1f1d] border-[#34d399]'
                    : 'bg-[#0c1017] border-[rgba(180,194,214,0.14)]'
                }`}
              >
                <div className="font-mono-tab text-[10px] font-bold uppercase text-[#34d399]">
                  Stage 3 · Steering Control
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {([
                    { id: 'pure-pursuit' as StackControllerId, label: 'Pure Pursuit' },
                    { id: 'stanley' as StackControllerId, label: 'Stanley' },
                    { id: 'pid' as StackControllerId, label: 'PID Basic' },
                  ]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStack({ ...stack, controller: opt.id })}
                      className={`px-2.5 py-2 min-h-[40px] rounded-[6px] border text-[11.5px] font-medium cursor-pointer transition-colors ${
                        stack.controller === opt.id
                          ? 'bg-[#34d399]/20 border-[#34d399] text-[#f2f4f8]'
                          : 'bg-[#090d13] border-[rgba(180,194,214,0.16)] text-[#b6c2d4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stage 4: Emergency Brake */}
              <div
                className={`rounded-[8px] border p-3 flex flex-col gap-2 transition-colors ${
                  highlightStage === 4
                    ? 'bg-[#211a10] border-[#f59e0b]'
                    : 'bg-[#0c1017] border-[rgba(180,194,214,0.14)]'
                }`}
              >
                <div className="font-mono-tab text-[10px] font-bold uppercase text-[#f59e0b]">
                  Stage 4 · Emergency Brake (Safety Shield)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'shield-on' as StackSafetyId, label: 'Safety Shield ON' },
                    { id: 'shield-off' as StackSafetyId, label: 'OFF (Test Only)' },
                  ]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStack({ ...stack, safety: opt.id })}
                      className={`px-2.5 py-2 min-h-[40px] rounded-[6px] border text-[11.5px] font-medium cursor-pointer transition-colors ${
                        stack.safety === opt.id
                          ? opt.id === 'shield-off'
                            ? 'bg-[#f43f5e]/20 border-[#f43f5e] text-[#fecdd3]'
                            : 'bg-[#f59e0b]/20 border-[#f59e0b] text-[#f2f4f8]'
                          : 'bg-[#090d13] border-[rgba(180,194,214,0.16)] text-[#b6c2d4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {validation.warnings.length > 0 && (
              <div className="bg-[#f59e0b]/10 border border-[#f59e0b]/35 rounded-[7px] p-2.5 flex flex-col gap-1 text-[11.5px] text-[#fde68a]">
                {validation.warnings.map((w) => (
                  <div key={w} className="flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#f59e0b]" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {status && <div className="font-mono-tab text-[11px] text-[#4ade80]">{status}</div>}
          </div>
        </div>

        {/* Full Free Sandbox Tools (Comparison, Save/Share/JSON, Visual Debugger) */}
        {mode === 'sandbox' && (
          <div className="flex flex-col gap-4 pt-2 border-t border-[rgba(180,194,214,0.14)]">
            <div className="workshop-card p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
                <input
                  value={stack.name}
                  onChange={(e) => setStack({ ...stack, name: e.target.value })}
                  className="flex-1 min-w-[150px] max-w-[240px] px-3 py-1.5 min-h-[38px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[13px] text-[#f2f4f8]"
                  aria-label="Build name"
                />
                <select
                  value={stack.corridorId}
                  onChange={(e) => setStack({ ...stack, corridorId: e.target.value as CorridorId })}
                  className="px-2.5 py-1.5 min-h-[38px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
                  aria-label="Corridor"
                >
                  {CORRIDOR_LIST.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <select
                  value={stack.weather}
                  onChange={(e) => setStack({ ...stack, weather: e.target.value as WeatherId })}
                  className="px-2.5 py-1.5 min-h-[38px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
                  aria-label="Weather"
                >
                  <option value="dry">Dry</option>
                  <option value="wet">Wet</option>
                  <option value="fog">Fog</option>
                  <option value="monsoon">Monsoon</option>
                </select>
                <label className="flex items-center gap-1.5 text-[12px] text-[#b6c2d4] font-mono-tab">
                  Seed:
                  <input
                    type="number"
                    min={1}
                    value={stack.seed}
                    onChange={(e) => setStack({ ...stack, seed: Number(e.target.value) || 404555 })}
                    className="w-24 px-2 py-1.5 min-h-[38px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8]"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={runSandboxCompare} className="dnf-btn dnf-btn-primary !min-h-[38px] !text-[12px]">
                  <Play className="w-3.5 h-3.5 fill-current" /> Run Same-Seed Test
                </button>
                <button type="button" onClick={handleSave} className="dnf-btn dnf-btn-warm !min-h-[38px] !text-[12px]">
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
                <button type="button" onClick={handleShare} className="dnf-btn dnf-btn-cyan !min-h-[38px] !text-[12px]">
                  <Share2 className="w-3.5 h-3.5" /> Share
                </button>
                <button type="button" onClick={handleExport} className="dnf-btn !min-h-[38px] !text-[12px]">
                  <Download className="w-3.5 h-3.5" /> JSON
                </button>
                <button type="button" onClick={() => fileRef.current?.click()} className="dnf-btn !min-h-[38px] !text-[12px]">
                  <Upload className="w-3.5 h-3.5" /> Import
                </button>
                <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
                <Link to="/play" className="dnf-btn !min-h-[38px] !text-[12px]">
                  Proving Ground <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {comparison && (
              <div className="grid lg:grid-cols-[1.2fr_1fr] gap-4">
                <div className="reticle p-4 flex flex-col gap-3">
                  <span className="font-mono-tab text-[10.5px] uppercase font-bold text-[#4ade80]">
                    Same-Seed Side-by-Side Comparison · Seed #{comparison.seed} ({comparison.weather})
                  </span>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {[
                      { title: 'Baseline Build', res: comparison.baseline, col: '#38bdf8' },
                      { title: stack.name, res: comparison.custom, col: '#d98a4a' },
                    ].map((side) => (
                      <div key={side.title} className="bg-[#090d13] border rounded-[7px] p-3 flex flex-col gap-2" style={{ borderColor: `${side.col}44` }}>
                        <div className="font-semibold text-[13.5px] truncate" style={{ color: side.col }}>{side.title}</div>
                        <div className="grid grid-cols-2 gap-2 font-mono-tab text-[11.5px]">
                          <div>
                            <span className="text-[#8e9cb2] text-[10px] block">Result</span>
                            <strong className={side.res.survived ? 'text-[#4ade80]' : 'text-[#fda4af]'}>
                              {side.res.survived ? 'SURVIVED' : `CRASH (${side.res.failureCause})`}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#8e9cb2] text-[10px] block">Crash Margin</span>
                            <strong>{side.res.minTtc > 30 ? '∞' : `${side.res.minTtc} s`}</strong>
                          </div>
                          <div>
                            <span className="text-[#8e9cb2] text-[10px] block">Avg Speed</span>
                            <strong>{side.res.avgSpeedKmh} km/h</strong>
                          </div>
                          <div>
                            <span className="text-[#8e9cb2] text-[10px] block">Smoothness</span>
                            <strong>{side.res.rmsJerk} m/s³</strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 bg-[#090d13] rounded-[6px] px-3 py-2 text-[12px]">
                    <span className="text-[#8e9cb2] font-mono-tab text-[10px] uppercase">Change vs Baseline:</span>
                    <span className="flex items-center gap-1">Margin <DeltaPill value={comparison.deltas.minTtcDelta} unit="s" /></span>
                    <span className="flex items-center gap-1">Speed <DeltaPill value={comparison.deltas.avgSpeedDelta} unit=" km/h" /></span>
                    <span className="flex items-center gap-1">Smoothness <DeltaPill value={comparison.deltas.rmsJerkDelta} unit="" lowerIsBetter /></span>
                  </div>

                  {savedStacks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[rgba(180,194,214,0.12)]">
                      <span className="font-mono-tab text-[10px] uppercase text-[#8e9cb2]">Saved Builds:</span>
                      {savedStacks.map((s) => (
                        <span key={s.id} className="inline-flex items-center gap-1 bg-[#121822] border border-[rgba(180,194,214,0.2)] rounded-[5px] px-2 py-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() => {
                              setStack(s);
                              setComparison(compareStacksOnSeed(s, extras));
                              setDriveNonce((n) => n + 1);
                            }}
                            className="bg-transparent border-0 text-[#7dd3fc] cursor-pointer"
                          >
                            {s.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSaved(s.id)}
                            className="bg-transparent border-0 text-[#fda4af] cursor-pointer p-0.5"
                            aria-label={`Delete ${s.name}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="reticle p-3.5 flex flex-col gap-2">
                  <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#7dd3fc]">
                    Visual Autonomy Debugger
                  </div>
                  <DecisionRecorderPanel
                    record={comparison.custom.records[comparison.custom.records.length - 1] ?? null}
                    records={comparison.custom.records}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
