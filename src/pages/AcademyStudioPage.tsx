import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  ArrowLeft,
  ArrowRight,
  Download,
  Copy,
  ShieldCheck,
  Lightbulb,
  AlertCircle,
  Sparkles,
  ChevronDown,
  RotateCcw,
  Maximize2,
  Minimize2,
  HelpCircle,
  X,
} from 'lucide-react';
import { ALL_MODULES, getModuleBySlug } from '../academy/curriculum.ts';
import { getBenchLegend } from '../academy/benchLegends.ts';
import { shuffleQuizOptions } from '../academy/quizShuffle.ts';
import { BenchCanvas, type BenchTelemetry } from '../academy/BenchCanvas.tsx';
import { ConceptDiagram } from '../academy/ConceptDiagrams.tsx';
import type { BenchFidelity } from '../academy/types.ts';
import { AppErrorBoundary } from '../components/AppErrorBoundary.tsx';
import { ChapterShareCard } from '../components/ChapterShareCard.tsx';
import { FormulaBreakdown } from '../components/FormulaBreakdown.tsx';
import { InteractiveTerm } from '../components/InteractiveTerm.tsx';
import { MathTex } from '../components/MathTex.tsx';
import { ProfessorDirectorBar } from '../components/ProfessorDirectorBar.tsx';
import {
  DEFAULT_ACADEMY_INSPECTOR_WIDTH,
  ResizableInspectorHandle,
  useResizableInspectorWidth,
} from '../components/ResizableInspectorHandle.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { getDirectorMessage } from '../core/directorRules.ts';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { evaluateMobil } from '../core/trafficIdmMobil.ts';
import { trackAnalyticsEvent } from '../utils/analytics.ts';
import { trackLocalEvent } from '../utils/localAnalytics.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { getChapter1Flow } from '../academy/chapter1Flows.ts';
import { GuidedLessonCard } from '../components/GuidedLessonCard.tsx';
import { RuleDriverCard } from '../components/RuleDriverCard.tsx';
import { computeChaiJerk, computeClosingSpeed } from '../core/physics.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { decodePassport, encodePassport } from '../storage/localVault.ts';
import { buildContextualCoachTip, buildRevisionQueue, computeSkillMastery } from '../storage/masteryTracker.ts';
import { downloadLicencePng } from '../utils/licenceCard.ts';
import { downloadSafetyCaseReport } from '../utils/safetyCaseReport.ts';

const BEATS = [
  { full: '1. Story', short: 'Story' },
  { full: '2. Examples', short: 'Ex.' },
  { full: '3. Bench', short: 'Bench' },
  { full: '4. Formula', short: 'Math' },
  { full: '5. Check', short: 'Check' },
];

const LESSON_BEATS_LS_KEY = 'dnf_lesson_beats_v1';

function readSavedBeat(unitId: string): number | null {
  try {
    const raw = localStorage.getItem(LESSON_BEATS_LS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, unknown>;
    const v = map[unitId];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 4) {
      return v;
    }
    return null;
  } catch {
    return null;
  }
}

