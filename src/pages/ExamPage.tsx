import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Play,
  AlertTriangle,
  Trophy,
  FileText,
  ArrowRight,
  ShieldAlert,
  ChevronDown,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { DriverInfoCard } from '../components/DriverInfoCard.tsx';
import { DRIVER_REGISTRY, getDriverLabel } from '../core/driverRegistry.ts';
import {
  SHIPPED_EVAL_200,
  SHIPPED_NEAT_ARTIFACT,
  SHIPPED_PPO_ARTIFACT,
  SHIPPED_PPO_CHECKPOINT,
} from '../ai/shippedDrivers.ts';
import { ProfessorDirectorBar } from '../components/ProfessorDirectorBar.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { getDirectorMessage } from '../core/directorRules.ts';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { buildExamSummarySentences, wilsonInterval95 } from '../core/stats.ts';
import { POLICY_META, type BenchmarkSummary, type PolicyId, type WorstSeedEntry } from '../core/types.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { trackAnalyticsEvent } from '../utils/analytics.ts';
import { downloadSafetyCaseReport } from '../utils/safetyCaseReport.ts';

export interface GroupLeaderRow {
  groupKey: string;
  sampleCount: number;
  leaderPolicy: PolicyId;
  leaderSurvivalPct: number;
  leaderCompletionPct: number;
  leaderTimeoutPct: number;
  allPolicies: Array<{
    policy: PolicyId;
    survivalPct: number;
    completionPct: number;
    timeoutPct: number;
    total: number;
  }>;
}

/**
 * Compute real per-group metrics and the ACTUAL leader independently for each
 * weather condition or road corridor (never borrowing the overall leader).
 */
export function computeGroupLeaders(
  summaries: readonly BenchmarkSummary[],
  dimension: 'weatherBreakdown' | 'corridorBreakdown'
): GroupLeaderRow[] {
  const keys = new Set<string>();
  for (const s of summaries) {
    const map = s[dimension] ?? {};
    for (const k of Object.keys(map)) keys.add(k);
  }
  const rows: GroupLeaderRow[] = [];
  for (const key of keys) {
    const allPolicies: GroupLeaderRow['allPolicies'] = [];
    for (const s of summaries) {
      const stat = s[dimension]?.[key];
      if (!stat || stat.total === 0) continue;
      const compPct = stat.completionPct ?? 0;
      const toPct = stat.timeoutPct ?? 0;
      allPolicies.push({
        policy: s.policy,
        survivalPct: stat.survivalPct,
        completionPct: compPct,
        timeoutPct: toPct,
        total: stat.total,
      });
    }
    if (allPolicies.length === 0) continue;
    allPolicies.sort(
      (a, b) =>
        b.survivalPct - a.survivalPct ||
        b.completionPct - a.completionPct ||
        a.timeoutPct - b.timeoutPct
    );
    const best = allPolicies[0];
    rows.push({
      groupKey: key,
      sampleCount: best.total,
      leaderPolicy: best.policy,
      leaderSurvivalPct: best.survivalPct,
      leaderCompletionPct: best.completionPct,
      leaderTimeoutPct: best.timeoutPct,
      allPolicies,
    });
  }
  return rows;
}

