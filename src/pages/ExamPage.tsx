import { useEffect, useRef, useState } from 'react';
import { BarChart3, Play } from 'lucide-react';
import { TopBar } from '../components/TopBar.tsx';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { POLICY_META, type BenchmarkSummary, type PolicyId } from '../core/types.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { audioEngine } from '../audio/audioEngine.ts';

export function ExamPage() {
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 100, elapsedMs: 0 });
  const [summaries, setSummaries] = useState<BenchmarkSummary[]>([]);
  const [seedCount, setSeedCount] = useState(100);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const runBenchmark = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    workerRef.current?.terminate();
    const w = new Worker(new URL('../workers/benchmark.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    setRunning(true);
    setSummaries([]);
    setProgress({ done: 0, total: seedCount, elapsedMs: 0 });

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

  return (
    <div className="min-h-screen bg-[#05080d] grid-bg text-[#eef3fa]">
      <TopBar subtitle="100-Road Zero-Shot Exam Worker" />
      <main className="max-w-[1140px] mx-auto px-4 py-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono-tab text-[10px] text-[#f59e0b] uppercase tracking-[0.1em] flex items-center gap-1.5 mb-2">
              <BarChart3 className="w-3.5 h-3.5" /> Zero Fabricated Metrics · Live Computed <TermBadge termId="benchmark" />
            </div>
            <h1 className="font-display text-[30px] font-bold tracking-[-0.02em] m-0">
              100-Seed Deterministic Road Matrix &amp; Min TTC CDF
            </h1>
            <p className="text-[#9fb0c7] text-[14px] max-w-[64ch] mt-1.5 mb-0">
              Every survival percentage, speed, RMS jerk, and Min TTC CDF curve is computed live inside <span className="font-mono-tab text-[#eef3fa]">benchmark.worker.ts</span> across unseen Indian corridors.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={seedCount}
              onChange={(e) => setSeedCount(Number(e.target.value))}
              className="px-3 py-2 bg-[#0c131f] border border-[rgba(148,163,184,0.3)] rounded-[4px] font-mono-tab text-[12px] text-[#eef3fa]"
              aria-label="Seed Count"
            >
              <option value={25}>25 Seeds (Fast)</option>
              <option value={50}>50 Seeds</option>
              <option value={100}>100 Seeds (Full Exam)</option>
            </select>
            <button type="button" onClick={runBenchmark} disabled={running} className="dnf-btn dnf-btn-primary">
              <Play className="w-4 h-4 fill-current" />
              {running ? `Running ${progress.done}/${progress.total}...` : `Run Live ${seedCount}-Seed Exam`}
            </button>
          </div>
        </div>

        {/* Live Progress Bar */}
        {(running || progress.done > 0) && (
          <div className="reticle p-3">
            <div className="flex justify-between font-mono-tab text-[10.5px] mb-1.5">
              <span className="text-[#38bdf8]">
                {running ? 'Simulating unseen seeds in Web Worker...' : 'Live Worker Exam Complete'}
              </span>
              <span className="text-[#eef3fa]">
                {progress.done}/{progress.total} seeds · {progress.elapsedMs} ms
              </span>
            </div>
            <div className="h-2 bg-[#070b12] rounded-[2px] overflow-hidden">
              <div
                className="h-full bg-[#38bdf8] transition-all"
                style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Live Results Matrix Table */}
        {summaries.length > 0 && (
          <div className="grid lg:grid-cols-[1.2fr_1fr] gap-4">
            <div className="reticle p-4 overflow-x-auto">
              <div className="font-mono-tab text-[10.5px] text-[#34d399] uppercase font-bold mb-3">
                Computed 4-Brain Leaderboard ({seedCount} Seeds)
              </div>
              <table className="w-full text-left border-collapse font-mono-tab text-[11.5px]">
                <thead>
                  <tr className="border-b border-[rgba(148,163,184,0.2)] text-[#64748b] text-[10px] uppercase">
                    <th className="py-2 pr-2">Policy</th>
                    <th className="py-2 px-2">Survival</th>
                    <th className="py-2 px-2">Finish</th>
                    <th className="py-2 px-2">Avg km/h</th>
                    <th className="py-2 px-2">RMS Jerk</th>
                    <th className="py-2 pl-2">Med TTC</th>
                  </tr>
                </thead>
                <tbody>
                  {summaries.map((s) => {
                    const pm = POLICY_META[s.policy];
                    return (
                      <tr key={s.policy} className="border-b border-[rgba(148,163,184,0.1)]">
                        <td className="py-2.5 pr-2 font-bold" style={{ color: pm.color }}>
                          {pm.shortLabel}
                        </td>
                        <td className="py-2.5 px-2">{s.survivalRatePct.toFixed(1)}%</td>
                        <td className="py-2.5 px-2">{s.completionRatePct.toFixed(1)}%</td>
                        <td className="py-2.5 px-2">{s.avgSpeedKmh.toFixed(1)}</td>
                        <td className="py-2.5 px-2">{s.avgRmsJerk.toFixed(1)}</td>
                        <td className="py-2.5 pl-2">{s.medianMinTtc.toFixed(2)} s</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Min TTC Cumulative Distribution Function */}
            <div className="reticle p-4">
              <div className="font-mono-tab text-[10.5px] text-[#38bdf8] uppercase font-bold mb-3">
                Min TTC CDF Curve (Lower at 1.0s = Safer)
              </div>
              <svg viewBox="0 0 380 220" className="w-full h-[220px] bg-[#070b12] border border-[rgba(148,163,184,0.16)] rounded-[2px]">
                {/* 1.0s Critical Line */}
                <line x1={32 + (1 / 6) * 332} y1="14" x2={32 + (1 / 6) * 332} y2="190" stroke="#f43f5e" strokeDasharray="4 4" strokeWidth="1.2" />
                <text x={36 + (1 / 6) * 332} y="26" fill="#f43f5e" fontSize="9" fontFamily="monospace">1.0s CRIT</text>
                <line x1="32" y1="190" x2="364" y2="190" stroke="rgba(148,163,184,0.3)" />
                <line x1="32" y1="14" x2="32" y2="190" stroke="rgba(148,163,184,0.3)" />
                {summaries.map((s) => {
                  const col = POLICY_META[s.policy].color;
                  return (
                    <polyline
                      key={s.policy}
                      fill="none"
                      stroke={col}
                      strokeWidth="2.2"
                      points={s.ttcCdf
                        .map((pt) => {
                          const x = 32 + (pt.ttc / 6) * 332;
                          const y = 190 - (pt.pct / 100) * 172;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  );
                })}
                <text x="198" y="210" fill="#64748b" fontSize="9.5" fontFamily="monospace" textAnchor="middle">
                  Minimum TTC Encountered (0 s → 6 s)
                </text>
              </svg>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