function saveBeat(unitId: string, beat: number): void {
  try {
    const raw = localStorage.getItem(LESSON_BEATS_LS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[unitId] = beat;
    localStorage.setItem(LESSON_BEATS_LS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

const BENCH_FIDELITY_BADGE: Record<BenchFidelity, { label: string; color: string; tip: string }> = {
  'real-algorithm': { label: 'Real Algorithm', color: '#34d399', tip: 'Runs the real physics or graph/filter math live every frame.' },
  'simplified-model': { label: 'Simplified Model', color: '#f59e0b', tip: 'Simplified interactive teaching model capturing the core trade-off.' },
  illustration: { label: 'Illustration', color: '#a78bfa', tip: 'Conceptual visual illustration for building intuition.' },
};

const MODULE_LINKED_PLAY: Record<number, { label: string; to: string; subsystem: string }> = {
  1: { label: 'Test in Proving Ground (Missions 1–4)', to: '/play?preset=hyderabad-orr', subsystem: 'Chassis & Smooth Control Online' },
  2: { label: 'Test in Proving Ground (Fog & Occlusion)', to: '/play?preset=bengaluru-orr', subsystem: 'Optical Perception & Kalman Online' },
  3: { label: 'Test in Proving Ground (4-Brain Arena)', to: '/play?preset=nh-909&mode=battle', subsystem: 'Fast Planning & Safety Shield Online' },
  4: { label: 'Open Clone & Evolution Labs', to: '/clone', subsystem: 'Neural Minds Online' },
  5: { label: 'Run 100-Road Zero-Shot Exam', to: '/exam', subsystem: 'Safety Verification Online' },
};

function getLiveFormulaLatex(
  unitId: string,
  params: Record<string, number>
): { latex: string; note: string } | null {
  if (unitId === '1.1') {
    const egoV = params.egoSpeed ?? 80;
    const tgtV = params.targetSpeed ?? 60;
    const deg = params.headingDeg ?? 0;
    const rel = computeClosingSpeed(egoV, tgtV, deg);
    return {
      latex: `v_{\\text{rel}} = ${egoV} - (${tgtV})\\cos(${deg}^\\circ) = ${rel.toFixed(1)}\\text{ km/h}`,
      note:
        Math.abs(rel) < 5
          ? 'Speeds matched — gap stays virtually unchanged.'
          : rel > 0
            ? `Gap shrinks at ${(rel / 3.6).toFixed(1)} m/s.`
            : `Other vehicle pulls away at ${(Math.abs(rel) / 3.6).toFixed(1)} m/s.`,
    };
  }
  if (unitId === '1.2') {
    const ramp = params.pedalRamp ?? 5;
    const force = params.brakeForce ?? 85;
    const { peakDecel, rampTimeSec, peakJerk, spilled } = computeChaiJerk(force, ramp);
    return {
      latex: `|j| \\approx \\frac{${peakDecel.toFixed(1)}\\text{ m/s}^2}{${rampTimeSec.toFixed(2)}\\text{ s}} = ${peakJerk.toFixed(1)}\\text{ m/s}^3`,
      note: spilled ? 'Too sharp — chai spills! (> 3.5 m/s³)' : 'Silky smooth stop (≤ 3.5 m/s³).',
    };
  }
  if (unitId === '1.3') {
    const vKmh = params.speedKmh ?? 80;
    const v = vKmh / 3.6;
    const latS = (params.latencyMs ?? 125) / 1000;
    const react = v * latS;
    const brake = (v * v) / (2 * 0.85 * 9.81);
    return {
      latex: `d_{\\text{stop}} = ${react.toFixed(1)} + ${brake.toFixed(1)} = ${(react + brake).toFixed(1)}\\text{ m}`,
      note: `At ${vKmh} km/h dry asphalt (μ = 0.85).`,
    };
  }
  if (unitId === '1.4') {
    const L = params.wheelbase ?? 2.7;
    const deg = Math.max(1, Math.abs(params.steerDeg ?? 18));
    const R = L / Math.tan((deg * Math.PI) / 180);
    return {
      latex: `R = \\frac{${L.toFixed(1)}}{\\tan(${deg}^\\circ)} = ${R.toFixed(1)}\\text{ m}`,
      note: 'Larger wheelbase L widens the turning circle proportionally.',
    };
  }
  if (unitId === '1.5') {
    const mu = params.mu ?? 0.55;
    const limit = mu * 9.81;
    return {
      latex: `\\mu g = ${mu.toFixed(2)} \\times 9.81 = ${limit.toFixed(2)}\\text{ m/s}^2`,
      note: 'Maximum combined sideways + braking grip available right now.',
    };
  }
  if (unitId === '3.3') {
    const p = params.politeness ?? 0.3;
    const gain = params.selfGain ?? 1.5;
    const otherLoss = -2.4;
    const mobil = evaluateMobil(0, gain, 0, otherLoss, 0, 0, p, 0.25, -4.0, 0);
    return {
      latex: `${gain.toFixed(1)} + ${p.toFixed(1)}\\,(${otherLoss.toFixed(1)}) = ${mobil.incentive.toFixed(2)}\\text{ m/s}^2`,
      note: mobil.shouldChange ? 'Cut-in passes threshold (> 0.25).' : 'Courteously blocked — waits for wider gap.',
    };
  }
  return null;
}

export function AcademyStudioPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const mod = useMemo(() => getModuleBySlug(slug ?? 'module-1'), [slug]);

  const completedUnits = useAppStore((s) => s.completedUnits);
  const markUnitDone = useAppStore((s) => s.markUnitDone);
  const missionStars = useAppStore((s) => s.missionStars);
  const learnerName = useAppStore((s) => s.learnerName);
  const setLearnerName = useAppStore((s) => s.setLearnerName);
  const importProgress = useAppStore((s) => s.importProgress);
  const storeState = useAppStore();

  const initialUnitIdx = useMemo(() => {
    const req = searchParams.get('unit');
    if (req) {
      const idx = mod.units.findIndex((u) => u.id === req);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [mod.slug]);

  const [unitIdx, setUnitIdx] = useState(initialUnitIdx);
  const [beat, setBeat] = useState(0); // Open on Story & Intuition so beginners never hit a cold wall
  const [params, setParams] = useState<Record<string, number>>({});
  const [telemetry, setTelemetry] = useState<BenchTelemetry>({ items: [], goalsHit: [] });
  const [discoveredIds, setDiscoveredIds] = useState<Set<string>>(new Set());
  const [selectedAns, setSelectedAns] = useState<number | null>(null);
  const [deepAnswers, setDeepAnswers] = useState<Record<number, number | null>>({});
  const [hintsOpen, setHintsOpen] = useState<Record<number, boolean>>({});
  const [revealedSteps, setRevealedSteps] = useState<Record<number, number>>({ 0: 1, 1: 1 });
  const [mistakesOpen, setMistakesOpen] = useState(false);
  const [passportMsg, setPassportMsg] = useState('');
  const [passportInput, setPassportInput] = useState('');
  const [showPassport, setShowPassport] = useState(searchParams.get('tab') === 'passport');
  const [benchExpanded, setBenchExpanded] = useState(false);
  const [benchLegendOpen, setBenchLegendOpen] = useState(false);
  const [predictionPin, setPredictionPin] = useState<string | null>(null);
  const unitTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const beatTopRef = useRef<HTMLDivElement | null>(null);
  const beatScrollRef = useRef<HTMLDivElement | null>(null);
  const userChangedBeatRef = useRef(false);
  const studioWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const academyResize = useResizableInspectorWidth({
    containerRef: studioWorkspaceRef,
    defaultWidth: DEFAULT_ACADEMY_INSPECTOR_WIDTH,
    minWidth: 340,
    maxWidth: 680,
    maxViewportRatio: 0.5,
    storageKey: 'dnf_academy_inspector_w_v1',
  });

  const DUAL_PANEL_UNITS = new Set(['1.1', '1.5', '2.2', '2.4', '3.5', '3.6', '4.1', '4.5', '5.1', '5.2']);

  const unit = mod.units[Math.min(mod.units.length - 1, Math.max(0, unitIdx))];
  const ch1Flow = getChapter1Flow(unit.id);
  const isGuidedCh1 = Boolean(ch1Flow);
  const deep = unit.deepLesson;
  useDocumentTitle(`Unit ${unit.id}: ${unit.shortTitle} — DriverNotFound`);

  // Auto-center active unit pill inside horizontal strip
  useEffect(() => {
    const el = unitTabRefs.current[unit.id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [unit.id]);

  // Reset bench controls and resume last saved beat whenever unit changes (§12.4 / A9)
  useEffect(() => {
    const defaults: Record<string, number> = {};
    unit.controls.forEach((c) => (defaults[c.id] = c.defaultValue));
    setParams(defaults);
    setDiscoveredIds(new Set());
    setSelectedAns(null);
    setDeepAnswers({});
    setHintsOpen({});
    setRevealedSteps({ 0: 1, 1: 1 });
    setMistakesOpen(false);
    setPredictionPin(null);
    userChangedBeatRef.current = false;
    const saved = readSavedBeat(unit.id);
    setBeat(saved !== null ? saved : unit.deepLesson ? 0 : 2);
  }, [unit.id]);

  // Persist beat & scroll new step content into view when learner switches beats (§8.4 / A5)
  useEffect(() => {
    saveBeat(unit.id, beat);
    if (!userChangedBeatRef.current) return;
    userChangedBeatRef.current = false;
    if (beatScrollRef.current) {
      beatScrollRef.current.scrollTop = 0;
    }
    const anchor = beatTopRef.current;
    if (anchor) {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
      const top = anchor.getBoundingClientRect().top + window.scrollY - 60;
      if (window.innerWidth < 1024) {
        window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
      }
    }
  }, [beat, unit.id]);

  const selectBeat = (nextBeat: number) => {
    userChangedBeatRef.current = true;
    setBeat(nextBeat);
  };

  // Honor ?unit= changes inside same module
  useEffect(() => {
    const req = searchParams.get('unit');
    if (req) {
      const idx = mod.units.findIndex((u) => u.id === req);
      if (idx >= 0) setUnitIdx(idx);
    } else {
      setUnitIdx(0);
    }
    setShowPassport(searchParams.get('tab') === 'passport');
  }, [mod.slug, searchParams]);

  const handleParamChange = (id: string, value: number) => {
    audioEngine.unlock();
    audioEngine.playSliderDetent();
    setParams((prev) => ({ ...prev, [id]: value }));
  };

  const handleTelemetry = (t: BenchTelemetry) => {
    setTelemetry(t);
    if (t.goalsHit.length > 0) {
      setDiscoveredIds((prev) => {
        let added = false;
        const next = new Set(prev);
        for (const g of t.goalsHit) {
          if (!next.has(g)) {
            next.add(g);
            added = true;
          }
        }
        if (added) audioEngine.playGoalTick();
        return added ? next : prev;
      });
    }
  };

  const totalStars = Object.values(missionStars).reduce((a, b) => a + b, 0);
  const modDoneCount = mod.units.filter((u) => completedUnits.includes(u.id)).length;
  const passportCode = encodePassport({
    completedUnits: storeState.completedUnits,
    missionStars: storeState.missionStars,
    learnerName: storeState.learnerName,
    cloneModel: null,
    neatChampion: null,
    ppoModel: null,
    recordedSessions: [],
    customScenarios: [],
    notebookEntries: [],
    dailyBestScore: storeState.dailyBestScore,
    dailyBestDate: storeState.dailyBestDate,
    lens: storeState.lens,
    muted: storeState.muted,
    updatedAt: new Date().toISOString(),
  });

  const handleCopyPassport = async () => {
    try {
      await navigator.clipboard.writeText(passportCode);
      setPassportMsg('Copied Progress Passport to clipboard!');
    } catch {
      setPassportMsg('Select & copy the token string manually.');
    }
  };

  const handleImportPassport = () => {
    const decoded = decodePassport(passportInput);
    if (!decoded) {
      setPassportMsg('Invalid passport string (must start with DNF1:).');
      return;
    }
    importProgress(decoded);
    setPassportMsg(`Merged ${decoded.completedUnits?.length ?? 0} units cleanly!`);
    setPassportInput('');
  };

  const handleLegacyCheckAnswer = (idx: number) => {
    setSelectedAns(idx);
    if (idx === unit.clearanceCorrectIdx) {
      markUnitDone(unit.id);
    }
  };

  const handleDeepAnswer = (checkIdx: number, shuffledOptIdx: number) => {
    if (!deep) return;
    setDeepAnswers((prev) => {
      const next = { ...prev, [checkIdx]: shuffledOptIdx };
      const allCorrect = deep.checks.every((ch, ci) => {
        const picked = next[ci];
        if (picked === null || picked === undefined) return false;
        const opts = shuffleQuizOptions(ch.options, `${unit.id}-${ci}`);
        return Boolean(opts[picked]?.isCorrect);
      });
      if (allCorrect) {
        markUnitDone(unit.id);
      }
      return next;
    });
  };

  const goNextUnit = () => {
    if (unitIdx < mod.units.length - 1) {
      const next = mod.units[unitIdx + 1];
      setUnitIdx(unitIdx + 1);
      setSearchParams({ unit: next.id });
    }
  };

  const nextModule = ALL_MODULES.find((m) => m.num === mod.num + 1);
  const fidelity = BENCH_FIDELITY_BADGE[unit.benchFidelity ?? 'simplified-model'];
  const liveFormula = getLiveFormulaLatex(unit.id, params);
  const modMastered = modDoneCount === mod.units.length;
  const modAction = MODULE_LINKED_PLAY[mod.num];

  useEffect(() => {
    if (unit.id === '1.1') {
      trackAnalyticsEvent('lesson1_start');
    }
  }, [unit.id]);

  useEffect(() => {
    if (mod.num === 1 && modMastered) {
      try {
        if (localStorage.getItem('dnf_ch1_evt_fired') !== '1') {
          localStorage.setItem('dnf_ch1_evt_fired', '1');
          trackLocalEvent('chapter1_done');
          trackAnalyticsEvent('chapter1_done');
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [mod.num, modMastered]);

  return (
    <div className="dnf-studio-shell bg-[#07090d] text-[#f2f4f8]">
      <TopBar subtitle={`Module ${mod.num} · ${mod.title}`} />

      {/* 7-Unit Strip with gradient edge scroll affordance */}
      <div className="relative w-full min-w-0 max-w-full bg-[#0c1017] border-b border-[rgba(180,194,214,0.14)]">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-[#0c1017] to-transparent z-10 sm:hidden" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-[#0c1017] to-transparent z-10 sm:hidden" aria-hidden="true" />
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-1 shrink-0">
          {mod.units.map((u, idx) => {
            const done = completedUnits.includes(u.id);
            const active = idx === unitIdx;
            return (
              <button
                key={u.id}
                ref={(el) => {
                  unitTabRefs.current[u.id] = el;
                }}
                type="button"
                onClick={() => {
                  setUnitIdx(idx);
                  setSearchParams({ unit: u.id });
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-[5px] border text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#171f2c] text-[#f2f4f8]'
                    : 'bg-transparent text-[#b6c2d4] border-transparent hover:bg-white/[0.04]'
                }`}
                style={active ? { borderColor: mod.accent } : undefined}
              >
                <span className="font-mono-tab text-[11px] font-bold" style={{ color: mod.accent }}>
                  {u.id}
                </span>
                <span className="hidden sm:inline">{u.shortTitle}</span>
                {u.deepLesson && (
                  <span
                    className="hidden md:inline-block w-1.5 h-1.5 rounded-full bg-[#d98a4a]"
                    title="Full deep interactive lesson"
                  />
                )}
                {done && <Check className="w-3.5 h-3.5 text-[#4ade80] anim-check" />}
              </button>
            );
          })}
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <span className="font-mono-tab text-[12px] text-[#4ade80] px-2.5 py-1 bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[4px]">
            {modDoneCount} of {mod.units.length} in Ch. {mod.num}
          </span>
          <button
            type="button"
            onClick={() => setShowPassport((v) => !v)}
            className="font-mono-tab text-[11px] px-2.5 py-1 bg-[#090d13] border border-[rgba(180,194,214,0.24)] rounded-[4px] text-[#f2f4f8] cursor-pointer hover:border-[#d98a4a]/60 transition-colors"
          >
            Passport
          </button>
        </div>
      </div>
      </div>

      {/* Main Split Workspace */}
      <div ref={studioWorkspaceRef} className="dnf-studio-workspace">
        <ResizableInspectorHandle
          containerRef={studioWorkspaceRef}
          widthPx={academyResize.widthPx}
          minWidth={academyResize.minWidth}
          maxWidth={academyResize.maxWidth}
          maxViewportRatio={academyResize.maxViewportRatio}
          onPreview={academyResize.applyDomVar}
          onCommit={academyResize.commitWidth}
          onReset={academyResize.resetWidth}
          ariaLabel="Resize Academy lesson panel"
        />
        {/* Left Live Interactive Bench */}
        <section className={`flex flex-col min-h-0 min-w-0 max-w-full bg-[#090d13] border-b lg:border-b-0 lg:border-r border-[rgba(180,194,214,0.12)] ${isGuidedCh1 ? 'p-2.5 sm:p-4 gap-2 sm:gap-3' : 'p-3 sm:p-4 gap-3'} overflow-visible lg:overflow-y-auto`}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="font-mono-tab text-[10.5px] font-bold px-2 py-0.5 rounded-[4px] border shrink-0"
                style={{ color: mod.accent, borderColor: `${mod.accent}66`, background: `${mod.accent}16` }}
              >
                UNIT {unit.id}
              </span>
              <span className="font-display font-semibold text-[15px] sm:text-[16px] leading-snug break-words">{unit.title}</span>
            </div>

            <div className={isGuidedCh1 ? 'hidden sm:flex items-center gap-1.5 flex-wrap' : 'flex items-center gap-1.5 flex-wrap'}>
              <button
                type="button"
                onClick={() => setBenchLegendOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[36px] rounded-[5px] font-mono-tab text-[11px] font-semibold cursor-pointer transition-colors ${
                  benchLegendOpen
                    ? 'dnf-signal-help ring-1 ring-[#f5b982]/60'
                    : 'dnf-signal-help'
                }`}
                aria-expanded={benchLegendOpen}
                aria-label="Symbols map key"
                title="Show what every arrow, dot, and line on this bench means"
              >
                <span className="dnf-signal-dot" aria-hidden="true" />
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Symbols</span>
              </button>
              <span
                className="font-mono-tab text-[10px] font-semibold px-2 py-0.5 rounded-[4px] border"
                style={{
                  color: fidelity.color,
                  borderColor: `${fidelity.color}55`,
                  background: `${fidelity.color}12`,
                }}
                title={fidelity.tip}
              >
                {fidelity.label}
              </span>
              <span className="font-mono-tab text-[10.5px] text-[#fcd34d] px-2 py-0.5 border border-[#f59e0b]/40 bg-[#f59e0b]/10 rounded-[4px] whitespace-nowrap">
                {unit.city}
              </span>
              <span className="sm:hidden font-mono-tab text-[11px] text-[#4ade80] px-2 py-0.5 bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[4px] whitespace-nowrap">
                {modDoneCount} of {mod.units.length} in Ch. {mod.num}
              </span>
            </div>
          </div>

          {/* 1-Line Instant Goal Prompt (highlights green the instant the learner hits it) */}
          {unit.goals[0] && (() => {
            const firstGoal = unit.goals[0];
            const firstHit = discoveredIds.has(firstGoal.id);
            return (
              <div
                className={`${isGuidedCh1 ? 'hidden sm:flex' : 'flex'} px-3 py-2 rounded-[6px] border text-[12px] sm:text-[12.5px] items-start sm:items-center gap-2 transition-colors ${
                  firstHit
                    ? 'bg-[#34d399]/14 border-[#34d399]/55 text-[#a7f3d0] anim-goal-hit'
                    : 'bg-[#121822] border-[#d98a4a]/35 text-[#e6edf7]'
                }`}
              >
                <span
                  className={`font-mono-tab text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[3px] shrink-0 ${
                    firstHit ? 'bg-[#34d399] text-[#07090d]' : 'bg-[#d98a4a]/20 text-[#f5b982]'
                  }`}
                >
                  {firstHit ? '✓ Done!' : 'Goal'}
                </span>
                <span className="leading-snug">{firstGoal.text}</span>
              </div>
            );
          })()}

          {/* Unit-Specific Bench Symbol Key (real elements drawn on this exact bench) */}
          {benchLegendOpen && (
            <div className="anim-modal bg-[#121822] border border-[#38bdf8]/40 rounded-[7px] p-3 flex flex-col gap-2 text-[11.5px] text-[#dbe6f5]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tab text-[10px] font-bold uppercase text-[#7dd3fc]">
                  What&apos;s On Bench {unit.id}?
                </span>
                <button
                  type="button"
                  onClick={() => setBenchLegendOpen(false)}
                  className="bg-transparent border-0 text-[#8e9cb2] hover:text-[#f2f4f8] cursor-pointer p-1"
                  aria-label="Close bench symbols"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-1.5 leading-snug">
                {getBenchLegend(unit.id).map((item) => (
                  <div key={item.label} className="flex items-start gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] shrink-0 mt-1"
                      style={{ background: item.color }}
                    />
                    <span>
                      <strong className="text-[#f2f4f8]">{item.label}:</strong> {item.meaning}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            className={
              benchExpanded
                ? 'fixed inset-0 z-[120] bg-[#07090d] p-3 pt-safe pb-safe flex flex-col gap-2'
                : `relative ${isGuidedCh1 ? 'h-[195px] sm:h-[260px]' : DUAL_PANEL_UNITS.has(unit.id) ? 'h-[400px] sm:h-[360px]' : 'h-[290px] sm:h-[330px]'} lg:flex-1 lg:min-h-[300px] bg-[#07090d] border border-[rgba(180,194,214,0.22)] rounded-[8px] overflow-hidden`
            }
          >
            <button
              type="button"
              onClick={() => setBenchExpanded((v) => !v)}
              className="absolute top-2 right-2 z-20 inline-flex items-center gap-1 px-2 py-1 min-h-[36px] min-w-[36px] justify-center rounded-[5px] bg-[#090d13]/88 border border-[rgba(180,194,214,0.3)] text-[#f2f4f8] font-mono-tab text-[10.5px] cursor-pointer hover:border-[#d98a4a]"
              aria-label={benchExpanded ? 'Exit fullscreen bench' : 'Expand bench fullscreen'}
              title={benchExpanded ? 'Exit fullscreen' : 'Expand fullscreen'}
            >
              {benchExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{benchExpanded ? 'Close' : 'Expand'}</span>
            </button>
            <div className={benchExpanded ? 'flex-1 min-h-0 border border-[rgba(180,194,214,0.22)] rounded-[8px] overflow-hidden' : 'w-full h-full'}>
              <AppErrorBoundary scopeLabel={`Bench ${unit.id}`}>
                <BenchCanvas
                  unit={unit}
                  params={params}
                  onParamChange={handleParamChange}
                  onTelemetry={handleTelemetry}
                />
              </AppErrorBoundary>
            </div>
          </div>

          {/* 2x2 Mobile / 4-col Desktop Telemetry Strip (hidden on narrow phone for Chapter 1 guided lessons so bench + instruction fit together) */}
          <div className={isGuidedCh1 ? 'hidden sm:grid sm:grid-cols-4 gap-2' : 'grid grid-cols-2 sm:grid-cols-4 gap-2'}>
            {(telemetry.items.length > 0
              ? telemetry.items
              : [
                  { k: 'Status', v: 'LIVE' },
                  { k: 'Frame Rate', v: '60 Hz' },
                  { k: 'Seed Mode', v: 'Deterministic' },
                  { k: 'Bench', v: unit.id },
                ]
            ).map((it) => (
              <div
                key={it.k}
                className="bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[6px] px-3 py-2"
              >
                <div className="font-mono-tab text-[10px] uppercase tracking-[0.05em] text-[#8e9cb2]">
                  {it.k}
                </div>
                <div
                  className="font-mono-tab text-[14.5px] font-bold mt-0.5 truncate"
                  style={{ color: it.c ?? '#f2f4f8' }}
                >
                  {it.v}
                </div>
              </div>
            ))}
          </div>

          {/* Machined Interactive Bench Dials (Chapter 1 guided lessons expose sliders cleanly inside Step 3 Try on mobile) */}
          <div className={isGuidedCh1 ? 'hidden sm:flex workshop-card p-3.5 flex-wrap gap-4' : 'workshop-card p-3.5 flex flex-wrap gap-4'}>
            {unit.controls.map((c) => {
              const val = params[c.id] ?? c.defaultValue;
              const help = deep?.experimentGuide.whatControlsDo.find((x) => x.controlId === c.id);
              return (
                <label key={c.id} className="flex-1 min-w-[155px] block">
                  <div className="flex items-center justify-between text-[12px] text-[#b6c2d4] mb-0.5">
                    <span className="font-medium">{c.label}</span>
                    <strong className="font-mono-tab text-[#f2f4f8]">
                      {val}
                      {c.unit ? ` ${c.unit}` : ''}
                    </strong>
                  </div>
                  <input
                    type="range"
                    className="dnf-dial"
                    min={c.min}
                    max={c.max}
                    step={c.step}
                    value={val}
                    onChange={(e) => handleParamChange(c.id, Number(e.target.value))}
                  />
                  {help && (
                    <span className="block text-[11.5px] text-[#8e9cb2] leading-snug mt-0.5">
                      {help.effect}
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          {/* Unit 5.7 PNG Licence Certificate Card */}
          {unit.id === '5.7' && (
            <div className="reticle p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-[200px] flex-1">
                <div className="font-mono-tab text-[10.5px] text-[#34d399] uppercase flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  On-Device Licence Certificate
                </div>
                <input
                  type="text"
                  value={learnerName}
                  onChange={(e) => setLearnerName(e.target.value)}
                  placeholder="Enter your name"
                  className="mt-2 w-full max-w-xs px-3 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.24)] rounded-[5px] text-[#f2f4f8] text-[14px]"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playCertificationChord();
                    downloadLicencePng({
                      learnerName,
                      unitsDone: completedUnits.length,
                      totalUnits: 35,
                      missionStars: totalStars,
                    });
                  }}
                  className="dnf-btn dnf-btn-amber"
                >
                  <Download className="w-4 h-4" /> Download Licence PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadSafetyCaseReport({
                      learnerName,
                      completedUnitsCount: completedUnits.length,
                      missionStarsTotal: totalStars,
                      hasCloneModel: Boolean(storeState.cloneModel),
                      hasNeatChampion: Boolean(storeState.neatChampion),
                      hasPpoModel: Boolean(storeState.ppoModel),
                      recordedSessionsCount: storeState.recordedSessions.length,
                      summaries: [],
                      notebookEntries: storeState.notebookEntries,
                    });
                  }}
                  className="dnf-btn dnf-btn-cyan"
                >
                  <Download className="w-4 h-4" /> Download Safety Case Report (.html)
                </button>
              </div>
              <p className="w-full text-[11.5px] text-[#8e9cb2] m-0">
                {buildContextualCoachTip(
                  null,
                  buildRevisionQueue(
                    computeSkillMastery({
                      completedUnits,
                      missionStars,
                      hasCloneModel: Boolean(storeState.cloneModel),
                      hasNeatChampion: Boolean(storeState.neatChampion),
                      hasPpoModel: Boolean(storeState.ppoModel),
                      recordedSessionsCount: storeState.recordedSessions.length,
                      notebookCount: storeState.notebookEntries.length,
                    }),
                    1
                  )[0] ?? null
                )}
              </p>
            </div>
          )}
        </section>

        {/* Right Progressive Disclosure Studio (approved light chalk reading panel paired with dark road) */}
        <aside className="flex flex-col min-h-0 min-w-0 max-w-full pb-20 lg:pb-0 dnf-chalk-panel">
          {/* Animated Beat Navigation Bar (replaced by crisp 6-step GuidedLessonCard across Chapter 1 units 1.1–1.7) */}
          {!isGuidedCh1 && (
          <div ref={beatTopRef} className="p-2 border-b scroll-mt-14 dnf-chalk-bar">
            <div className="relative grid grid-cols-5 gap-1">
              {BEATS.map((b, idx) => (
                  <button
                    key={b.full}
                    type="button"
                    onClick={() => selectBeat(idx)}
                    aria-label={b.full}
                    className={`py-2 px-1 min-h-[40px] sm:min-h-[36px] rounded-[5px] border font-ui text-[12px] cursor-pointer text-center truncate transition-all ${
                      beat === idx
                        ? 'font-semibold text-[#ffffff] bg-[#0c6b45] border-[#084d32]'
                        : 'text-[#31404e] border-transparent hover:bg-black/[0.05]'
                    }`}
                  >
                  <span className="hidden sm:inline">{b.full}</span>
                  <span className="sm:hidden">{idx + 1}. {b.short}</span>
                </button>
              ))}
            </div>
            {/* Beat progress track */}
            <div className="h-[2px] bg-white/[0.06] rounded-full mt-2 overflow-hidden">
              <div
                className="h-full progress-fill rounded-full"
                style={{ width: `${((beat + 1) / BEATS.length) * 100}%`, background: mod.accent }}
              />
            </div>
          </div>
          )}

          <div ref={beatScrollRef} className={`flex-1 overflow-y-auto ${isGuidedCh1 ? 'p-2.5 sm:p-5' : 'p-3.5 sm:p-5'} flex flex-col gap-3.5`}>
            {isGuidedCh1 && ch1Flow && !showPassport ? (
              <GuidedLessonCard
                key={unit.id}
                unitId={unit.id}
                flow={ch1Flow}
                params={params}
                onParamChange={handleParamChange}
                unitDone={completedUnits.includes(unit.id)}
                onCompleteUnit={() => {
                  if (unit.id === '1.1' && !completedUnits.includes('1.1')) {
                    trackAnalyticsEvent('lesson1_done');
                  }
                  markUnitDone(unit.id);
                }}
                onNextUnit={() => {
                  const nextUnit = mod.units[unitIdx + 1];
                  if (nextUnit) {
                    setUnitIdx(unitIdx + 1);
                    setSearchParams({ unit: nextUnit.id });
                  }
                }}
              />
            ) : (
            <>
            {/* State-Aware Professor Easimov Director upon completing the current unit */}
            {completedUnits.includes(unit.id) && (
              <ProfessorDirectorBar
                compact
                message={getDirectorMessage({
                  route: `/academy/${mod.slug}?unit=${unit.id}`,
                  currentStep: getCurrentJourneyStep({
                    completedUnits,
                    missionStars,
                    hasCloneModel: Boolean(storeState.cloneModel),
                    hasNeatChampion: Boolean(storeState.neatChampion),
                    hasPpoModel: Boolean(storeState.ppoModel),
                  }),
                  justCompletedUnitName: `Unit ${unit.id}: ${unit.shortTitle}`,
                })}
              />
            )}

            {/* Header */}
            <div>
              <h2 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em]">
                {unit.title}
              </h2>
              <div className="text-[12.5px] mt-1.5 flex items-center flex-wrap gap-1.5 dnf-chalk-muted">
                <span>
                  {unit.shortTitle} · Ch. {mod.num} · ~{unit.durationMin} min · {unit.city}
                </span>
                {unit.linkedTerms.map((tid) => (
                  <InteractiveTerm key={tid} termId={tid} />
                ))}
                {unit.linkedTerms.length > 0 && (
                  <span className="font-mono-tab text-[11px] text-[#fcd39c] bg-[#d98a4a]/12 border border-[#d98a4a]/40 rounded-[4px] px-1.5 py-0.5">
                    Tap ? terms to learn
                  </span>
                )}
              </div>
            </div>

            {showPassport ? (
              <div className="workshop-card p-4 flex flex-col gap-3">
                <div className="font-mono-tab text-[11px] text-[#4ade80] uppercase font-bold">
                  Progress Passport (Local Sync)
                </div>
                <p className="prose-workshop text-[14px] m-0">
                  All {completedUnits.length}/35 units and {totalStars}/30 mission stars stay saved in your browser. Copy this code to back up or move devices.
                </p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={passportCode}
                    className="flex-1 min-w-0 px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] font-mono-tab text-[11px] text-[#f2f4f8]"
                  />
                  <button type="button" onClick={handleCopyPassport} className="dnf-btn dnf-btn-cyan">
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    value={passportInput}
                    onChange={(e) => setPassportInput(e.target.value)}
                    placeholder="Paste DNF1:... passport token"
                    className="flex-1 min-w-0 px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] font-mono-tab text-[11px] text-[#f2f4f8]"
                  />
                  <button type="button" onClick={handleImportPassport} className="dnf-btn dnf-btn-emerald">
                    Import
                  </button>
                </div>
                {passportMsg && <div className="font-mono-tab text-[11.5px] text-[#4ade80]">{passportMsg}</div>}
                <button type="button" onClick={() => setShowPassport(false)} className="dnf-btn self-start">
                  Close Passport
                </button>
              </div>
            ) : (
              <div key={`${unit.id}-${beat}`} className="anim-enter flex flex-col gap-4">
                {/* ==================== BEAT 1: STORY & INTUITION ==================== */}
                {beat === 0 && (
                  <>
                    <div className="dnf-chalk-incident p-4 rounded-[8px]">
                      <div className="font-mono-tab text-[12px] font-bold uppercase mb-1.5 text-[#e6f5ee]">
                        Real Road Scene · {unit.city}
                      </div>
                      <p className="prose-workshop m-0">{unit.incident}</p>
                    </div>

                    {deep ? (
                      <>
                        <div className="dnf-chalk-card rounded-[8px] p-4">
                          <div className="font-mono-tab text-[12px] text-[#0c6b45] uppercase tracking-[0.04em] font-bold mb-1.5">
                            Why This Matters
                          </div>
                          <p className="prose-workshop m-0">{deep.whyItMatters}</p>
                        </div>

                        <div className="flex flex-col gap-2">
                          <div className="font-mono-tab text-[12px] uppercase tracking-[0.05em] dnf-chalk-muted font-bold">
                            Start From What You Already Know
                          </div>
                          {deep.startFromWhatYouKnow.map((line, i) => (
                            <div
                              key={i}
                              className="flex gap-3 items-start rounded-[6px] p-3 dnf-chalk-card"
                            >
                              <span className="w-6 h-6 rounded-full font-mono-tab text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5 bg-[#0c6b45] text-[#ffffff]">
                                {i + 1}
                              </span>
                              <p className="prose-workshop text-[14.5px] m-0">{line}</p>
                            </div>
                          ))}
                        </div>

                        <ConceptDiagram diagramId={deep.animatedDiagramId} params={params} />

                        <div className="flex flex-col gap-2.5">
                          <div className="font-mono-tab text-[10.5px] text-[#8e9cb2] uppercase tracking-[0.07em]">
                            Key Ideas (Plain Name First)
                          </div>
                          {deep.stepByStepTerms.map((term) => (
                            <div
                              key={term.formalName}
                              className="bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-3.5"
                            >
                              <div className="text-[14.5px] font-semibold text-[#f2f4f8] mb-1">
                                {term.simpleIdea}
                              </div>
                              <div className="text-[13px] text-[#b6c2d4] mb-1.5">
                                <strong className="text-[#f2f4f8]">Why we need it:</strong> {term.whyNeeded}
                              </div>
                              <div className="text-[12.5px] text-[#b6c2d4] mb-2">
                                <strong className="text-[#34d399]">Everyday example:</strong> {term.everydayExample}
                              </div>
                              <span className="inline-block font-mono-tab text-[10.5px] px-2 py-0.5 rounded-[3px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] text-[#7dd3fc]">
                                Engineering name: {term.formalName}
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div
                        className="bg-[#121822] border border-[rgba(180,194,214,0.14)] border-l-[3px] p-4 rounded-[6px]"
                        style={{ borderLeftColor: mod.accent }}
                      >
                        <div className="font-mono-tab text-[10.5px] font-bold mb-1.5" style={{ color: mod.accent }}>
                          Professor Easimov · Unit 404
                        </div>
                        <p className="prose-workshop m-0">{unit.profVoice}</p>
                      </div>
                    )}
                  </>
                )}

                {/* ==================== BEAT 2: WORKED EXAMPLES ==================== */}
                {beat === 1 && (
                  <>
                    {deep ? (
                      deep.workedExamples.map((ex, exIdx) => {
                        const shown = revealedSteps[exIdx] ?? 1;
                        return (
                          <div key={ex.title} className="workshop-card p-4 flex flex-col gap-3">
                            <div>
                              <div className="font-mono-tab text-[10.5px] text-[#d98a4a] uppercase tracking-[0.07em]">
                                Worked Example {exIdx + 1}
                              </div>
                              <h3 className="font-display text-[17px] font-bold text-[#f2f4f8] mt-0.5 mb-1">
                                {ex.title}
                              </h3>
                              <p className="prose-workshop text-[14px] m-0">{ex.scenario}</p>
                            </div>

                            <div className="grid sm:grid-cols-2 gap-2 bg-[#090d13] border border-[rgba(180,194,214,0.12)] rounded-[6px] p-3 text-[13px]">
                              <div>
                                <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase mb-1">
                                  Given
                                </div>
                                <ul className="m-0 pl-4 text-[#b6c2d4] flex flex-col gap-0.5">
                                  {ex.given.map((g) => (
                                    <li key={g}>{g}</li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <div className="font-mono-tab text-[10px] text-[#38bdf8] uppercase mb-1">
                                  Find
                                </div>
                                <div className="text-[#f2f4f8]">{ex.find}</div>
                              </div>
                            </div>

                            <div className="flex flex-col gap-2">
                              {ex.steps.slice(0, shown).map((st, sIdx) => (
                                <div
                                  key={st.stepTitle}
                                  className="anim-enter bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-3"
                                >
                                  <div className="text-[13px] font-semibold text-[#f2f4f8] mb-1">
                                    Step {sIdx + 1}: {st.stepTitle}
                                  </div>
                                  <p className="text-[13.5px] text-[#b6c2d4] leading-relaxed m-0">
                                    {st.explanation}
                                  </p>
                                  {st.mathLatex && (
                                    <div className="mt-2 px-3 py-1.5 bg-[#121822] border border-[rgba(180,194,214,0.16)] rounded-[5px]">
                                      <MathTex latex={st.mathLatex} displayMode />
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>

                            {shown < ex.steps.length ? (
                              <button
                                type="button"
                                onClick={() => setRevealedSteps((prev) => ({ ...prev, [exIdx]: shown + 1 }))}
                                className="dnf-btn dnf-btn-warm self-start"
                              >
                                Reveal Step {shown + 1} of {ex.steps.length} <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <div className="anim-enter bg-[#34d399]/10 border border-[#34d399]/38 rounded-[6px] p-3">
                                <div className="text-[13.5px] font-semibold text-[#a7f3d0] mb-1">
                                  Result: {ex.result}
                                </div>
                                <div className="text-[13px] text-[#dbe6f5]">
                                  <strong className="text-[#4ade80]">Sanity check:</strong> {ex.sanityCheck}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="workshop-card p-4">
                        <div className="font-mono-tab text-[10.5px] text-[#8e9cb2] uppercase mb-3">
                          How The Pieces Connect
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {unit.flowNodes.map((fn, idx) => (
                            <div key={fn} className="flex items-center gap-2">
                              <span
                                className="px-3 py-2 rounded-[5px] border text-[13px] text-[#f2f4f8] bg-[#090d13]"
                                style={{
                                  borderColor:
                                    idx === unit.flowNodes.length - 1
                                      ? mod.accent
                                      : 'rgba(180,194,214,0.22)',
                                }}
                              >
                                {fn}
                              </span>
                              {idx < unit.flowNodes.length - 1 && (
                                <span className="text-[#8e9cb2]">→</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* ==================== BEAT 3: LIVE LAB BENCH ==================== */}
                {beat === 2 && (
                  <>
                    <div
                      className="bg-[#121822] border border-[rgba(180,194,214,0.14)] border-l-[3px] p-4 rounded-[6px]"
                      style={{ borderLeftColor: mod.accent }}
                    >
                      <div className="font-mono-tab text-[10.5px] font-bold uppercase mb-1" style={{ color: mod.accent }}>
                        Try It Yourself · Live Bench
                      </div>
                      <p className="prose-workshop text-[14.5px] m-0">
                        {deep ? deep.experimentGuide.whatToWatch : unit.profVoice}
                      </p>
                      {deep && (
                        <p className="text-[13px] text-[#8e9cb2] mt-2 mb-0">
                          <strong className="text-[#f2f4f8]">Model fidelity:</strong> {deep.fidelityNote}
                        </p>
                      )}
                    </div>

                    {/* Discovery Goals with tactile checkmark pop & sweep */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tab text-[10.5px] text-[#8e9cb2] uppercase tracking-[0.07em]">
                          Discovery Goals ({discoveredIds.size}/{unit.goals.length})
                        </span>
                        <span className="font-mono-tab text-[10.5px] text-[#4ade80]">
                          {discoveredIds.size === unit.goals.length ? 'All Complete!' : 'Auto-checked'}
                        </span>
                      </div>
                      {unit.goals.map((g) => {
                        const hit = discoveredIds.has(g.id);
                        return (
                          <div
                            key={g.id}
                            className={`flex items-start gap-2.5 p-3 rounded-[6px] border text-[13.5px] transition-colors ${
                              hit
                                ? 'border-[#34d399]/55 bg-[#34d399]/10 text-[#a7f3d0] anim-goal-hit'
                                : 'border-[rgba(180,194,214,0.16)] bg-[#090d13] text-[#b6c2d4]'
                            }`}
                          >
                            <span
                              className={`font-mono-tab font-bold shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${
                                hit ? 'bg-[#34d399] text-[#07090d] anim-check' : 'border border-[#8e9cb2]'
                              }`}
                            >
                              {hit ? '✓' : ''}
                            </span>
                            <span>{g.text}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Prediction → Run → Compare Pin */}
                    {deep && deep.checks.find((c) => c.type === 'predict') && (() => {
                      const predCheck = deep.checks.find((c) => c.type === 'predict')!;
                      return (
                        <div className="bg-[#090d13] border border-[#a78bfa]/35 rounded-[6px] p-3.5 flex flex-col gap-2">
                          <div className="font-mono-tab text-[10px] uppercase tracking-[0.07em] text-[#c4b5fd] font-bold">
                            Predict → Experiment → Compare
                          </div>
                          <p className="text-[13px] text-[#dbe6f5] m-0 leading-snug">{predCheck.prompt}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {predCheck.options.map((opt) => {
                              const picked = predictionPin === opt.label;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() => setPredictionPin(opt.label)}
                                  className={`px-2.5 py-1.5 min-h-[36px] rounded-[5px] border text-[12px] cursor-pointer transition-colors ${
                                    picked
                                      ? 'bg-[#a78bfa]/20 border-[#a78bfa] text-[#f2f4f8]'
                                      : 'bg-[#121822] border-[rgba(180,194,214,0.18)] text-[#b6c2d4] hover:border-[rgba(180,194,214,0.38)]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                          {predictionPin && (
                            <div className="text-[12px] text-[#f5b982] bg-[#d98a4a]/10 border border-[#d98a4a]/30 rounded-[5px] p-2.5 leading-snug">
                              <strong>Your locked guess:</strong> {predictionPin}
                              {telemetry.items[0] && (
                                <span className="block mt-1 text-[#6ee7b7] font-mono-tab text-[11px]">
                                  Live measured now → {telemetry.items.slice(0, 2).map((it) => `${it.k}: ${it.v}`).join(' · ')}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {deep && (
                      <div className="bg-[#090d13] border border-[#d98a4a]/35 rounded-[6px] p-3.5 text-[13.5px] text-[#dbe6f5]">
                        <strong className="text-[#f5b982]">Key takeaway:</strong> {deep.experimentGuide.takeaway}
                      </div>
                    )}
                  </>
                )}

                {/* ==================== BEAT 4: FORMULA & MATH ==================== */}
                {beat === 3 && (
                  <>
                    {deep ? (
                      <>
                        <FormulaBreakdown
                          title={unit.mathTitle}
                          latex={deep.formula.latex}
                          plainReading={deep.formula.plainReading}
                          symbols={deep.formula.symbols}
                          assumptions={deep.formula.assumptions}
                          liveLatex={liveFormula?.latex}
                          liveNote={liveFormula?.note}
                        />

                        {/* Smooth Expandable Common Mistakes Accordion */}
                        <div className="workshop-card overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setMistakesOpen((v) => !v)}
                            className="w-full flex items-center justify-between px-4 py-3 bg-transparent border-0 text-[#f2f4f8] text-[13.5px] font-semibold cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 text-[#f59e0b]" />
                              Common Mistakes to Avoid ({deep.commonMistakes.length})
                            </span>
                            <ChevronDown
                              className={`w-4 h-4 text-[#8e9cb2] transition-transform duration-200 ${mistakesOpen ? 'rotate-180' : ''}`}
                            />
                          </button>
                          <div className="dnf-accordion" data-open={mistakesOpen ? 'true' : 'false'}>
                            <div>
                              <div className="px-4 pb-4 flex flex-col gap-2.5">
                                {deep.commonMistakes.map((cm) => (
                                  <div
                                    key={cm.myth}
                                    className="p-3 bg-[#090d13] border border-[rgba(245,158,11,0.24)] rounded-[6px]"
                                  >
                                    <div className="text-[13px] font-semibold text-[#fcd34d] mb-1">
                                      Myth: {cm.myth}
                                    </div>
                                    <div className="text-[13px] text-[#dbe6f5] leading-relaxed">
                                      <strong className="text-[#4ade80]">Reality:</strong> {cm.reality}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="workshop-card p-4">
                        <div className="font-mono-tab text-[10.5px] uppercase mb-2" style={{ color: mod.accent }}>
                          {unit.mathTitle}
                        </div>
                        <div className="bg-[#090d13] border border-[rgba(180,194,214,0.18)] p-3.5 rounded-[6px] mb-3 overflow-x-auto text-center">
                          <MathTex latex={unit.mathFormula} displayMode />
                        </div>
                        <p className="prose-workshop text-[14px] m-0">{unit.mathExplanation}</p>
                      </div>
                    )}
                  </>
                )}

                {/* ==================== BEAT 5: CHECK & CONNECT ==================== */}
                {beat === 4 && (
                  <>
                    {deep ? (
                      <>
                        {deep.checks.map((ch, cIdx) => {
                          const shuffledOpts = shuffleQuizOptions(ch.options, `${unit.id}-${cIdx}`);
                          const pickedIdx = deepAnswers[cIdx] ?? null;
                          const pickedOpt = pickedIdx !== null ? shuffledOpts[pickedIdx] : null;
                          const hintOpen = Boolean(hintsOpen[cIdx]);

                          return (
                            <div key={ch.prompt} className="workshop-card p-4 flex flex-col gap-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-tab text-[10.5px] uppercase tracking-[0.07em] text-[#4ade80] font-bold">
                                  Check {cIdx + 1} · {ch.type === 'spot-mistake' ? 'Spot the Mistake' : ch.type === 'predict' ? 'Predict' : 'Quick Check'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setHintsOpen((prev) => ({ ...prev, [cIdx]: !prev[cIdx] }))}
                                  className="inline-flex items-center gap-1 text-[12px] text-[#f5b982] bg-transparent border-0 cursor-pointer"
                                >
                                  <Lightbulb className="w-3.5 h-3.5" /> {hintOpen ? 'Hide hint' : 'Hint'}
                                </button>
                              </div>

                              <div className="text-[14.5px] font-medium text-[#f2f4f8] leading-snug">
                                {ch.prompt}
                              </div>

                              <div className="dnf-accordion" data-open={hintOpen ? 'true' : 'false'}>
                                <div>
                                  <div className="p-2.5 mb-1 bg-[#d98a4a]/12 border border-[#d98a4a]/35 rounded-[5px] text-[13px] text-[#f5b982]">
                                    <strong>Hint:</strong> {ch.hint}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-col gap-2">
                                {shuffledOpts.map((opt, oIdx) => {
                                  const isPicked = pickedIdx === oIdx;
                                  return (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => handleDeepAnswer(cIdx, oIdx)}
                                      className={`text-left px-3.5 py-3 min-h-[44px] rounded-[6px] border text-[13.5px] cursor-pointer transition-all ${
                                        isPicked
                                          ? opt.isCorrect
                                            ? 'bg-[#34d399]/16 border-[#34d399] text-[#a7f3d0]'
                                            : 'bg-[#f43f5e]/16 border-[#f43f5e] text-[#fda4af]'
                                          : 'bg-[#090d13] border-[rgba(180,194,214,0.2)] text-[#dbe6f5] hover:border-[rgba(180,194,214,0.44)]'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>

                              {pickedOpt && (
                                <div
                                  className={`anim-enter p-3 rounded-[6px] border text-[13px] leading-relaxed flex flex-col gap-2 ${
                                    pickedOpt.isCorrect
                                      ? 'bg-[#34d399]/10 border-[#34d399]/40 text-[#a7f3d0]'
                                      : 'bg-[#f43f5e]/10 border-[#f43f5e]/40 text-[#fecdd3]'
                                  }`}
                                >
                                  <div>{pickedOpt.feedback}</div>
                                  {!pickedOpt.isCorrect && (
                                    <button
                                      type="button"
                                      onClick={() => setDeepAnswers((prev) => ({ ...prev, [cIdx]: null }))}
                                      className="dnf-btn self-start !min-h-[32px] !py-1 !px-2.5 !text-[12px]"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" /> Try again
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}

                        <div className="bg-[#090d13] border border-[#d98a4a]/35 rounded-[6px] p-4 flex items-start gap-2.5">
                          <Sparkles className="w-4 h-4 text-[#f5b982] shrink-0 mt-0.5" />
                          <div className="text-[13.5px] text-[#dbe6f5] leading-relaxed">
                            <strong className="text-[#f5b982]">Up next:</strong> {deep.nextLessonBridge}
                          </div>
                        </div>

                        {mod.num === 1 && unit.id === '1.5' && (
                          <RuleDriverCard gapM={18} speedKmh={54} mu={0.85} />
                        )}
                      </>
                    ) : (
                      <div className="workshop-card p-4 flex flex-col gap-3">
                        <div className="font-mono-tab text-[10.5px] text-[#4ade80] uppercase font-bold">
                          Clearance Check · Unlock Unit {unit.id}
                        </div>
                        <div className="text-[14.5px] font-medium text-[#f2f4f8]">
                          {unit.clearanceQuestion}
                        </div>
                        <div className="flex flex-col gap-2">
                          {unit.clearanceOptions.map((opt, idx) => {
                            const isPicked = selectedAns === idx;
                            const isCorrect = idx === unit.clearanceCorrectIdx;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleLegacyCheckAnswer(idx)}
                                className={`text-left px-3.5 py-3 min-h-[44px] rounded-[6px] border text-[13.5px] cursor-pointer transition-colors ${
                                  isPicked
                                    ? isCorrect
                                      ? 'bg-[#34d399]/16 border-[#34d399] text-[#a7f3d0]'
                                      : 'bg-[#f43f5e]/16 border-[#f43f5e] text-[#fda4af]'
                                    : 'bg-[#090d13] border-[rgba(180,194,214,0.2)] text-[#dbe6f5] hover:border-[rgba(180,194,214,0.44)]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {selectedAns !== null && (
                          <div
                            className={`font-mono-tab text-[12px] ${
                              selectedAns === unit.clearanceCorrectIdx ? 'text-[#4ade80]' : 'text-[#fda4af]'
                            }`}
                          >
                            {selectedAns === unit.clearanceCorrectIdx
                              ? `Verified! Unit ${unit.id} unlocked.`
                              : 'Close — tweak the bench dial and try another answer.'}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Module Mastery "Subsystem Powered Up" Card */}
            {!showPassport && modMastered && modAction && (
              <div className="anim-modal reticle p-4 bg-[#121822] border-[#34d399]/55">
                <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.08em] text-[#4ade80] mb-1">
                  Subsystem Powered Up · Module {mod.num} (7/7)
                </div>
                <div className="font-display text-[17px] font-bold text-[#f2f4f8] mb-2">
                  {modAction.subsystem}
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-2">
                    <Link to={modAction.to} className="dnf-btn dnf-btn-emerald !text-[12.5px]">
                      {modAction.label} <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    {nextModule && (
                      <Link to={`/academy/${nextModule.slug}`} className="dnf-btn dnf-btn-warm !text-[12.5px]">
                        Start Module {nextModule.num} <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                  <ChapterShareCard
                    chapterNum={mod.num}
                    chapterTitle={mod.title}
                    unitsDone={modDoneCount}
                    totalUnits={mod.units.length}
                    learnerName={learnerName}
                  />
                </div>
              </div>
            )}

            {/* Living 5-Layer Autonomy Stack Compact Map */}
            {!showPassport && (
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.12)] rounded-[6px] p-3 mt-auto">
                <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase mb-1.5">
                  Full Academy Progress ({completedUnits.length}/35 Units)
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {ALL_MODULES.map((m) => {
                    const done = m.units.filter((u) => completedUnits.includes(u.id)).length;
                    return (
                      <Link
                        key={m.slug}
                        to={`/academy/${m.slug}`}
                        className="p-1.5 rounded-[4px] bg-[#121822] border border-[rgba(180,194,214,0.14)] text-center no-underline hover:border-[rgba(180,194,214,0.34)] transition-colors"
                      >
                        <div className="font-mono-tab text-[10.5px] font-bold" style={{ color: '#0c6b45' }}>
                          M{m.num}
                        </div>
                        <div className="font-mono-tab text-[10px] text-[#b6c2d4]">{done}/7</div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
            </>
            )}
          </div>

          {/* Sticky Bottom Navigation Bar (hidden on Chapter 1 guided units since GuidedLessonCard has its own crisp Back/Next) */}
          {!isGuidedCh1 && (
          <div className="fixed lg:static bottom-0 left-0 right-0 z-50 border-t backdrop-blur-md px-3 py-2 pb-safe flex items-center justify-between gap-2 dnf-chalk-sticky">
            <button
              type="button"
              onClick={() => selectBeat(Math.max(0, beat - 1))}
              disabled={beat === 0}
              className="dnf-btn"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <span className="font-mono-tab text-[12px] text-[#26323d] font-bold">
              Step {beat + 1} of 5
            </span>
            {beat < 4 ? (
              <button
                type="button"
                onClick={() => selectBeat(Math.min(4, beat + 1))}
                className="dnf-btn dnf-signal-go !min-h-[42px]"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : unitIdx < mod.units.length - 1 ? (
              <button type="button" onClick={goNextUnit} className="dnf-btn dnf-signal-go !min-h-[42px]">
                Next Unit <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : nextModule ? (
              <Link to={`/academy/${nextModule.slug}`} className="dnf-btn dnf-signal-go !min-h-[42px]">
                Module {nextModule.num} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link to="/play" className="dnf-btn dnf-signal-go !min-h-[42px]">
                Proving Ground <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          )}
        </aside>
      </div>
    </div>
  );
}
