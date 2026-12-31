import { useEffect, useRef, useState } from 'react';
import { Play, Plus, Trash2, Download, NotebookPen, Square, FlaskConical } from 'lucide-react';
import {
  BASELINE_STACK,
  type StackControllerId,
  type StackPerceptionId,
  type StackPlannerId,
  type StackSafetyId,
} from '../core/autonomyStack.ts';
import {
  aggregateExperimentOutcomes,
  generateExperimentSeeds,
  serializeExperimentCsv,
  validateExperimentConfigs,
  runExperimentSingleSeed,
  type ExperimentAggregatedResult,
  type ExperimentConfigEntry,
  type ExperimentSeedOutcome,
} from '../core/experimentRunner.ts';
import type { WeatherId } from '../core/types.ts';
import { useAppStore } from '../store/useAppStore.ts';

function makeDefaultConfigs(): ExperimentConfigEntry[] {
  return [
    {
      id: 'exp-a',
      label: 'Kalman + Frenet (Safe)',
      stack: { ...BASELINE_STACK, id: 'exp-a', name: 'Kalman + Frenet', perception: 'fused-kalman', planner: 'frenet', controller: 'pure-pursuit', safety: 'shield-on', weather: 'wet', durationMeters: 380 },
    },
    {
      id: 'exp-b',
      label: 'Raw Noisy + A*',
      stack: { ...BASELINE_STACK, id: 'exp-b', name: 'Raw Noisy + A*', perception: 'raw-noisy', planner: 'astar', controller: 'stanley', safety: 'shield-on', weather: 'wet', durationMeters: 380 },
    },
  ];
}

