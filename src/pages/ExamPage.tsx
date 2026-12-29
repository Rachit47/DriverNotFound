import { useEffect, useRef, useState } from 'react';
import { BarChart3, Play, AlertTriangle, Trophy } from 'lucide-react';
import { TopBar } from '../components/TopBar.tsx';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { POLICY_META, type BenchmarkSummary, type PolicyId } from '../core/types.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { audioEngine } from '../audio/audioEngine.ts';

export function ExamPage() {
  useDocumentTitle('100-Road Exam — DriverNotFound');
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);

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

    w.postMessage({
      type: 'run',
      policies: ['math', 'neat', 'clone', 'rl'] as PolicyId[],
      seedCount,
      neatChampion,
      cloneModel,
    });
  };

  // Compute dynamic plain-English takeaway from actual run data
  const sortedBySurvival = [...summaries].sort((a, b) => b.survivalRatePct - a.survivalRatePct || b.completionRatePct - a.completionRatePct);
  const winner = sortedBySurvival[0];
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
              <BarChart3 className="w-3.5 h-3.5" /> Zero Fabricated Metrics · Live Web Worker <TermBadge termId="benchmark" />
            </div>
            <h1 className="font-display text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] m-0">
              100-Road Exam &amp; Safety Margin Review
            </h1>
            <p className="prose-workshop max-w-[64ch] mt-1.5 mb-0">
              Every score below is simulated live across unseen Indian highway seeds inside <span className="font-mono-tab text-[#f2f4f8]">benchmark.worker.ts</span> so you can compare all four driving brains fairly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            <button type="button" onClick={runBenchmark} disabled={running} className="dnf-btn dnf-btn-primary">
              <Play className="w-4 h-4 fill-current" />
              {running ? `Running ${progress.done}/${progress.total}...` : `Run Live ${seedCount}-Seed Exam`}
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
                {running ? 'Simulating unseen corridors in background...' : 'Live Worker Exam Complete'}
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
          <div className="anim-enter workshop-card p-4 border-l-[3px] border-l-[#d98a4a] flex flex-wrap items-start gap-3">
            <Trophy className="w-5 h-5 text-[#f5b982] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-[240px]">
              <div className="font-mono-tab text-[10.5px] uppercase text-[#f5b982] mb-1">
                Live Takeaway ({seedCount} Unseen Roads)
              </div>
              <p className="prose-workshop m-0 text-[#f2f4f8]">
                <strong style={{ color: POLICY_META[winner.policy].color }}>{POLICY_META[winner.policy].shortLabel}</strong> led survival at{' '}
                <strong>{winner.survivalRatePct.toFixed(1)}%</strong> ({winner.completionRatePct.toFixed(1)}% finished, median closest TTC{' '}
                <strong>{winner.medianMinTtc.toFixed(2)} s</strong>).
                {topFailureEntry
                  ? ` Most common crash cause across all brains: ${topFailureEntry[0]} (${topFailureEntry[1]} total crashes).`
                  : ' Zero crashes recorded across this batch!'}
              </p>
            </div>
          </div>
        )}

        {/* Live Results Matrix Table + CDF */}
        {summaries.length > 0 && (
          <div className="grid lg:grid-cols-[1.28fr_1fr] gap-4">
            <div className="reticle p-4 overflow-x-auto">
              <div className="font-mono-tab text-[10.5px] text-[#4ade80] uppercase font-bold mb-3">
                4-Brain Performance Matrix ({seedCount} Seeds)
              </div>
              <table className="w-full text-left border-collapse text-[12.5px] min-w-[520px]">
                <thead>
                  <tr className="border-b border-[rgba(180,194,214,0.2)] text-[#8e9cb2] text-[10.5px]">
                    <th className="py-2 pr-2 font-mono-tab uppercase">Driver Brain</th>
                    <th className="py-2 px-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">Survival %</span>
                      <span className="text-[10px] font-normal">Higher is better</span>
                    </th>
                    <th className="py-2 px-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">Completion %</span>
                      <span className="text-[10px] font-normal">Higher is better</span>
                    </th>
                    <th className="py-2 px-2">
                      <span className="font-mono-tab uppercase block text-[#b6c2d4]">Avg Speed</span>
                      <span className="text-[10px] font-normal">km/h</span>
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
                          <div>{pm.shortLabel}</div>
                          {s.policy === 'rl' && (
                            <div className="text-[10px] text-[#8e9cb2] font-normal">No ONNX loaded</div>
                          )}
                        </td>
                        <td className="py-3 px-2 font-bold text-[#f2f4f8]">{s.survivalRatePct.toFixed(1)}%</td>
                        <td className="py-3 px-2">{s.completionRatePct.toFixed(1)}%</td>
                        <td className="py-3 px-2">{s.avgSpeedKmh.toFixed(1)}</td>
                        <td className="py-3 px-2">{s.avgRmsJerk.toFixed(1)}</td>
                        <td className="py-3 pl-2">{s.medianMinTtc.toFixed(2)} s</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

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
      </main>
    </div>
  );
}
