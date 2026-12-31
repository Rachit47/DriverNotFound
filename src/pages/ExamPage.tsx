import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Play, AlertTriangle, Trophy, FileText, ArrowRight, ShieldAlert } from 'lucide-react';
import { DriverInfoCard } from '../components/DriverInfoCard.tsx';
import { DRIVER_DISPLAY, SHIPPED_NEAT_ARTIFACT, SHIPPED_PPO_ARTIFACT, SHIPPED_PPO_CHECKPOINT } from '../ai/shippedDrivers.ts';
import { ProfessorDirectorBar } from '../components/ProfessorDirectorBar.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { getDirectorMessage } from '../core/directorRules.ts';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { POLICY_META, type BenchmarkSummary, type PolicyId } from '../core/types.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { downloadSafetyCaseReport } from '../utils/safetyCaseReport.ts';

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
      setWorkerError(err.message || 'Benchmark worker stopped unexpectedly. Try running with 25 or 50 seeds.');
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

  // Honest model status helper (§5)
  const getModelStatus = (policy: PolicyId): { badge: string; color: string; trainTo?: string } => {
    if (policy === 'math') return { badge: 'Written rules (no AI)', color: '#38bdf8' };
    if (policy === 'clone') {
      return cloneModel
        ? { badge: 'Your Trained Copy Driver', color: '#34d399' }
        : { badge: 'Locked (Not Trained)', color: '#f59e0b', trainTo: '/clone' };
    }
    if (policy === 'neat') {
      return neatChampion
        ? { badge: `Your Evolved Genome (gen ${neatChampion.generation})`, color: '#34d399' }
        : { badge: `Shipped Evolved (seed ${SHIPPED_NEAT_ARTIFACT.seed} · gen ${SHIPPED_NEAT_ARTIFACT.genome.generation})`, color: '#a78bfa', trainTo: '/evolve' };
    }
    if (benchmarkTrainedPpo && ppoModel) {
      return { badge: 'Your Trained Reward Driver', color: '#34d399' };
    }
    if (SHIPPED_PPO_ARTIFACT.shipped) {
      return {
        badge: `Shipped PPO (seed ${SHIPPED_PPO_ARTIFACT.seed} · ${SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct}% unseen)`,
        color: '#2dd4bf',
        trainTo: '/evolve',
      };
    }
    return { badge: 'LOCKED — Train me', color: '#f59e0b', trainTo: '/evolve' };
  };

  // Multi-category leaders computed strictly from real measured results
  const sortedBySurvival = [...summaries].sort((a, b) => b.survivalRatePct - a.survivalRatePct || b.medianMinTtc - a.medianMinTtc);
  const winner = sortedBySurvival[0];
  const smoothestWinner = [...summaries].sort((a, b) => a.avgRmsJerk - b.avgRmsJerk)[0];
  const cleanPacePool = summaries.filter((s) => s.survivalRatePct >= 50);
  const fastestSafeWinner = [...(cleanPacePool.length > 0 ? cleanPacePool : summaries)].sort(
    (a, b) => b.avgSpeedKmh - a.avgSpeedKmh
  )[0];
  const failureTotals: Record<string, number> = {};
  for (const s of summaries) {
    for (const [k, v] of Object.entries(s.failureBreakdown)) {
      failureTotals[k] = (failureTotals[k] ?? 0) + v;
    }
  }
  const topFailureEntry = Object.entries(failureTotals).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="min-h-screen grid-bg text-[#f2f4f8]">
      <TopBar subtitle="100-Road Zero-Shot Exam · Live Review" />
      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 py-7 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono-tab text-[10.5px] text-[#f5b982] uppercase tracking-[0.09em] flex items-center gap-1.5 mb-2">
              <BarChart3 className="w-3.5 h-3.5" /> Zero Fabricated Metrics · Live Background Test <TermBadge termId="benchmark" />
            </div>
            <h1 className="font-display text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] m-0">
              100-Road Exam &amp; Safety Margin Review
            </h1>
            <p className="prose-workshop max-w-[64ch] mt-1.5 mb-0">
              Every score below is simulated live across unseen Indian highway seeds in the background so you can compare all four driving brains fairly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="dnf-seg" role="group" aria-label="Safety Shield Parity mode">
              <button
                type="button"
                onClick={() => setShieldParity(false)}
                className={`dnf-seg-btn !min-h-[38px] ${!shieldParity ? 'active' : ''}`}
              >
                Raw Brains
              </button>
              <button
                type="button"
                onClick={() => setShieldParity(true)}
                className={`dnf-seg-btn !min-h-[38px] ${shieldParity ? 'active' : ''}`}
              >
                Fair Shield Parity
              </button>
            </div>
            {ppoModel ? (
              <button
                type="button"
                onClick={() => setBenchmarkTrainedPpo((v) => !v)}
                className={`dnf-btn !text-[12px] ${benchmarkTrainedPpo ? 'dnf-btn-emerald' : ''}`}
              >
                4th Slot: {benchmarkTrainedPpo ? 'Your Trained PPO' : `Shipped PPO (${SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct}%)`}
              </button>
            ) : SHIPPED_PPO_ARTIFACT.shipped ? (
              <span className="font-mono-tab text-[12px] px-2.5 py-2 rounded-[5px] bg-[#09241a] border border-[#2dd4bf]/50 text-[#99f6e4]">
                Reward Driver: Unlocked ({SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct}% unseen)
              </span>
            ) : (
              <span className="font-mono-tab text-[12px] px-2.5 py-2 rounded-[5px] bg-[#090d13] border border-[#f59e0b]/45 text-[#fde68a]">
                Reward Driver: LOCKED (Train me)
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
                  policy: winner ? POLICY_META[winner.policy].shortLabel : 'all',
                  settingsSummary: `${seedCount} seeds · PPO: ${benchmarkTrainedPpo && ppoModel ? 'Yours' : 'Shipped PPO'}`,
                  observation: winner
                    ? `Leader: ${POLICY_META[winner.policy].shortLabel} (${winner.survivalRatePct.toFixed(1)}% survival, Med Min TTC ${winner.medianMinTtc.toFixed(2)}s)`
                    : '',
                })
              }
              className="dnf-btn dnf-btn-warm"
            >
              Log Experiment
            </button>
          </div>
        </div>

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
                {running ? 'Simulating unseen corridors in background...' : 'Live Exam Complete'}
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

        {/* Dynamic Plain-English Takeaway */}
        {winner && (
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
              examSurvivalPct: winner.survivalRatePct,
            })}
          />
          <div className="anim-enter workshop-card p-4 border-l-[3px] border-l-[#d98a4a] flex flex-col gap-3">
            <div className="flex flex-wrap items-start gap-3">
              <Trophy className="w-5 h-5 text-[#f5b982] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-[220px]">
                <div className="font-mono-tab text-[10.5px] uppercase text-[#f5b982] mb-1">
                  Why Did This Driver Win? ({seedCount} Unseen Roads · {shieldParity ? 'Fair Shield Parity ON' : 'Raw Brains'})
                </div>
                <p className="prose-workshop m-0 text-[#f2f4f8] text-[14px]">
                  <strong style={{ color: POLICY_META[winner.policy].color }}>{winner.policy !== 'manual' ? DRIVER_DISPLAY[winner.policy].name : POLICY_META[winner.policy].shortLabel}</strong> led survival at{' '}
                  <strong>{winner.survivalRatePct.toFixed(1)}%</strong> ({winner.completionRatePct.toFixed(1)}% finished, median crash margin{' '}
                  <strong>{winner.medianMinTtc.toFixed(2)} s</strong>).{' '}
                  {winner.policy === 'math'
                    ? shieldParity
                      ? 'Even with the same emergency brake on every AI, explicit geometry rules stay steady on unseen roads — training your models with more varied rain/cut-in data helps close the gap.'
                      : 'Physics Pilot has built-in emergency braking; switch to Fair Shield Parity to give every AI the exact same brake guard!'
                    : topFailureEntry
                      ? `Most common crash cause across all brains: ${topFailureEntry[0]} (${topFailureEntry[1]} total crashes).`
                      : 'Zero crashes recorded across this batch!'}
                </p>
              </div>
            </div>

            {/* 3 Distinct Real Category Leaders */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[rgba(180,194,214,0.12)]">
              <div className="bg-[#090d13] rounded-[6px] p-2.5">
                <div className="font-mono-tab text-[10px] uppercase text-[#4ade80]">Safest Driver</div>
                <div className="text-[13.5px] font-semibold mt-0.5" style={{ color: POLICY_META[winner.policy].color }}>
                  {winner.policy !== 'manual' ? DRIVER_DISPLAY[winner.policy].name : POLICY_META[winner.policy].shortLabel}
                </div>
                <div className="font-mono-tab text-[11px] text-[#b6c2d4]">{winner.survivalRatePct.toFixed(1)}% survival</div>
              </div>
              {smoothestWinner && (
                <div className="bg-[#090d13] rounded-[6px] p-2.5">
                  <div className="font-mono-tab text-[10px] uppercase text-[#7dd3fc]">Smoothest Ride</div>
                  <div className="text-[13.5px] font-semibold mt-0.5" style={{ color: POLICY_META[smoothestWinner.policy].color }}>
                    {smoothestWinner.policy !== 'manual' ? DRIVER_DISPLAY[smoothestWinner.policy].name : POLICY_META[smoothestWinner.policy].shortLabel}
                  </div>
                  <div className="font-mono-tab text-[11px] text-[#b6c2d4]">{smoothestWinner.avgRmsJerk.toFixed(1)} m/s³ jerk</div>
                </div>
              )}
              {fastestSafeWinner && (
                <div className="bg-[#090d13] rounded-[6px] p-2.5">
                  <div className="font-mono-tab text-[10px] uppercase text-[#f5b982]">Fastest Safe Pace</div>
                  <div className="text-[13.5px] font-semibold mt-0.5" style={{ color: POLICY_META[fastestSafeWinner.policy].color }}>
                    {fastestSafeWinner.policy !== 'manual' ? DRIVER_DISPLAY[fastestSafeWinner.policy].name : POLICY_META[fastestSafeWinner.policy].shortLabel}
                  </div>
                  <div className="font-mono-tab text-[11px] text-[#b6c2d4]">{fastestSafeWinner.avgSpeedKmh.toFixed(1)} km/h</div>
                </div>
              )}
            </div>
          </div>
          </>
        )}

        {/* Live Results Matrix Table + CDF */}
        {summaries.length > 0 && (
          <div className="grid lg:grid-cols-[1.28fr_1fr] gap-4">
            <div className="reticle p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="font-mono-tab text-[10.5px] text-[#4ade80] uppercase font-bold">
                  Driver Performance Matrix ({seedCount} Seeds)
                </div>
                <span className="font-mono-tab text-[10px] px-2 py-0.5 rounded-[4px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] text-[#b6c2d4]">
                  Solo road test per seed · min 25 km/h limit ({summaries[0]?.maxStepsUsed ?? 2852} steps)
                </span>
              </div>
              {(!cloneModel || !(SHIPPED_PPO_ARTIFACT.shipped || (benchmarkTrainedPpo && ppoModel))) && (
                <div className="mb-3 px-3 py-2 rounded-[6px] bg-[#f59e0b]/10 border border-[#f59e0b]/35 text-[12px] text-[#fde68a] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {!cloneModel && !(SHIPPED_PPO_ARTIFACT.shipped || (benchmarkTrainedPpo && ppoModel))
                      ? <><strong>Copy Driver &amp; Reward Driver are LOCKED</strong> — excluded from score until trained.</>
                      : !cloneModel
                        ? <><strong>Copy Driver is LOCKED</strong> — record a drive in Clone Lab to include it.</>
                        : <><strong>Reward Driver is LOCKED</strong> — train PPO in Evolution Lab to include it.</>}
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
                  return (
                    <div
                      key={s.policy}
                      className="bg-[#090d13] border rounded-[7px] p-3 flex flex-col gap-2"
                      style={{ borderColor: `${pm.color}55` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[14px] inline-flex items-center gap-1.5" style={{ color: pm.color }}>
                            {s.policy !== 'manual' && <span aria-hidden="true">{DRIVER_DISPLAY[s.policy].shapeGlyph}</span>}
                            {s.policy !== 'manual' ? DRIVER_DISPLAY[s.policy].name : pm.shortLabel}
                          </div>
                          {(() => {
                            const st = getModelStatus(s.policy);
                            return (
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span className="font-mono-tab text-[9.5px] px-1.5 py-0.5 rounded-[3px] border" style={{ color: st.color, borderColor: `${st.color}44`, background: `${st.color}12` }}>
                                  {st.badge}
                                </span>
                                {st.trainTo && (
                                  <Link to={st.trainTo} className="text-[10.5px] text-[#7dd3fc] no-underline hover:underline">
                                    Train →
                                  </Link>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                        <div className="text-right font-mono-tab">
                          <div className="text-[18px] font-bold text-[#f2f4f8] leading-tight">
                            {s.survivalRatePct.toFixed(1)}%
                          </div>
                          {s.survivalCi95 && (
                            <div className="text-[10px] text-[#8e9cb2]">
                              95% CI: {s.survivalCi95.lowPct}–{s.survivalCi95.highPct}%
                            </div>
                          )}
                          <div className="text-[10px] text-[#8e9cb2] uppercase">Survival</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[rgba(180,194,214,0.12)] font-mono-tab text-[11.5px]">
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Completion</span>
                          <strong>{s.completionRatePct.toFixed(1)}%</strong>
                          {s.completionCi95 && (
                            <span className="block text-[9.5px] text-[#8e9cb2]">
                              CI: {s.completionCi95.lowPct}–{s.completionCi95.highPct}%
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Avg Speed</span>
                          <strong>{s.avgSpeedKmh.toFixed(1)} km/h</strong>
                        </div>
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">RMS Jerk (lower=better)</span>
                          <strong>{s.avgRmsJerk.toFixed(1)} m/s³</strong>
                        </div>
                        <div>
                          <span className="text-[#8e9cb2] block text-[10px]">Med Min TTC</span>
                          <strong>{s.medianMinTtc.toFixed(2)} s</strong>
                        </div>
                        <div className="col-span-2 pt-1 border-t border-[rgba(180,194,214,0.08)] flex flex-wrap gap-x-3 gap-y-1">
                          <span><span className="text-[#8e9cb2] text-[10px]">Finished: </span><strong className="text-[#34d399]">{s.finishedCount ?? Math.round((s.completionRatePct / 100) * s.totalSeeds)}</strong></span>
                          <span><span className="text-[#8e9cb2] text-[10px]">Crashed: </span><strong className="text-[#fda4af]">{s.crashedCount ?? Math.round(((100 - s.survivalRatePct) / 100) * s.totalSeeds)}</strong></span>
                          <span><span className="text-[#8e9cb2] text-[10px]">Timed out: </span><strong className="text-[#fcd34d]">{s.timedOutCount ?? 0}</strong></span>
                        </div>
                        <div className="col-span-2 pt-1 border-t border-[rgba(180,194,214,0.08)]">
                          <span className="text-[#8e9cb2] text-[10px]">Excessive Stop (&lt;12 km/h): </span>
                          <strong className={(s.excessiveStopPct ?? 0) > 10 ? 'text-[#fcd34d]' : 'text-[#dbe6f5]'}>
                            {(s.excessiveStopPct ?? 0).toFixed(1)}%
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Full Comparison Table (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px] min-w-[600px]">
                <thead>
                  <tr className="border-b border-[rgba(180,194,214,0.2)] text-[#8e9cb2] text-[10.5px]">
                    <th className="py-2 pr-2 font-mono-tab uppercase">Driver Brain</th>
                    <th className="py-2 px-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">Survival %</span>
                      <span className="text-[10px] font-normal">95% Wilson CI</span>
                    </th>
                    <th className="py-2 px-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">Completion %</span>
                      <span className="text-[10px] font-normal">Fin / Crash / Timeout</span>
                    </th>
                    <th className="py-2 px-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">Avg Speed</span>
                      <span className="text-[10px] font-normal">km/h</span>
                    </th>
                    <th className="py-2 px-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">Stop %</span>
                      <span className="text-[10px] font-normal">&lt;12 km/h</span>
                    </th>
                    <th className="py-2 px-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">RMS Jerk</span>
                      <span className="text-[10px] font-normal">Lower = smoother</span>
                    </th>
                    <th className="py-2 pl-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">Med Min TTC</span>
                      <span className="text-[10px] font-normal">Higher = safer</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="font-mono-tab">
                  {summaries.map((s) => {
                    const pm = POLICY_META[s.policy];
                    return (
                      <tr key={s.policy} className="border-b border-[rgba(180,194,214,0.1)]">
                        <td className="py-3 pr-2 font-sans font-semibold" style={{ color: pm.color }}>
                          <div className="inline-flex items-center gap-1.5">
                            {s.policy !== 'manual' && <span aria-hidden="true">{DRIVER_DISPLAY[s.policy].shapeGlyph}</span>}
                            {s.policy !== 'manual' ? DRIVER_DISPLAY[s.policy].name : pm.shortLabel}
                          </div>
                          {(() => {
                            const st = getModelStatus(s.policy);
                            return (
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 font-normal">
                                <span className="font-mono-tab text-[9.5px] px-1.5 py-0.5 rounded-[3px] border" style={{ color: st.color, borderColor: `${st.color}44`, background: `${st.color}12` }}>
                                  {st.badge}
                                </span>
                                {st.trainTo && (
                                  <Link to={st.trainTo} className="text-[10px] text-[#7dd3fc] no-underline hover:underline">
                                    Train →
                                  </Link>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-3 px-2 font-bold text-[#f2f4f8]">
                          <div>{s.survivalRatePct.toFixed(1)}%</div>
                          {s.survivalCi95 && (
                            <div className="text-[10px] font-normal text-[#8e9cb2]">
                              [{s.survivalCi95.lowPct}–{s.survivalCi95.highPct}%]
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2">
                          <div>{s.completionRatePct.toFixed(1)}%</div>
                          <div className="text-[10px] text-[#b6c2d4]">
                            <span className="text-[#34d399]">{s.finishedCount ?? 0}F</span>
                            {' / '}
                            <span className="text-[#fda4af]">{s.crashedCount ?? 0}C</span>
                            {' / '}
                            <span className="text-[#fcd34d]">{s.timedOutCount ?? 0}T</span>
                          </div>
                          {s.completionCi95 && (
                            <div className="text-[9.5px] text-[#8e9cb2]">
                              CI [{s.completionCi95.lowPct}–{s.completionCi95.highPct}%]
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2">{s.avgSpeedKmh.toFixed(1)}</td>
                        <td className={`py-3 px-2 ${(s.excessiveStopPct ?? 0) > 10 ? 'text-[#fcd34d] font-semibold' : ''}`}>
                          {(s.excessiveStopPct ?? 0).toFixed(1)}%
                        </td>
                        <td className="py-3 px-2">{s.avgRmsJerk.toFixed(1)}</td>
                        <td className="py-3 pl-2">{s.medianMinTtc.toFixed(2)} s</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>

              <p className="text-[11.5px] text-[#8e9cb2] m-0 mt-3 leading-snug">
                95% Wilson Score confidence intervals show how much uncertainty remains at sample size <strong>N = {seedCount}</strong>.
                Simulated results apply strictly to this seeded Indian-corridor test suite and never prove real-world road safety.
                Excessive Stop % (&lt;12 km/h) flags timid stalling exploits.
              </p>

              {/* Per-brain failure breakdown chips */}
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
                        <strong style={{ color: pm.color }}>{pm.shortLabel}:</strong>{' '}
                        {entries.length === 0 ? '0 crashes' : entries.map(([k, v]) => `${k} (${v})`).join(', ')}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Min TTC Cumulative Distribution Function */}
            <div className="reticle p-4 flex flex-col gap-3">
              <div>
                <div className="font-mono-tab text-[10.5px] text-[#7dd3fc] uppercase font-bold">
                  Minimum TTC CDF Curve
                </div>
                <p className="text-[12px] text-[#8e9cb2] m-0 mt-0.5">
                  Lower curve at the red 1.0s danger line means fewer near-crashes.
                </p>
              </div>
              <svg viewBox="0 0 400 238" className="w-full h-auto block bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px]" role="img" aria-label="Minimum Time to Collision cumulative distribution curve">
                {/* Y-axis ticks */}
                <text x="34" y="22" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">100%</text>
                <text x="34" y="110" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">50%</text>
                <text x="34" y="196" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">0%</text>

                {/* Horizontal gridlines */}
                <line x1="40" y1="106" x2="380" y2="106" stroke="rgba(180,194,214,0.1)" />

                {/* 1.0s Danger Line */}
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
                  Closest Margin Before Collision (seconds)
                </text>
                <text x="12" y="106" fill="#8e9cb2" fontSize="9.5" fontFamily="Inter, sans-serif" textAnchor="middle" transform="rotate(-90 12 106)">
                  % of Unseen Roads
                </text>
              </svg>

              {/* Policy legend */}
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11.5px]">
                {summaries.map((s) => (
                  <span key={s.policy} className="inline-flex items-center gap-1.5 text-[#b6c2d4]">
                    <span className="w-3 h-[3px] rounded-full" style={{ background: POLICY_META[s.policy].color }} />
                    {POLICY_META[s.policy].shortLabel}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
        {/* Deep Breakdown: Weather, Corridor & Worst-Performing Seeds */}
        {winner && (winner.weatherBreakdown || winner.corridorBreakdown || (winner.worstSeeds && winner.worstSeeds.length > 0)) && (
          <div className="grid md:grid-cols-3 gap-4">
            {/* Weather Breakdown */}
            <div className="reticle p-4 flex flex-col gap-2.5">
              <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#f5b982]">
                Leader by Weather ({POLICY_META[winner.policy].shortLabel})
              </div>
              {Object.entries(winner.weatherBreakdown ?? {}).map(([w, st]) => (
                <div key={w} className="flex flex-col gap-1">
                  <div className="flex justify-between text-[12px] font-mono-tab">
                    <span className="capitalize text-[#dbe6f5]">{w}</span>
                    <span className="text-[#b6c2d4]">
                      {st.survivalPct.toFixed(1)}% ({st.survived}/{st.total})
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#090d13] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${st.survivalPct}%`,
                        background: st.survivalPct >= 80 ? '#34d399' : st.survivalPct >= 50 ? '#f59e0b' : '#f43f5e',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Corridor Breakdown */}
            <div className="reticle p-4 flex flex-col gap-2.5">
              <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#7dd3fc]">
                Leader by Corridor ({POLICY_META[winner.policy].shortLabel})
              </div>
              {Object.entries(winner.corridorBreakdown ?? {}).map(([cid, st]) => (
                <div key={cid} className="flex flex-col gap-1">
                  <div className="flex justify-between text-[12px] font-mono-tab gap-2">
                    <span className="text-[#dbe6f5] truncate">{cid}</span>
                    <span className="text-[#b6c2d4] shrink-0">
                      {st.survivalPct.toFixed(1)}% ({st.survived}/{st.total})
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#090d13] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${st.survivalPct}%`,
                        background: st.survivalPct >= 80 ? '#34d399' : st.survivalPct >= 50 ? '#f59e0b' : '#f43f5e',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Worst-Performing Seeds */}
            <div className="reticle p-4 flex flex-col gap-2">
              <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#fda4af] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> Worst Seeds (Click to Replay)
              </div>
              {(winner.worstSeeds ?? []).length === 0 ? (
                <div className="text-[12px] text-[#8e9cb2]">No worst seeds captured yet.</div>
              ) : (
                (winner.worstSeeds ?? []).map((ws) => (
                  <Link
                    key={`${ws.policy}-${ws.seed}`}
                    to={`/play?seed=${ws.seed}&preset=${ws.corridorId}&weather=${ws.weather}&focus=${ws.policy}`}
                    className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] hover:border-[#f43f5e]/60 rounded-[6px] px-3 py-2 flex items-center justify-between gap-2 no-underline text-[#dbe6f5] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-tab text-[11.5px] font-bold flex items-center gap-1.5">
                        <span className={ws.crashed ? 'text-[#fda4af]' : 'text-[#fcd34d]'}>
                          {ws.crashed ? 'CRASH' : 'CLOSE'}
                        </span>
                        <span>Seed #{ws.seed}</span>
                      </div>
                      <div className="text-[11px] text-[#8e9cb2] truncate">
                        {ws.corridorId} · {ws.weather} · TTC {ws.minTtc.toFixed(2)}s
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

        {/* §5 Four Honest Drivers Guide */}
        <section className="flex flex-col gap-3 pt-2" aria-label="Meet the four drivers">
          <div className="font-mono-tab text-[12px] text-[#b6c2d4] uppercase tracking-[0.06em]">
            The Four Drivers — Honest Status &amp; How Each Was Made
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <DriverInfoCard driverId="math" />
            <DriverInfoCard
              driverId="clone"
              locked={!cloneModel}
              provenanceOverride={
                cloneModel
                  ? `Trained by you in Clone Lab (${cloneModel.samplesTrained} examples, final loss ${cloneModel.finalLoss.toFixed(4)}).`
                  : undefined
              }
            />
            <DriverInfoCard
              driverId="neat"
              provenanceOverride={
                neatChampion
                  ? `Evolved by you in Evolution Lab (gen ${neatChampion.generation}, fitness ${neatChampion.fitness.toFixed(1)}).`
                  : undefined
              }
            />
            <DriverInfoCard
              driverId="rl"
              locked={!(ppoModel || SHIPPED_PPO_ARTIFACT.shipped)}
              provenanceOverride={
                ppoModel
                  ? `Trained by you in Evolution Lab (${ppoModel.iterationsTrained} PPO rounds, avg reward ${ppoModel.lastAvgReward.toFixed(1)}).`
                  : undefined
              }
            />
          </div>
        </section>
      </main>
    </div>
  );
}