export function ExperimentWorkbenchPanel() {
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);
  const openNotebook = useAppStore((s) => s.openNotebook);

  const [configs, setConfigs] = useState<ExperimentConfigEntry[]>(makeDefaultConfigs);
  const [seedCount, setSeedCount] = useState(10);
  const [baseSeed, setBaseSeed] = useState(404100);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 1 });
  const [results, setResults] = useState<ExperimentAggregatedResult[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const cancelRef = useRef(false);

  const seeds = generateExperimentSeeds(baseSeed, seedCount);

  useEffect(() => () => {
    cancelRef.current = true;
  }, []);

  const addConfig = () => {
    if (configs.length >= 4) return;
    const idx = configs.length + 1;
    setConfigs((prev) => [
      ...prev,
      {
        id: `exp-${Date.now()}`,
        label: `Config ${idx}`,
        stack: {
          ...BASELINE_STACK,
          id: `exp-stk-${idx}`,
          name: `Config ${idx}`,
          controller: idx === 3 ? 'pid' : 'stanley',
          durationMeters: 380,
        },
      },
    ]);
  };

  const removeConfig = (id: string) => {
    if (configs.length <= 2) return;
    setConfigs((prev) => prev.filter((c) => c.id !== id));
  };

  const updateStack = (id: string, patch: Partial<ExperimentConfigEntry['stack']>) => {
    setConfigs((prev) =>
      prev.map((c) => (c.id === id ? { ...c, stack: { ...c.stack, ...patch } } : c))
    );
  };

  const runComparison = async () => {
    const check = validateExperimentConfigs(configs);
    if (!check.valid) {
      setErrorMsg(check.errors.join(' '));
      return;
    }
    setErrorMsg('');
    setResults([]);
    setRunning(true);
    cancelRef.current = false;

    const total = check.cleaned.length * seeds.length;
    setProgress({ done: 0, total });
    const extras = { cloneModel, neatChampion, ppoModel };
    const built: ExperimentAggregatedResult[] = [];
    let done = 0;

    for (const cfg of check.cleaned) {
      const outcomes: ExperimentSeedOutcome[] = [];
      for (const sd of seeds) {
        if (cancelRef.current) {
          setRunning(false);
          return;
        }
        outcomes.push(runExperimentSingleSeed(cfg, sd, extras));
        done += 1;
        setProgress({ done, total });
        // Yield between simulations so buttons & scrolling stay responsive
        await new Promise((r) => setTimeout(r, 0));
      }
      built.push(aggregateExperimentOutcomes(cfg, outcomes));
    }

    setResults(built);
    setRunning(false);
  };

  const exportCsv = () => {
    const csv = serializeExperimentCsv(results, seeds);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DriverNotFound-experiments-${baseSeed}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), seeds, results }, null, 2)],
      { type: 'application/json;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DriverNotFound-experiments-${baseSeed}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const winner = [...results].sort((a, b) => b.survivalPct - a.survivalPct || a.avgJerk - b.avgJerk)[0];

  return (
    <div className="shrink-0 bg-[#0c1017] border-b border-[rgba(180,194,214,0.16)] p-3 sm:p-4 flex flex-col gap-3 max-h-[58vh] overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono-tab text-[10.5px] uppercase text-[#7dd3fc] font-bold flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5" /> Multi-Config Experiment Workbench
          </div>
          <p className="text-[12px] text-[#8e9cb2] m-0">
            Compare 2 to 4 driving builds fairly on the exact same road seeds.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={seedCount}
            onChange={(e) => setSeedCount(Number(e.target.value))}
            className="px-2.5 py-1.5 min-h-[36px] bg-[#090d13] border border-[rgba(180,194,214,0.22)] rounded-[5px] text-[12px] text-[#f2f4f8] font-mono-tab"
            aria-label="Experiment seed count"
          >
            <option value={6}>6 Seeds (Fast)</option>
            <option value={10}>10 Seeds</option>
            <option value={20}>20 Seeds (95% CI)</option>
          </select>
          <button type="button" onClick={addConfig} disabled={configs.length >= 4 || running} className="dnf-btn !min-h-[36px] !text-[12px]">
            <Plus className="w-3.5 h-3.5" /> Add Build
          </button>
          {running ? (
            <button type="button" onClick={() => { cancelRef.current = true; }} className="dnf-btn dnf-btn-danger !min-h-[36px] !text-[12px]">
              <Square className="w-3.5 h-3.5 fill-current" /> Cancel
            </button>
          ) : (
            <button type="button" onClick={() => void runComparison()} className="dnf-btn dnf-btn-primary !min-h-[36px] !text-[12px]">
              <Play className="w-3.5 h-3.5 fill-current" /> Run Fair Test
            </button>
          )}
        </div>
      </div>

      {/* Exact Visible Seed List (Fairness Guarantee) */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tab text-[#b6c2d4] bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] px-2.5 py-1.5">
        <span className="text-[#34d399] font-bold uppercase">Shared Seed Set ({seeds.length}):</span>
        <span className="break-all">{seeds.slice(0, 12).join(', ')}{seeds.length > 12 ? `, … (${seeds[seeds.length - 1]})` : ''}</span>
        <label className="ml-auto flex items-center gap-1">
          <span>Base:</span>
          <input
            type="number"
            value={baseSeed}
            onChange={(e) => setBaseSeed(Number(e.target.value) || 1)}
            className="w-20 px-1.5 py-0.5 bg-[#121822] border border-[rgba(180,194,214,0.2)] rounded text-[#f2f4f8]"
          />
        </label>
      </div>

      {/* Editable Config Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {configs.map((cfg) => (
          <div key={cfg.id} className="bg-[#090d13] border border-[rgba(180,194,214,0.18)] rounded-[7px] p-2.5 flex flex-col gap-2 text-[11.5px]">
            <div className="flex items-center justify-between gap-1.5">
              <input
                value={cfg.label}
                onChange={(e) => setConfigs((prev) => prev.map((c) => (c.id === cfg.id ? { ...c, label: e.target.value } : c)))}
                className="flex-1 min-w-0 bg-transparent border-b border-[rgba(180,194,214,0.2)] text-[#f2f4f8] font-semibold pb-0.5"
                aria-label="Configuration label"
              />
              {configs.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeConfig(cfg.id)}
                  className="bg-transparent border-0 text-[#fda4af] cursor-pointer p-0.5"
                  aria-label={`Remove ${cfg.label}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <select
              value={cfg.stack.perception}
              onChange={(e) => updateStack(cfg.id, { perception: e.target.value as StackPerceptionId })}
              className="w-full px-2 py-1 bg-[#121822] border border-[rgba(180,194,214,0.18)] rounded text-[#f2f4f8]"
            >
              <option value="fused-kalman">Kalman Filter</option>
              <option value="raw-noisy">Raw Noisy</option>
              <option value="ground-truth">Clean Ideal</option>
            </select>
            <select
              value={cfg.stack.planner}
              onChange={(e) => updateStack(cfg.id, { planner: e.target.value as StackPlannerId })}
              className="w-full px-2 py-1 bg-[#121822] border border-[rgba(180,194,214,0.18)] rounded text-[#f2f4f8]"
            >
              <option value="frenet">Frenet Scorer</option>
              <option value="astar">Grid A* Search</option>
              <option value="learned">Learned Brain</option>
            </select>
            <select
              value={cfg.stack.controller}
              onChange={(e) => updateStack(cfg.id, { controller: e.target.value as StackControllerId })}
              className="w-full px-2 py-1 bg-[#121822] border border-[rgba(180,194,214,0.18)] rounded text-[#f2f4f8]"
            >
              <option value="pure-pursuit">Pure Pursuit</option>
              <option value="stanley">Stanley Steering</option>
              <option value="pid">PID Cruise + Keep</option>
            </select>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={cfg.stack.weather}
                onChange={(e) => updateStack(cfg.id, { weather: e.target.value as WeatherId })}
                className="w-full px-1.5 py-1 bg-[#121822] border border-[rgba(180,194,214,0.18)] rounded text-[#f2f4f8]"
              >
                <option value="dry">Dry</option>
                <option value="wet">Wet</option>
                <option value="fog">Fog</option>
                <option value="monsoon">Monsoon</option>
              </select>
              <select
                value={cfg.stack.safety}
                onChange={(e) => updateStack(cfg.id, { safety: e.target.value as StackSafetyId })}
                className="w-full px-1.5 py-1 bg-[#121822] border border-[rgba(180,194,214,0.18)] rounded text-[#f2f4f8]"
              >
                <option value="shield-on">Shield ON</option>
                <option value="shield-off">Shield OFF</option>
              </select>
            </div>
            <label className="flex items-center justify-between gap-2 text-[11px] text-[#b6c2d4]">
              <span>Speed</span>
              <input
                type="number"
                min={35}
                max={115}
                value={cfg.stack.targetSpeedKmh}
                onChange={(e) => updateStack(cfg.id, { targetSpeedKmh: Number(e.target.value) || 80 })}
                className="w-16 px-1.5 py-0.5 bg-[#121822] border border-[rgba(180,194,214,0.18)] rounded text-[#f2f4f8] font-mono-tab"
              />
            </label>
          </div>
        ))}
      </div>

      {errorMsg && <div className="text-[12px] text-[#fda4af]">{errorMsg}</div>}

      {running && (
        <div className="bg-[#090d13] border border-[#38bdf8]/40 rounded-[6px] p-2">
          <div className="flex justify-between font-mono-tab text-[10.5px] text-[#7dd3fc] mb-1">
            <span>Testing builds on identical seeds…</span>
            <span>{progress.done}/{progress.total} runs</span>
          </div>
          <div className="h-1.5 bg-[#171f2c] rounded-full overflow-hidden">
            <div className="h-full bg-[#38bdf8] progress-fill" style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }} />
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-3">
          {winner && (
            <div className="bg-[#121822] border-l-[3px] border-l-[#34d399] rounded-[6px] px-3 py-2 text-[12.5px] text-[#e6edf7] flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-[#4ade80]">Takeaway:</strong> {winner.label} led survival at{' '}
                <strong>{winner.survivalPct}%</strong> (avg gap {winner.avgMinTtc}s, smoothness jerk {winner.avgJerk} m/s³).
                {winner.smallSampleWarning && (
                  <span className="text-[#fcd34d] ml-1.5">Small sample ({winner.totalSeeds} seeds) — confidence ranges appear at 15+ seeds.</span>
                )}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    openNotebook({
                      title: `Experiment: ${results.map((r) => r.label).join(' vs ')}`.slice(0, 78),
                      topic: 'Multi-Config Experiment',
                      linkedUnitId: '5.5',
                      seed: baseSeed,
                      policy: winner.label,
                      settingsSummary: `Seeds: ${seeds.length} (${baseSeed}..${seeds[seeds.length - 1]})`,
                      observation: results.map((r) => `${r.label}: ${r.survivalPct}% surv, ${r.avgSpeedKmh} km/h, jerk ${r.avgJerk}`).join(' | '),
                    })
                  }
                  className="dnf-btn dnf-btn-warm !min-h-[32px] !py-1 !px-2.5 !text-[11px]"
                >
                  <NotebookPen className="w-3 h-3" /> Save to Notebook
                </button>
                <button type="button" onClick={exportCsv} className="dnf-btn !min-h-[32px] !py-1 !px-2 !text-[11px]">
                  <Download className="w-3 h-3" /> CSV
                </button>
                <button type="button" onClick={exportJson} className="dnf-btn !min-h-[32px] !py-1 !px-2 !text-[11px]">
                  <Download className="w-3 h-3" /> JSON
                </button>
              </div>
            </div>
          )}

          {/* Survival Bar Chart (named axes + units) */}
          <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-2.5">
            <div className="font-mono-tab text-[10px] uppercase text-[#8e9cb2] mb-1.5">Survival Rate Comparison (% of {seeds.length} Shared Seeds)</div>
            <div className="flex flex-col gap-1.5">
              {results.map((r) => (
                <div key={r.configId} className="flex items-center gap-2 text-[11.5px]">
                  <span className="w-32 sm:w-40 truncate text-[#dbe6f5]">{r.label}</span>
                  <div className="flex-1 h-3 bg-[#171f2c] rounded overflow-hidden">
                    <div
                      className="h-full progress-fill rounded"
                      style={{
                        width: `${r.survivalPct}%`,
                        background: r.survivalPct >= 80 ? '#34d399' : r.survivalPct >= 50 ? '#f59e0b' : '#f43f5e',
                      }}
                    />
                  </div>
                  <span className="font-mono-tab w-14 text-right text-[#f2f4f8] font-bold">{r.survivalPct}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="flex flex-col gap-2 md:hidden">
            {results.map((r) => (
              <div key={r.configId} className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px] p-2.5 text-[11.5px]">
                <div className="flex justify-between font-semibold text-[#f2f4f8]">
                  <span>{r.label}</span>
                  <span className="font-mono-tab text-[#4ade80]">{r.survivalPct}% surv</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 mt-1.5 font-mono-tab text-[10.5px] text-[#b6c2d4]">
                  <div>Finish: {r.completionPct}%</div>
                  <div>Speed: {r.avgSpeedKmh} km/h</div>
                  <div>Min Gap: {r.avgMinTtc} s</div>
                  <div>Jerk: {r.avgJerk} m/s³</div>
                  <div>Stops: {r.excessiveStopPct}%</div>
                  <div>Shield: {r.totalShieldOverrides} hits</div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Comparison Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px] min-w-[680px]">
              <thead>
                <tr className="border-b border-[rgba(180,194,214,0.2)] text-[#8e9cb2] font-mono-tab text-[10px] uppercase">
                  <th className="py-1.5 pr-2">Build</th>
                  <th className="py-1.5 px-2">Survival %</th>
                  <th className="py-1.5 px-2">Finished %</th>
                  <th className="py-1.5 px-2">Avg Speed (km/h)</th>
                  <th className="py-1.5 px-2">Min Gap (s)</th>
                  <th className="py-1.5 px-2">Avg Jerk (m/s³)</th>
                  <th className="py-1.5 px-2">Stops %</th>
                  <th className="py-1.5 pl-2">Failures</th>
                </tr>
              </thead>
              <tbody className="font-mono-tab">
                {results.map((r) => {
                  const fails = Object.entries(r.failureBreakdown).map(([k, v]) => `${k}(${v})`).join(', ');
                  return (
                    <tr key={r.configId} className="border-b border-[rgba(180,194,214,0.1)]">
                      <td className="py-2 pr-2 font-sans font-semibold text-[#f2f4f8]">{r.label}</td>
                      <td className="py-2 px-2 text-[#4ade80] font-bold">
                        {r.survivalPct}%
                        {r.survivalCi95 && (
                          <span className="block text-[9.5px] font-normal text-[#8e9cb2]">
                            95% CI [{r.survivalCi95.lowPct}–{r.survivalCi95.highPct}%]
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2">{r.completionPct}%</td>
                      <td className="py-2 px-2">{r.avgSpeedKmh}</td>
                      <td className="py-2 px-2">{r.avgMinTtc} s</td>
                      <td className="py-2 px-2">{r.avgJerk}</td>
                      <td className="py-2 px-2">{r.excessiveStopPct}%</td>
                      <td className="py-2 pl-2 font-sans text-[#fda4af]">{fails || 'None'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