export function ExamPage() {
  useDocumentTitle('100-Road Exam — DriverNotFound');
  const learnerName = useAppStore((s) => s.learnerName);
  const completedUnits = useAppStore((s) => s.completedUnits);
  const missionStars = useAppStore((s) => s.missionStars);
  const recordedSessions = useAppStore((s) => s.recordedSessions);
  const notebookEntries = useAppStore((s) => s.notebookEntries);
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);
  const openNotebook = useAppStore((s) => s.openNotebook);
  const [benchmarkTrainedPpo, setBenchmarkTrainedPpo] = useState(false);
  const [shieldParity, setShieldParity] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const totalStars = Object.values(missionStars).reduce((a, b) => a + b, 0);

  const [running, setRunning] = useState(false);
  const [workerError, setWorkerError] = useState('');
  const [progress, setProgress] = useState({ done: 0, total: 100, elapsedMs: 0 });
  const [summaries, setSummaries] = useState<BenchmarkSummary[]>([]);
  const [seedCount, setSeedCount] = useState(100);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const runBenchmark = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    setWorkerError('');
    workerRef.current?.terminate();
    const w = new Worker(new URL('../workers/benchmark.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    setRunning(true);
    setSummaries([]);
    setProgress({ done: 0, total: seedCount, elapsedMs: 0 });

    w.onerror = (err) => {
      setRunning(false);
      setWorkerError(err.message || 'The test paused unexpectedly. Try running with 25 or 50 seeds.');
      w.terminate();
    };

    w.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as {
        type: string;
        completedSeeds?: number;
        totalSeeds?: number;
        elapsedMs?: number;
        summaries?: BenchmarkSummary[];
      };
      if (msg.type === 'progress') {
        setProgress({
          done: msg.completedSeeds ?? 0,
          total: msg.totalSeeds ?? seedCount,
          elapsedMs: msg.elapsedMs ?? 0,
        });
      } else if (msg.type === 'done' && msg.summaries) {
        setSummaries(msg.summaries);
        setProgress({ done: seedCount, total: seedCount, elapsedMs: msg.elapsedMs ?? 0 });
        setRunning(false);
        trackAnalyticsEvent('exam_run');
        audioEngine.playCertificationChord();
        w.terminate();
      }
    };

    const activePolicies: PolicyId[] = ['math', 'neat'];
    if (cloneModel) activePolicies.push('clone');
    if (SHIPPED_PPO_CHECKPOINT || (benchmarkTrainedPpo && ppoModel)) activePolicies.push('rl');
    w.postMessage({
      type: 'run',
      policies: activePolicies,
      seedCount,
      shieldParity,
      neatChampion,
      cloneModel,
      ppoModel: benchmarkTrainedPpo && ppoModel ? ppoModel : SHIPPED_PPO_CHECKPOINT,
    });
  };

  // Honest active-model status badge (NEVER leaks built-in sample metadata for custom models)
  const getModelStatus = (policy: PolicyId): { badge: string; color: string; trainTo?: string } => {
    if (policy === 'math') return { badge: 'Rule-Based (No Training Needed)', color: '#38bdf8' };
    if (policy === 'clone') {
      return cloneModel
        ? { badge: 'Your Trained Model', color: '#34d399' }
        : { badge: 'Locked (Not Trained)', color: '#f59e0b', trainTo: '/clone' };
    }
    if (policy === 'neat') {
      return neatChampion
        ? { badge: `Your Trained Model (gen ${neatChampion.generation})`, color: '#34d399' }
        : {
            badge: `Built-in Sample (seed ${SHIPPED_NEAT_ARTIFACT.seed} · gen ${SHIPPED_NEAT_ARTIFACT.genome.generation})`,
            color: '#a78bfa',
            trainTo: '/evolve',
          };
    }
    if (benchmarkTrainedPpo && ppoModel) {
      return { badge: `Your Trained Model (${ppoModel.iterationsTrained} rounds)`, color: '#34d399' };
    }
    if (SHIPPED_PPO_ARTIFACT.shipped) {
      const rlPct = SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0;
      return {
        badge: `Built-in Sample (seed ${SHIPPED_PPO_ARTIFACT.seed} · ${rlPct}% on ${SHIPPED_EVAL_200.seedCount} roads)`,
        color: '#2dd4bf',
        trainTo: '/evolve',
      };
    }
    return { badge: 'LOCKED — Train me', color: '#f59e0b', trainTo: '/evolve' };
  };

  // Category leaders computed independently — never forces a single overall winner
  const crashFreeLeader = useMemo(
    () =>
      [...summaries].sort(
        (a, b) =>
          b.survivalRatePct - a.survivalRatePct ||
          (b.completionRatePct - a.completionRatePct)
      )[0],
    [summaries]
  );
  const completionLeader = useMemo(
    () =>
      [...summaries].sort(
        (a, b) =>
          b.completionRatePct - a.completionRatePct ||
          b.survivalRatePct - a.survivalRatePct
      )[0],
    [summaries]
  );
  const nearCrashLeader = useMemo(
    () =>
      [...summaries].sort(
        (a, b) =>
          (a.nearCrashUnder10Pct ?? 0) - (b.nearCrashUnder10Pct ?? 0) ||
          (a.nearCrashUnder15Pct ?? 0) - (b.nearCrashUnder15Pct ?? 0)
      )[0],
    [summaries]
  );
  const smoothestLeader = useMemo(
    () => [...summaries].sort((a, b) => a.avgRmsJerk - b.avgRmsJerk)[0],
    [summaries]
  );
  const fastestSafeLeader = useMemo(() => {
    const safePool = summaries.filter((s) => s.survivalRatePct >= 50 && s.completionRatePct >= 20);
    return [...(safePool.length > 0 ? safePool : summaries)].sort(
      (a, b) => b.avgSpeedKmh - a.avgSpeedKmh
    )[0];
  }, [summaries]);

  const distinctLeaderPolicies = new Set(
    [crashFreeLeader, completionLeader, nearCrashLeader, smoothestLeader, fastestSafeLeader]
      .filter((x): x is BenchmarkSummary => Boolean(x))
      .map((x) => x.policy)
  );
  const leadersSplit = summaries.length > 1 && distinctLeaderPolicies.size > 1;

  const weatherLeaders = useMemo(
    () => computeGroupLeaders(summaries, 'weatherBreakdown'),
    [summaries]
  );
  const corridorLeaders = useMemo(
    () => computeGroupLeaders(summaries, 'corridorBreakdown'),
    [summaries]
  );

  // Aggregate worst failed seeds across ALL drivers for 1-click replay
  const worstSeedsAll: WorstSeedEntry[] = useMemo(() => {
    const list: WorstSeedEntry[] = [];
    for (const s of summaries) {
      for (const ws of s.worstSeeds ?? []) {
        list.push(ws);
      }
    }
    return list
      .sort((a, b) => {
        const aRank = a.crashed ? 0 : a.timedOut ? 1 : 2;
        const bRank = b.crashed ? 0 : b.timedOut ? 1 : 2;
        if (aRank !== bRank) return aRank - bRank;
        return (a.minTtc ?? 999) - (b.minTtc ?? 999);
      })
      .slice(0, 6);
  }, [summaries]);

  const failureTotals: Record<string, number> = {};
  for (const s of summaries) {
    for (const [k, v] of Object.entries(s.failureBreakdown)) {
      failureTotals[k] = (failureTotals[k] ?? 0) + v;
    }
  }
  const topFailureEntry = Object.entries(failureTotals).sort((a, b) => b[1] - a[1])[0];
  const hardestWeather = [...weatherLeaders].sort(
    (a, b) => a.leaderSurvivalPct - b.leaderSurvivalPct
  )[0];
  const hardestCorridor = [...corridorLeaders].sort(
    (a, b) => a.leaderSurvivalPct - b.leaderSurvivalPct
  )[0];
  const highestTimeout = [...summaries].sort(
    (a, b) => (b.timeoutRatePct ?? 0) - (a.timeoutRatePct ?? 0)
  )[0];
  const highestSupervisor = [...summaries].sort(
    (a, b) => (b.supervisorOverridePct ?? 0) - (a.supervisorOverridePct ?? 0)
  )[0];

  const isCommonSupervisor = summaries[0]?.supervisorMode === 'common-supervisor';

  const shippedSummarySentences = useMemo(() => {
    const modeKey = shieldParity ? 'commonSupervisor' : 'native';
    const inputs = (
      [
        { key: 'math' as const, name: 'Atlas' },
        { key: 'rl' as const, name: 'Nova' },
        { key: 'neat' as const, name: 'Darwin' },
      ]
    ).flatMap(({ key, name }) => {
      const m = SHIPPED_EVAL_200.drivers[key][modeKey];
      if (!m) return [];
      return [
        {
          name,
          crashFreePct: m.crashFreePct,
          crashFreeCi95: m.crashFreeCi95,
          completionRatePct: m.completionRatePct,
          completionCi95: m.completionCi95,
          supervisorOverridePct: m.supervisorOverridePct,
        },
      ];
    });
    return buildExamSummarySentences(inputs, {
      totalSeeds: SHIPPED_EVAL_200.seedCount,
      commonSupervisor: shieldParity,
    });
  }, [shieldParity]);

  const liveSummarySentences = useMemo(() => {
    if (summaries.length === 0) return null;
    const inputs = summaries.map((s) => ({
      name: getDriverLabel(s.policy, 'short'),
      crashFreePct: s.survivalRatePct,
      crashFreeCi95: s.survivalCi95 ?? wilsonInterval95(Math.round((s.survivalRatePct / 100) * seedCount), seedCount),
      completionRatePct: s.completionRatePct,
      completionCi95: s.completionCi95 ?? wilsonInterval95(Math.round((s.completionRatePct / 100) * seedCount), seedCount),
      supervisorOverridePct: s.supervisorOverridePct,
    }));
    return buildExamSummarySentences(inputs, {
      totalSeeds: seedCount,
      commonSupervisor: isCommonSupervisor,
    });
  }, [summaries, seedCount, isCommonSupervisor]);

  return (
    <div className="min-h-screen grid-bg text-[#f2f4f8]">
      <TopBar subtitle="100-Road Exam · Honest Safety Review" />
      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 py-7 flex flex-col gap-6">
        {/* Header & Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="font-mono-tab text-[10.5px] text-[#f5b982] uppercase tracking-[0.09em] flex items-center gap-1.5 mb-2">
              <BarChart3 className="w-3.5 h-3.5 shrink-0" /> Measured Live · Zero Guesswork <TermBadge termId="benchmark" />
            </div>
            <h1 className="font-display text-[26px] sm:text-[34px] font-bold tracking-[-0.025em] m-0">
              100-Road Exam &amp; Safety Margin Review
            </h1>
            <p className="prose-workshop max-w-[64ch] mt-1.5 mb-0">
              Every number below comes directly from live simulated runs across unseen Indian highway seeds. Compare all four drivers fairly — crashes, completions, timeouts, near-crashes, and supervisor rescues are kept strictly separate.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="dnf-seg" role="group" aria-label="Comparison mode">
              <button
                type="button"
                onClick={() => setShieldParity(false)}
                className={`dnf-seg-btn !min-h-[38px] ${!shieldParity ? 'active' : ''}`}
              >
                Native Policy
              </button>
              <button
                type="button"
                onClick={() => setShieldParity(true)}
                className={`dnf-seg-btn !min-h-[38px] ${shieldParity ? 'active' : ''}`}
              >
                Common Supervisor
              </button>
            </div>
            {ppoModel ? (
              <button
                type="button"
                onClick={() => setBenchmarkTrainedPpo((v) => !v)}
                className={`dnf-btn !text-[12px] ${benchmarkTrainedPpo ? 'dnf-btn-emerald' : ''}`}
              >
                Nova Slot: {benchmarkTrainedPpo ? 'Your Trained Model' : `Built-in (${SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0}% · ${SHIPPED_EVAL_200.seedCount}r)`}
              </button>
            ) : SHIPPED_PPO_ARTIFACT.shipped ? (
              <span className="font-mono-tab text-[12px] px-2.5 py-2 rounded-[5px] bg-[#09241a] border border-[#2dd4bf]/50 text-[#99f6e4]">
                Nova · PPO: Ready ({SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0}% on {SHIPPED_EVAL_200.seedCount} roads)
              </span>
            ) : (
              <span className="font-mono-tab text-[12px] px-2.5 py-2 rounded-[5px] bg-[#090d13] border border-[#f59e0b]/45 text-[#fde68a]">
                Nova · PPO: LOCKED (Train me)
              </span>
            )}
            <select
              value={seedCount}
              onChange={(e) => setSeedCount(Number(e.target.value))}
              className="px-3 py-2 min-h-[38px] bg-[#121822] border border-[rgba(180,194,214,0.28)] rounded-[6px] font-mono-tab text-[12px] text-[#f2f4f8]"
              aria-label="Seed Count"
            >
              <option value={25}>25 Seeds (Quick)</option>
              <option value={50}>50 Seeds</option>
              <option value={100}>100 Seeds (Full Exam)</option>
            </select>
            <button type="button" onClick={runBenchmark} disabled={running} className="dnf-btn dnf-signal-go !min-h-[44px]">
              <Play className="w-4 h-4 fill-current" />
              {running ? `Running ${progress.done}/${progress.total}...` : `Run Live ${seedCount}-Seed Exam`}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadSafetyCaseReport({
                  learnerName,
                  completedUnitsCount: completedUnits.length,
                  missionStarsTotal: totalStars,
                  hasCloneModel: Boolean(cloneModel),
                  hasNeatChampion: Boolean(neatChampion),
                  hasPpoModel: Boolean(ppoModel),
                  recordedSessionsCount: recordedSessions.length,
                  summaries,
                  notebookEntries,
                })
              }
              className="dnf-btn dnf-btn-cyan"
            >
              <FileText className="w-3.5 h-3.5" /> Safety Case Report
            </button>
            <button
              type="button"
              onClick={() =>
                openNotebook({
                  title: `${seedCount}-Road Exam Comparison`,
                  topic: 'Benchmark & Safety',
                  linkedUnitId: '5.5',
                  policy: crashFreeLeader ? getDriverLabel(crashFreeLeader.policy, 'short') : 'all',
                  settingsSummary: `${seedCount} seeds · ${shieldParity ? 'Common Safety Supervisor' : 'Native Policy'} · Nova: ${benchmarkTrainedPpo && ppoModel ? 'Your Model' : 'Built-in Sample'}`,
                  observation: crashFreeLeader
                    ? `Crash-free leader: ${getDriverLabel(crashFreeLeader.policy, 'paired')} (${crashFreeLeader.survivalRatePct.toFixed(1)}% crash-free, ${crashFreeLeader.completionRatePct.toFixed(1)}% completed, ${crashFreeLeader.timeoutRatePct ?? 0}% timed out)`
                    : '',
                })
              }
              className="dnf-btn dnf-btn-warm"
            >
              Log Experiment
            </button>
          </div>
        </div>

        {/* Mode explanation banner */}
        <div className="rounded-[8px] border border-[rgba(180,194,214,0.2)] bg-[#0c121b] px-3.5 py-2.5 text-[12.5px] text-[#cbd5e1] flex flex-wrap items-center gap-2">
          <ShieldCheck className={`w-4 h-4 shrink-0 ${shieldParity ? 'text-[#34d399]' : 'text-[#f59e0b]'}`} />
          <span>
            {shieldParity ? (
              <>
                <strong className="text-[#f2f4f8]">Common Safety Supervisor Comparison:</strong>{' '}
                All four core policies (including <strong>Atlas</strong> with its internal emergency brake bypassed) pass through the exact same external emergency TTC / stopping-distance supervisor. Every override is counted identically.
              </>
            ) : (
              <>
                <strong className="text-[#f2f4f8]">Native Policy Comparison:</strong>{' '}
                Each driver runs its normal built-in behaviour. Note: built-in safety layers differ between drivers — switch to <strong>Common Supervisor</strong> for a level-field safety test.
              </>
            )}
          </span>
        </div>

        {/* Compact Collapsible Beginner Guide */}
        <section className="rounded-[8px] border border-[rgba(180,194,214,0.18)] bg-[#0b1118] overflow-hidden">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 min-h-[44px] bg-transparent border-0 text-left text-[13px] font-semibold text-[#f2f4f8] cursor-pointer"
            aria-expanded={guideOpen}
          >
            <span className="inline-flex items-center gap-2">
              <Info className="w-4 h-4 text-[#7dd3fc] shrink-0" />
              What Is This Exam Testing?
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#8e9cb2] transition-transform duration-200 ${guideOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <div className="dnf-accordion" data-open={guideOpen ? 'true' : 'false'}>
            <div>
              <div className="px-4 pb-4 pt-1 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[12.5px] text-[#cbd5e1] border-t border-white/10">
                <div>
                  <strong className="text-[#f2f4f8] block mb-0.5">Unseen Road Seeds</strong>
                  Each seed builds a fixed Indian highway layout, weather, traffic density, and chaos rate so every driver faces the exact same roads.
                </div>
                <div>
                  <strong className="text-[#f2f4f8] block mb-0.5">Supervisor Parity</strong>
                  <strong>Common Supervisor</strong> puts one identical emergency brake guard outside all 4 drivers (even Atlas), measuring how often each driver needed a rescue.
                </div>
                <div>
                  <strong className="text-[#f2f4f8] block mb-0.5">Honest Metrics</strong>
                  <strong>Crash-Free %</strong>, <strong>Completed %</strong>, and <strong>Timed Out %</strong> are never mixed. Conflict-free roads record no fake TTC number — only real closing conflicts count.
                </div>
                <div>
                  <strong className="text-[#f2f4f8] block mb-0.5">Simulation Limits</strong>
                  High scores here only apply to this seeded road suite. They never prove real-world highway safety, and small groups (<em>n &lt; 15</em>) carry wide uncertainty.
                </div>
                <div className="sm:col-span-2 lg:col-span-4 pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
                  <span className="text-[#b6c2d4]">New to Atlas, Echo, Darwin, and Nova?</span>
                  <Link to="/brains" className="font-mono-tab text-[11.5px] text-[#f5b982] no-underline hover:underline">
                    Explore How the 4 Brains Work →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {workerError && (
          <div className="bg-[#f43f5e]/12 border border-[#f43f5e]/45 text-[#fecdd3] text-[13px] p-3.5 rounded-[6px] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>{workerError}</div>
          </div>
        )}

        {/* Live Progress Bar */}
        {(running || progress.done > 0) && (
          <div className="reticle p-3.5">
            <div className="flex justify-between font-mono-tab text-[11px] mb-2">
              <span className="text-[#7dd3fc]">
                {running ? 'Running unseen road tests live...' : 'Live Exam Complete'}
              </span>
              <span className="text-[#f2f4f8]">
                {progress.done}/{progress.total} seeds · {progress.elapsedMs} ms
              </span>
            </div>
            <div className="h-2 bg-[#090d13] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#38bdf8] progress-fill rounded-full"
                style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Category Leaders & Data-Driven "What Does This Test Tell Us?" */}
        {summaries.length > 0 && crashFreeLeader && (
          <>
            <ProfessorDirectorBar
              compact
              message={getDirectorMessage({
                route: '/exam',
                currentStep: getCurrentJourneyStep({
                  completedUnits,
                  missionStars,
                  hasCloneModel: Boolean(cloneModel),
                  hasNeatChampion: Boolean(neatChampion),
                  hasPpoModel: Boolean(ppoModel),
                  hasExamDone: true,
                }),
                hasTrainedDriver: Boolean(cloneModel || neatChampion || (benchmarkTrainedPpo && ppoModel)),
                examSurvivalPct: crashFreeLeader.survivalRatePct,
              })}
            />

            <div className="anim-enter workshop-card p-4 border-l-[3px] border-l-[#d98a4a] flex flex-col gap-3">
              <div className="flex flex-wrap items-start gap-3">
                <Trophy className="w-5 h-5 text-[#f5b982] shrink-0 mt-0.5" />
                <div className="flex-1 min-w-[220px]">
                  <div className="font-mono-tab text-[10.5px] uppercase text-[#f5b982] mb-1">
                    What Does This Test Tell Us? ({seedCount} Unseen Roads · {isCommonSupervisor ? 'Common Safety Supervisor' : 'Native Policy'})
                  </div>
                  <p className="prose-workshop m-0 text-[#f2f4f8] text-[14px]">
                    {leadersSplit ? (
                      <strong>No single driver leads across all safety and performance measures. </strong>
                    ) : (
                      <strong>{getDriverLabel(crashFreeLeader.policy, 'paired')} led all measured categories on this batch. </strong>
                    )}
                    {hardestWeather
                      ? `Hardest weather: ${hardestWeather.groupKey} (best crash-free ${hardestWeather.leaderSurvivalPct.toFixed(1)}%, n=${hardestWeather.sampleCount}). `
                      : ''}
                    {hardestCorridor
                      ? `Hardest corridor: ${hardestCorridor.groupKey} (best crash-free ${hardestCorridor.leaderSurvivalPct.toFixed(1)}%, n=${hardestCorridor.sampleCount}). `
                      : ''}
                    {isCommonSupervisor && highestSupervisor && (highestSupervisor.supervisorOverridePct ?? 0) > 0
                      ? `Most supervisor rescues: ${getDriverLabel(highestSupervisor.policy, 'short')} (${highestSupervisor.supervisorOverridePct?.toFixed(1)}% of frames overridden). `
                      : ''}
                    {highestTimeout && (highestTimeout.timeoutRatePct ?? 0) > 0
                      ? `Timeout trap watch: ${getDriverLabel(highestTimeout.policy, 'short')} timed out on ${highestTimeout.timeoutRatePct?.toFixed(1)}% of roads (never counted as completed). `
                      : ''}
                    {topFailureEntry
                      ? `Top crash cause across all drivers: ${topFailureEntry[0]} (${topFailureEntry[1]} crashes).`
                      : 'Zero crashes recorded across this batch.'}
                  </p>
                </div>
              </div>

              {/* 5 Independent Category Leaders — No Forced Single Winner */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-2 border-t border-[rgba(180,194,214,0.12)]">
                <div className="bg-[#090d13] rounded-[6px] p-2.5">
                  <div className="font-mono-tab text-[9.5px] uppercase text-[#4ade80]">Highest Crash-Free</div>
                  <div className="text-[13px] font-semibold mt-0.5 truncate" style={{ color: POLICY_META[crashFreeLeader.policy].color }}>
                    {getDriverLabel(crashFreeLeader.policy, 'short')}
                  </div>
                  <div className="font-mono-tab text-[11px] text-[#b6c2d4]">{crashFreeLeader.survivalRatePct.toFixed(1)}%</div>
                </div>
                {completionLeader && (
                  <div className="bg-[#090d13] rounded-[6px] p-2.5">
                    <div className="font-mono-tab text-[9.5px] uppercase text-[#34d399]">Highest Completion</div>
                    <div className="text-[13px] font-semibold mt-0.5 truncate" style={{ color: POLICY_META[completionLeader.policy].color }}>
                      {getDriverLabel(completionLeader.policy, 'short')}
                    </div>
                    <div className="font-mono-tab text-[11px] text-[#b6c2d4]">{completionLeader.completionRatePct.toFixed(1)}%</div>
                  </div>
                )}
                {nearCrashLeader && (
                  <div className="bg-[#090d13] rounded-[6px] p-2.5">
                    <div className="font-mono-tab text-[9.5px] uppercase text-[#c4b5fd]">Lowest Near-Crash Risk</div>
                    <div className="text-[13px] font-semibold mt-0.5 truncate" style={{ color: POLICY_META[nearCrashLeader.policy].color }}>
                      {getDriverLabel(nearCrashLeader.policy, 'short')}
                    </div>
                    <div className="font-mono-tab text-[11px] text-[#b6c2d4]">{(nearCrashLeader.nearCrashUnder10Pct ?? 0).toFixed(1)}% &lt;1.0 s</div>
                  </div>
                )}
                {smoothestLeader && (
                  <div className="bg-[#090d13] rounded-[6px] p-2.5">
                    <div className="font-mono-tab text-[9.5px] uppercase text-[#7dd3fc]">Smoothest Ride</div>
                    <div className="text-[13px] font-semibold mt-0.5 truncate" style={{ color: POLICY_META[smoothestLeader.policy].color }}>
                      {getDriverLabel(smoothestLeader.policy, 'short')}
                    </div>
                    <div className="font-mono-tab text-[11px] text-[#b6c2d4]">{smoothestLeader.avgRmsJerk.toFixed(1)} m/s³</div>
                  </div>
                )}
                {fastestSafeLeader && (
                  <div className="bg-[#090d13] rounded-[6px] p-2.5">
                    <div className="font-mono-tab text-[9.5px] uppercase text-[#f5b982]">Fastest Safe Pace</div>
                    <div className="text-[13px] font-semibold mt-0.5 truncate" style={{ color: POLICY_META[fastestSafeLeader.policy].color }}>
                      {getDriverLabel(fastestSafeLeader.policy, 'short')}
                    </div>
                    <div className="font-mono-tab text-[11px] text-[#b6c2d4]">{fastestSafeLeader.avgSpeedKmh.toFixed(1)} km/h</div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Live Results Matrix Table + CDF */}
        {summaries.length > 0 && (
          <div className="grid lg:grid-cols-[1.34fr_1fr] gap-4">
            <div className="reticle p-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="font-mono-tab text-[10.5px] text-[#4ade80] uppercase font-bold">
                  Driver Performance Matrix ({seedCount} Seeds)
                </div>
                <span className="font-mono-tab text-[10px] px-2 py-0.5 rounded-[4px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] text-[#b6c2d4]">
                  {isCommonSupervisor ? 'Common Safety Supervisor ON' : 'Native Policies (layers differ)'}
                </span>
              </div>

              {(!cloneModel || !(SHIPPED_PPO_ARTIFACT.shipped || (benchmarkTrainedPpo && ppoModel))) && (
                <div className="mb-3 px-3 py-2 rounded-[6px] bg-[#f59e0b]/10 border border-[#f59e0b]/35 text-[12px] text-[#fde68a] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {!cloneModel && !(SHIPPED_PPO_ARTIFACT.shipped || (benchmarkTrainedPpo && ppoModel))
                      ? <><strong>Echo &amp; Nova are LOCKED</strong> — excluded from score until trained.</>
                      : !cloneModel
                        ? <><strong>Echo · Behaviour Cloning is LOCKED</strong> — record a drive in Clone Lab to include it.</>
                        : <><strong>Nova · PPO is LOCKED</strong> — train PPO in Evolution Lab to include it.</>}
                  </span>
                  <Link to={!cloneModel ? '/clone' : '/evolve'} className="font-mono-tab text-[11px] text-[#7dd3fc] no-underline hover:underline">
                    {!cloneModel ? 'Open Clone Lab →' : 'Open Evolution Lab →'}
                  </Link>
                </div>
              )}

              {/* Mobile Stacked Policy Scorecard Cards (< 768px) */}
              <div className="flex flex-col gap-2.5 md:hidden">
                {summaries.map((s) => {
                  const pm = POLICY_META[s.policy];
                  const st = getModelStatus(s.policy);
                  return (
                    <div
                      key={s.policy}
                      className="bg-[#090d13] border rounded-[7px] p-3 flex flex-col gap-2"
                      style={{ borderColor: `${pm.color}55` }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-[14px] inline-flex items-center gap-1.5" style={{ color: pm.color }}>
                            {s.policy !== 'manual' && <span aria-hidden="true">{DRIVER_REGISTRY[s.policy].shapeGlyph}</span>}
                            {getDriverLabel(s.policy, 'paired')}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span
                              className="font-mono-tab text-[9.5px] px-1.5 py-0.5 rounded-[3px] border"
                              style={{ color: st.color, borderColor: `${st.color}44`, background: `${st.color}12` }}
                            >
                              {st.badge}
                            </span>
                            {st.trainTo && (
                              <Link to={st.trainTo} className="text-[10.5px] text-[#7dd3fc] no-underline hover:underline">
                                Train →
                              </Link>
                            )}
                          </div>
                        </div>
                        <div className="text-right font-mono-tab shrink-0">
                          <div className="text-[18px] font-bold text-[#f2f4f8] leading-tight">
                            {s.survivalRatePct.toFixed(1)}%
                          </div>
                          {s.survivalCi95 && (
                            <div className="text-[10px] text-[#8e9cb2]">
                              [{s.survivalCi95.lowPct}–{s.survivalCi95.highPct}%]
                            </div>
                          )}
                          <div className="text-[9.5px] text-[#8e9cb2] uppercase">Crash-Free</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[rgba(180,194,214,0.12)] font-mono-tab text-[11.5px]">
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Completed</span>
                          <strong className="text-[#34d399]">{s.completionRatePct.toFixed(1)}%</strong>
                          {s.completionCi95 && (
                            <span className="block text-[9.5px] text-[#8e9cb2]">
                              [{s.completionCi95.lowPct}–{s.completionCi95.highPct}%]
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Timed Out</span>
                          <strong className="text-[#fcd34d]">{(s.timeoutRatePct ?? 0).toFixed(1)}%</strong>
                          {s.timeoutCi95 && (
                            <span className="block text-[9.5px] text-[#8e9cb2]">
                              [{s.timeoutCi95.lowPct}–{s.timeoutCi95.highPct}%]
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Near-Crash (&lt;1.0 / 1.5 / 2.0 s)</span>
                          <strong>
                            {(s.nearCrashUnder10Pct ?? 0).toFixed(0)}% / {(s.nearCrashUnder15Pct ?? 0).toFixed(0)}% / {(s.nearCrashUnder20Pct ?? 0).toFixed(0)}%
                          </strong>
                        </div>
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Med Min TTC (conflicts)</span>
                          <strong>{s.medianMinTtc !== null ? `${s.medianMinTtc.toFixed(2)} s` : 'No conflicts'}</strong>
                          <span className="block text-[9.5px] text-[#8e9cb2]">
                            {s.noConflictRuns ?? 0} no-conflict
                          </span>
                        </div>
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Avg Speed · Normal / Emerg. Jerk</span>
                          <strong>
                            {s.avgSpeedKmh.toFixed(1)} km/h · {(s.avgNormalRmsJerk ?? s.avgRmsJerk).toFixed(2)} /{' '}
                            {s.avgEmergencyRmsJerk !== null && s.avgEmergencyRmsJerk !== undefined
                              ? `${s.avgEmergencyRmsJerk.toFixed(2)}`
                              : '—'}{' '}
                            m/s³
                          </strong>
                        </div>
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Supervisor Rescue</span>
                          <strong>
                            {isCommonSupervisor
                              ? `${(s.supervisorOverridePct ?? 0).toFixed(1)}% (${s.supervisorInterventions ?? 0})`
                              : 'Native mode'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Full Comparison Table (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px] min-w-[660px]">
                  <thead>
                    <tr className="border-b border-[rgba(180,194,214,0.2)] text-[#8e9cb2] text-[10px]">
                      <th className="py-2 pr-2 font-mono-tab uppercase">Driver</th>
                      <th className="py-2 px-1.5">
                        <span className="font-mono-tab uppercase block text-[#b6c2d4]">Crash-Free</span>
                        <span className="text-[9.5px] font-normal">95% CI</span>
                      </th>
                      <th className="py-2 px-1.5">
                        <span className="font-mono-tab uppercase block text-[#b6c2d4]">Completed</span>
                        <span className="text-[9.5px] font-normal">95% CI</span>
                      </th>
                      <th className="py-2 px-1.5">
                        <span className="font-mono-tab uppercase block text-[#b6c2d4]">Timed Out</span>
                        <span className="text-[9.5px] font-normal">Count / %</span>
                      </th>
                      <th className="py-2 px-1.5">
                        <span className="font-mono-tab uppercase block text-[#b6c2d4]">Near-Crash</span>
                        <span className="text-[9.5px] font-normal">&lt;1 / 1.5 / 2s</span>
                      </th>
                      <th className="py-2 px-1.5">
                        <span className="font-mono-tab uppercase block text-[#b6c2d4]">Med TTC</span>
                        <span className="text-[9.5px] font-normal">Conflicts only</span>
                      </th>
                      <th className="py-2 px-1.5">
                        <span className="font-mono-tab uppercase block text-[#b6c2d4]">Speed / Jerk</span>
                        <span className="text-[9.5px] font-normal">km/h · m/s³</span>
                      </th>
                      {isCommonSupervisor && (
                        <th className="py-2 pl-1.5">
                          <span className="font-mono-tab uppercase block text-[#b6c2d4]">Rescue</span>
                          <span className="text-[9.5px] font-normal">Frames %</span>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="font-mono-tab">
                    {summaries.map((s) => {
                      const pm = POLICY_META[s.policy];
                      const st = getModelStatus(s.policy);
                      return (
                        <tr key={s.policy} className="border-b border-[rgba(180,194,214,0.1)]">
                          <td className="py-3 pr-2 font-sans font-semibold" style={{ color: pm.color }}>
                            <div className="inline-flex items-center gap-1.5">
                              {s.policy !== 'manual' && <span aria-hidden="true">{DRIVER_REGISTRY[s.policy].shapeGlyph}</span>}
                              {getDriverLabel(s.policy, 'paired')}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 font-normal">
                              <span
                                className="font-mono-tab text-[9.5px] px-1.5 py-0.5 rounded-[3px] border"
                                style={{ color: st.color, borderColor: `${st.color}44`, background: `${st.color}12` }}
                              >
                                {st.badge}
                              </span>
                              {st.trainTo && (
                                <Link to={st.trainTo} className="text-[10px] text-[#7dd3fc] no-underline hover:underline">
                                  Train →
                                </Link>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-1.5 font-bold text-[#f2f4f8]">
                            <div>{s.survivalRatePct.toFixed(1)}%</div>
                            {s.survivalCi95 && (
                              <div className="text-[9.5px] font-normal text-[#8e9cb2]">
                                [{s.survivalCi95.lowPct}–{s.survivalCi95.highPct}%]
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-1.5 text-[#34d399]">
                            <div>{s.completionRatePct.toFixed(1)}%</div>
                            {s.completionCi95 && (
                              <div className="text-[9.5px] text-[#8e9cb2]">
                                [{s.completionCi95.lowPct}–{s.completionCi95.highPct}%]
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-1.5 text-[#fcd34d]">
                            <div>{(s.timeoutRatePct ?? 0).toFixed(1)}%</div>
                            <div className="text-[9.5px] text-[#8e9cb2]">{s.timedOutCount ?? 0} runs</div>
                          </td>
                          <td className="py-3 px-1.5">
                            <div>
                              {(s.nearCrashUnder10Pct ?? 0).toFixed(0)}/{(s.nearCrashUnder15Pct ?? 0).toFixed(0)}/{(s.nearCrashUnder20Pct ?? 0).toFixed(0)}%
                            </div>
                            <div className="text-[9.5px] text-[#8e9cb2]">{s.noConflictRuns ?? 0} no-conflict</div>
                          </td>
                          <td className="py-3 px-1.5">
                            {s.medianMinTtc !== null ? `${s.medianMinTtc.toFixed(2)} s` : '—'}
                          </td>
                          <td className="py-3 px-1.5">
                            <div>{s.avgSpeedKmh.toFixed(1)}</div>
                            <div className="text-[9.5px] text-[#8e9cb2]">
                              {(s.avgNormalRmsJerk ?? s.avgRmsJerk).toFixed(1)} norm
                              {s.avgEmergencyRmsJerk !== null && s.avgEmergencyRmsJerk !== undefined
                                ? ` · ${s.avgEmergencyRmsJerk.toFixed(1)} emg`
                                : ''}
                            </div>
                          </td>
                          {isCommonSupervisor && (
                            <td className="py-3 pl-1.5">
                              <div>{(s.supervisorOverridePct ?? 0).toFixed(1)}%</div>
                              <div className="text-[9.5px] text-[#8e9cb2]">{s.supervisorInterventions ?? 0}x</div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-[11.5px] text-[#8e9cb2] m-0 mt-3 leading-snug">
                95% Wilson Score confidence intervals show remaining uncertainty at sample size <strong>N = {seedCount}</strong>.
                Runs with no closing-vehicle conflict store no TTC value instead of a fake ceiling, and timeouts are never counted as completed wins.
              </p>

              {/* Per-driver failure breakdown chips */}
              <div className="mt-4 pt-3 border-t border-[rgba(180,194,214,0.12)] flex flex-col gap-2">
                <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">
                  Failure Causes Breakdown
                </div>
                <div className="flex flex-wrap gap-2 text-[11.5px]">
                  {summaries.map((s) => {
                    const entries = Object.entries(s.failureBreakdown);
                    const pm = POLICY_META[s.policy];
                    return (
                      <span key={s.policy} className="px-2.5 py-1 rounded-[4px] bg-[#090d13] border border-[rgba(180,194,214,0.14)] text-[#b6c2d4]">
                        <strong style={{ color: pm.color }}>{getDriverLabel(s.policy, 'short')}:</strong>{' '}
                        {entries.length === 0 ? '0 crashes' : entries.map(([k, v]) => `${k} (${v})`).join(', ')}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Min TTC Cumulative Distribution Function */}
            <div className="reticle p-4 flex flex-col gap-3 min-w-0">
              <div>
                <div className="font-mono-tab text-[10.5px] text-[#7dd3fc] uppercase font-bold">
                  Near-Crash Margin CDF Curve
                </div>
                <p className="text-[12px] text-[#8e9cb2] m-0 mt-0.5">
                  Lower curve at the red 1.0 s danger line means fewer near-crashes across all tested roads.
                </p>
              </div>
              <svg viewBox="0 0 400 238" className="w-full h-auto block bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px]" role="img" aria-label="Minimum Time to Collision cumulative distribution curve">
                <text x="34" y="22" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">100%</text>
                <text x="34" y="110" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">50%</text>
                <text x="34" y="196" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">0%</text>
                <line x1="40" y1="106" x2="380" y2="106" stroke="rgba(180,194,214,0.1)" />
                <line x1={40 + (1 / 6) * 340} y1="16" x2={40 + (1 / 6) * 340} y2="194" stroke="#f43f5e" strokeDasharray="4 4" strokeWidth="1.5" />
                <text x={45 + (1 / 6) * 340} y="28" fill="#fda4af" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                  1.0s Danger Line
                </text>
                <line x1="40" y1="194" x2="380" y2="194" stroke="rgba(180,194,214,0.3)" />
                <line x1="40" y1="16" x2="40" y2="194" stroke="rgba(180,194,214,0.3)" />

                {summaries.map((s) => {
                  const col = POLICY_META[s.policy].color;
                  return (
                    <polyline
                      key={s.policy}
                      fill="none"
                      stroke={col}
                      strokeWidth="2.4"
                      points={s.ttcCdf
                        .map((pt) => {
                          const x = 40 + (pt.ttc / 6) * 340;
                          const y = 194 - (pt.pct / 100) * 174;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  );
                })}

                {[0, 1, 2, 3, 4, 5, 6].map((sec) => (
                  <text key={sec} x={40 + (sec / 6) * 340} y="210" textAnchor="middle" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                    {sec}s
                  </text>
                ))}
                <text x="210" y="228" fill="#b6c2d4" fontSize="10" fontFamily="Inter, sans-serif" textAnchor="middle">
                  Closest Closing-Conflict Margin (seconds)
                </text>
                <text x="12" y="106" fill="#8e9cb2" fontSize="9.5" fontFamily="Inter, sans-serif" textAnchor="middle" transform="rotate(-90 12 106)">
                  % of Unseen Roads
                </text>
              </svg>

              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11.5px]">
                {summaries.map((s) => (
                  <span key={s.policy} className="inline-flex items-center gap-1.5 text-[#b6c2d4]">
                    <span className="w-3 h-[3px] rounded-full" style={{ background: POLICY_META[s.policy].color }} />
                    {getDriverLabel(s.policy, 'paired')}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Independent Weather & Corridor Breakdowns + Worst Failed Seeds */}
        {summaries.length > 0 && (
          <div className="grid md:grid-cols-3 gap-4">
            {/* Independent Weather Leaders */}
            <div className="reticle p-4 flex flex-col gap-2.5 min-w-0">
              <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#f5b982]">
                Actual Leader by Weather
              </div>
              {weatherLeaders.map((row) => (
                <div key={row.groupKey} className="flex flex-col gap-1">
                  <div className="flex justify-between text-[12px] font-mono-tab gap-2">
                    <span className="capitalize text-[#dbe6f5]">
                      {row.groupKey} <span className="text-[#8e9cb2] text-[10px]">(n={row.sampleCount})</span>
                    </span>
                    <span style={{ color: POLICY_META[row.leaderPolicy].color }}>
                      {getDriverLabel(row.leaderPolicy, 'short')} · {row.leaderSurvivalPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#090d13] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${row.leaderSurvivalPct}%`,
                        background: row.leaderSurvivalPct >= 80 ? '#34d399' : row.leaderSurvivalPct >= 50 ? '#f59e0b' : '#f43f5e',
                      }}
                    />
                  </div>
                  <div className="text-[10.5px] text-[#8e9cb2]">
                    {row.leaderCompletionPct.toFixed(0)}% done · {row.leaderTimeoutPct.toFixed(0)}% timed out
                    {row.sampleCount < 15 ? ' · small sample' : ''}
                  </div>
                </div>
              ))}
            </div>

            {/* Independent Corridor Leaders */}
            <div className="reticle p-4 flex flex-col gap-2.5 min-w-0">
              <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#7dd3fc]">
                Actual Leader by Corridor
              </div>
              {corridorLeaders.map((row) => (
                <div key={row.groupKey} className="flex flex-col gap-1">
                  <div className="flex justify-between text-[12px] font-mono-tab gap-2">
                    <span className="text-[#dbe6f5] truncate">
                      {row.groupKey} <span className="text-[#8e9cb2] text-[10px]">(n={row.sampleCount})</span>
                    </span>
                    <span className="shrink-0" style={{ color: POLICY_META[row.leaderPolicy].color }}>
                      {getDriverLabel(row.leaderPolicy, 'short')} · {row.leaderSurvivalPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#090d13] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${row.leaderSurvivalPct}%`,
                        background: row.leaderSurvivalPct >= 80 ? '#34d399' : row.leaderSurvivalPct >= 50 ? '#f59e0b' : '#f43f5e',
                      }}
                    />
                  </div>
                  <div className="text-[10.5px] text-[#8e9cb2]">
                    {row.leaderCompletionPct.toFixed(0)}% done · {row.leaderTimeoutPct.toFixed(0)}% timed out
                    {row.sampleCount < 15 ? ' · small sample' : ''}
                  </div>
                </div>
              ))}
            </div>

            {/* Worst Failed Seeds (1-click replay) */}
            <div className="reticle p-4 flex flex-col gap-2 min-w-0">
              <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#fda4af] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> Worst Seeds (Click to Replay)
              </div>
              {worstSeedsAll.length === 0 ? (
                <div className="text-[12px] text-[#8e9cb2]">No worst seeds captured yet.</div>
              ) : (
                worstSeedsAll.map((ws) => (
                  <Link
                    key={`${ws.policy}-${ws.seed}`}
                    to={`/play?seed=${ws.seed}&preset=${ws.corridorId}&weather=${ws.weather}&focus=${ws.policy}`}
                    className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] hover:border-[#f43f5e]/60 rounded-[6px] px-3 py-2 flex items-center justify-between gap-2 no-underline text-[#dbe6f5] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-tab text-[11.5px] font-bold flex items-center gap-1.5">
                        <span className={ws.crashed ? 'text-[#fda4af]' : ws.timedOut ? 'text-[#fcd34d]' : 'text-[#7dd3fc]'}>
                          {ws.crashed ? 'CRASH' : ws.timedOut ? 'TIMEOUT' : 'CLOSE'}
                        </span>
                        <span className="truncate">{getDriverLabel(ws.policy, 'short')} · #{ws.seed}</span>
                      </div>
                      <div className="text-[11px] text-[#8e9cb2] truncate">
                        {ws.corridorId} · {ws.weather} · TTC {ws.minTtc !== null ? `${ws.minTtc.toFixed(2)}s` : 'none'}
                        {ws.failureCause !== 'none' ? ` · ${ws.failureCause}` : ''}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
                  </Link>
                ))
              )}
            </div>
          </div>
        )}

        {/* Four Honest Drivers Guide — Zero Shipped Metadata Leak for Custom Models */}
        <section className="flex flex-col gap-3 pt-2" aria-label="Meet the four drivers">
          <div className="font-mono-tab text-[12px] text-[#b6c2d4] uppercase tracking-[0.06em]">
            The Four Drivers — Active Source &amp; Honest Provenance
          </div>
          <div
            role="region"
            className="rounded-[10px] bg-[#10161e] border border-[rgba(180,194,214,0.16)] border-l-[3px] border-l-[#d98a4a] px-4 py-3 text-[13.5px] leading-relaxed text-[#dbe6f5]"
            aria-label="Precomputed 200-road summary"
          >
            <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.05em] text-[#f5b982] mb-1">
              Precomputed 200-Road Verdict · {shieldParity ? 'Common Safety Supervisor' : 'Native Policy'}
            </div>
            <p className="m-0">
              {(liveSummarySentences ?? shippedSummarySentences).join(' ')}
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <DriverInfoCard driverId="math" activeSource="rules" />
            <DriverInfoCard
              driverId="clone"
              locked={!cloneModel}
              activeSource={cloneModel ? 'custom' : undefined}
              activeCloneModel={cloneModel}
            />
            <DriverInfoCard
              driverId="neat"
              activeSource={neatChampion ? 'custom' : 'builtin'}
              activeNeatModel={neatChampion}
            />
            <DriverInfoCard
              driverId="rl"
              locked={!(ppoModel || SHIPPED_PPO_ARTIFACT.shipped)}
              activeSource={ppoModel ? 'custom' : 'builtin'}
              activePpoModel={ppoModel}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
