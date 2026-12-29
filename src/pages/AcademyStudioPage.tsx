import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Check, ArrowLeft, ArrowRight, Download, Copy, ShieldCheck } from 'lucide-react';
import { ALL_MODULES, getModuleBySlug } from '../academy/curriculum.ts';
import { BenchCanvas, type BenchTelemetry } from '../academy/BenchCanvas.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { audioEngine } from '../audio/audioEngine.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { decodePassport, encodePassport } from '../storage/localVault.ts';
import { downloadLicencePng } from '../utils/licenceCard.ts';

const BEATS = ['1. Incident', '2. Flow', '3. Bench', '4. Math', '5. Check'];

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
  const [beat, setBeat] = useState(2); // Start on Discovery Bench / interactive feel, switch freely
  const [params, setParams] = useState<Record<string, number>>({});
  const [telemetry, setTelemetry] = useState<BenchTelemetry>({ items: [], goalsHit: [] });
  const [discoveredIds, setDiscoveredIds] = useState<Set<string>>(new Set());
  const [selectedAns, setSelectedAns] = useState<number | null>(null);
  const [passportMsg, setPassportMsg] = useState('');
  const [passportInput, setPassportInput] = useState('');
  const [showPassport, setShowPassport] = useState(searchParams.get('tab') === 'passport');

  const unit = mod.units[Math.min(mod.units.length - 1, Math.max(0, unitIdx))];

  // Reset bench controls whenever unit changes
  useEffect(() => {
    const defaults: Record<string, number> = {};
    unit.controls.forEach((c) => (defaults[c.id] = c.defaultValue));
    setParams(defaults);
    setDiscoveredIds(new Set());
    setSelectedAns(null);
  }, [unit.id]);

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
    audioEngine.playClick();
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
        if (added) audioEngine.playRelayLock();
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

  const handleCheckAnswer = (idx: number) => {
    setSelectedAns(idx);
    if (idx === unit.clearanceCorrectIdx) {
      markUnitDone(unit.id);
    }
  };

  const goNextUnit = () => {
    if (unitIdx < mod.units.length - 1) {
      const next = mod.units[unitIdx + 1];
      setUnitIdx(unitIdx + 1);
      setSearchParams({ unit: next.id });
    }
  };

  const nextModule = ALL_MODULES.find((m) => m.num === mod.num + 1);

  return (
    <div className="dnf-studio-shell bg-[#05080d] text-[#eef3fa]">
      <TopBar subtitle={`Module ${mod.num} · ${mod.worldLabel}`} />

      {/* 7-Unit Strip */}
      <div className="bg-[#0c131f] border-b border-[rgba(148,163,184,0.16)] flex items-center justify-between gap-2 px-3 py-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-1 shrink-0">
          {mod.units.map((u, idx) => {
            const done = completedUnits.includes(u.id);
            const active = idx === unitIdx;
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setUnitIdx(idx);
                  setSearchParams({ unit: u.id });
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[32px] rounded-[2px] border text-[11.5px] whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#121c2d] text-[#eef3fa]'
                    : 'bg-transparent text-[#9fb0c7] border-transparent hover:bg-white/[0.04]'
                }`}
                style={active ? { borderColor: mod.accent } : undefined}
              >
                <span className="font-mono-tab text-[10px] font-bold" style={{ color: mod.accent }}>
                  {u.id}
                </span>
                <span className="hidden sm:inline">{u.shortTitle}</span>
                {done && <Check className="w-3 h-3 text-[#34d399]" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-tab text-[10px] text-[#34d399] px-2 py-1 bg-[#070b12] border border-[rgba(148,163,184,0.18)] rounded-[2px]">
            M{mod.num}: {modDoneCount}/7
          </span>
          <button
            type="button"
            onClick={() => setShowPassport((v) => !v)}
            className="font-mono-tab text-[10px] px-2 py-1 bg-[#070b12] border border-[rgba(148,163,184,0.28)] rounded-[2px] text-[#eef3fa] cursor-pointer"
          >
            Passport
          </button>
        </div>
      </div>

      {/* Main Split Workspace (Desktop 62/38 ↔ Mobile Stack) */}
      <div className="dnf-studio-workspace">
        {/* Left Live Interactive Stage */}
        <section className="flex flex-col min-h-0 bg-[#080d15] border-r border-[rgba(148,163,184,0.14)] p-3 sm:p-4 gap-3 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="font-mono-tab text-[10px] font-bold px-2 py-0.5 rounded-[2px] border"
                style={{ color: mod.accent, borderColor: `${mod.accent}66`, background: `${mod.accent}18` }}
              >
                UNIT {unit.id}
              </span>
              <span className="font-display font-semibold text-[15px] truncate">{unit.title}</span>
            </div>
            <span className="font-mono-tab text-[10px] text-[#fcd34d] px-2 py-0.5 border border-[#f59e0b]/40 bg-[#f59e0b]/10 rounded-[2px] whitespace-nowrap">
              {unit.city}
            </span>
          </div>

          <div className="relative h-[280px] sm:h-[340px] lg:flex-1 lg:min-h-[300px] bg-[#070b12] border border-[rgba(148,163,184,0.28)] rounded-[4px] overflow-hidden">
            <BenchCanvas
              unit={unit}
              params={params}
              onParamChange={handleParamChange}
              onTelemetry={handleTelemetry}
            />
          </div>

          {/* 2x2 Mobile / 4-col Desktop Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                className="bg-[#0c131f] border border-[rgba(148,163,184,0.16)] rounded-[2px] px-2.5 py-2"
              >
                <div className="font-mono-tab text-[8.5px] uppercase tracking-[0.06em] text-[#64748b]">
                  {it.k}
                </div>
                <div
                  className="font-mono-tab text-[13.5px] font-bold mt-0.5 truncate"
                  style={{ color: it.c ?? '#eef3fa' }}
                >
                  {it.v}
                </div>
              </div>
            ))}
          </div>

          {/* Machined Interactive Bench Dials */}
          <div className="bg-[#0c131f] border border-[rgba(148,163,184,0.18)] rounded-[4px] p-3 flex flex-wrap gap-3">
            {unit.controls.map((c) => {
              const val = params[c.id] ?? c.defaultValue;
              return (
                <label key={c.id} className="flex-1 min-w-[150px] block">
                  <div className="flex items-center justify-between font-mono-tab text-[10px] text-[#9fb0c7] mb-0.5">
                    <span>{c.label}</span>
                    <strong className="text-[#eef3fa]">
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
                </label>
              );
            })}
          </div>

          {/* Unit 5.7 PNG Licence Certificate Card */}
          {unit.id === '5.7' && (
            <div className="reticle p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-[200px] flex-1">
                <div className="font-mono-tab text-[10px] text-[#34d399] uppercase flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Client-Side Licence Certificate
                </div>
                <input
                  type="text"
                  value={learnerName}
                  onChange={(e) => setLearnerName(e.target.value)}
                  placeholder="Enter your name"
                  className="mt-2 w-full max-w-xs px-3 py-2 bg-[#070b12] border border-[rgba(148,163,184,0.28)] rounded-[2px] text-[#eef3fa] text-[13px]"
                />
              </div>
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
            </div>
          )}
        </section>

        {/* Right Professor Easimov 5-Beat Guided Workbench */}
        <aside className="flex flex-col min-h-0 bg-[#0c131f] pb-16 lg:pb-0">
          <div className="grid grid-cols-5 gap-1 p-2 bg-[#070b12] border-b border-[rgba(148,163,184,0.16)]">
            {BEATS.map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setBeat(idx)}
                className={`py-1.5 px-1 rounded-[2px] border font-mono-tab text-[9.5px] cursor-pointer text-center truncate ${
                  beat === idx
                    ? 'text-[#eef3fa] font-bold'
                    : 'text-[#64748b] border-[rgba(148,163,184,0.14)] hover:text-[#eef3fa]'
                }`}
                style={
                  beat === idx
                    ? { background: `${mod.accent}22`, borderColor: `${mod.accent}99`, color: mod.accent }
                    : undefined
                }
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5">
            <div>
              <h2 className="font-display text-[20px] font-bold leading-tight tracking-[-0.02em]">
                {unit.title}
              </h2>
              <div className="font-mono-tab text-[10px] text-[#64748b] mt-1 flex items-center flex-wrap gap-1.5">
                <span>Module {mod.num} · ~{unit.durationMin} min · {unit.city}</span>
                {unit.linkedTerms.map((tid) => (
                  <TermBadge key={tid} termId={tid} />
                ))}
              </div>
            </div>

            {showPassport ? (
              <div className="bg-[#070b12] border border-[rgba(148,163,184,0.24)] rounded-[4px] p-3.5 flex flex-col gap-3">
                <div className="font-mono-tab text-[10.5px] text-[#34d399] uppercase font-bold">
                  Progress Passport (Zero-Login Local Sync)
                </div>
                <p className="text-[12.5px] text-[#9fb0c7] m-0">
                  All {completedUnits.length}/35 units &amp; {totalStars}/30 mission stars persist locally in IndexedDB. Copy this token to back up or move browsers.
                </p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={passportCode}
                    className="flex-1 min-w-0 px-2.5 py-2 bg-[#0c131f] border border-[rgba(148,163,184,0.22)] rounded-[2px] font-mono-tab text-[10px] text-[#eef3fa]"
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
                    className="flex-1 min-w-0 px-2.5 py-2 bg-[#0c131f] border border-[rgba(148,163,184,0.22)] rounded-[2px] font-mono-tab text-[10px] text-[#eef3fa]"
                  />
                  <button type="button" onClick={handleImportPassport} className="dnf-btn dnf-btn-emerald">
                    Import
                  </button>
                </div>
                {passportMsg && <div className="font-mono-tab text-[10.5px] text-[#34d399]">{passportMsg}</div>}
                <button
                  type="button"
                  onClick={() => setShowPassport(false)}
                  className="dnf-btn self-start"
                >
                  Close Passport
                </button>
              </div>
            ) : (
              <>
                {/* Beat Content */}
                {beat === 0 && (
                  <div className="bg-[#070b12] border border-[rgba(148,163,184,0.16)] border-l-[3px] border-l-[#f59e0b] p-3.5 rounded-[2px]">
                    <div className="font-mono-tab text-[9.5px] text-[#f59e0b] font-bold mb-1.5">
                      INCIDENT REPORT · {unit.city.toUpperCase()}
                    </div>
                    <p className="text-[13px] text-[#dbe6f5] leading-relaxed m-0">{unit.incident}</p>
                  </div>
                )}

                {beat === 1 && (
                  <div className="bg-[#070b12] border border-[rgba(148,163,184,0.16)] p-3.5 rounded-[2px]">
                    <div className="font-mono-tab text-[9.5px] text-[#64748b] uppercase mb-2.5">
                      CORE MECHANIC FLOWCHART
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {unit.flowNodes.map((fn, idx) => (
                        <div key={fn} className="flex items-center gap-1.5">
                          <span
                            className="px-2.5 py-2 rounded-[2px] border font-mono-tab text-[10.5px] text-[#eef3fa] bg-[#0c131f]"
                            style={{ borderColor: idx === unit.flowNodes.length - 1 ? mod.accent : 'rgba(148,163,184,0.28)' }}
                          >
                            {fn}
                          </span>
                          {idx < unit.flowNodes.length - 1 && (
                            <span className="font-mono-tab text-[#64748b]">→</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Always show Professor Easimov prompt on beats 0..3 */}
                {beat <= 2 && (
                  <div
                    className="bg-[#070b12] border border-[rgba(148,163,184,0.16)] border-l-[3px] p-3.5 rounded-[2px]"
                    style={{ borderLeftColor: mod.accent }}
                  >
                    <div className="font-mono-tab text-[9.5px] font-bold mb-1" style={{ color: mod.accent }}>
                      PROFESSOR EASIMOV · UNIT 404
                    </div>
                    <p className="text-[13px] text-[#dbe6f5] leading-relaxed m-0">{unit.profVoice}</p>
                  </div>
                )}

                {/* Discovery Goals Checklist */}
                <div className="flex flex-col gap-2">
                  <div className="font-mono-tab text-[9.5px] text-[#64748b] uppercase tracking-[0.06em]">
                    Discovery Objectives ({discoveredIds.size}/{unit.goals.length})
                  </div>
                  {unit.goals.map((g) => {
                    const hit = discoveredIds.has(g.id);
                    return (
                      <div
                        key={g.id}
                        className={`flex items-start gap-2.5 p-2.5 rounded-[2px] border text-[12px] ${
                          hit
                            ? 'border-[#34d399]/55 bg-[#34d399]/10 text-[#a7f3d0]'
                            : 'border-[rgba(148,163,184,0.16)] bg-[#070b12] text-[#9fb0c7]'
                        }`}
                      >
                        <span className="font-mono-tab font-bold shrink-0">
                          {hit ? '✓' : '○'}
                        </span>
                        <span>{g.text}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Exact Math Card (Beat 3 or expandable) */}
                {beat === 3 && (
                  <div className="bg-[#070b12] border border-[rgba(148,163,184,0.24)] p-3.5 rounded-[2px]">
                    <div className="font-mono-tab text-[9.5px] uppercase mb-1.5" style={{ color: mod.accent }}>
                      {unit.mathTitle}
                    </div>
                    <div className="font-mono-tab text-[12.5px] text-[#eef3fa] bg-[#0c131f] border border-[rgba(148,163,184,0.18)] p-2.5 rounded-[2px] mb-2 overflow-x-auto">
                      {unit.mathFormula}
                    </div>
                    <p className="text-[12.5px] text-[#9fb0c7] leading-relaxed m-0">
                      {unit.mathExplanation}
                    </p>
                  </div>
                )}

                {/* Clearance Check Quiz (Beat 4) */}
                {beat === 4 && (
                  <div className="bg-[#070b12] border border-[rgba(148,163,184,0.24)] p-3.5 rounded-[2px] flex flex-col gap-2.5">
                    <div className="font-mono-tab text-[9.5px] text-[#34d399] uppercase font-bold">
                      CLEARANCE CHECK · UNLOCK UNIT {unit.id}
                    </div>
                    <div className="text-[13px] font-medium text-[#eef3fa]">
                      {unit.clearanceQuestion}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {unit.clearanceOptions.map((opt, idx) => {
                        const isPicked = selectedAns === idx;
                        const isCorrect = idx === unit.clearanceCorrectIdx;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleCheckAnswer(idx)}
                            className={`text-left px-3 py-2.5 min-h-[40px] rounded-[2px] border text-[12.5px] cursor-pointer transition-colors ${
                              isPicked
                                ? isCorrect
                                  ? 'bg-[#34d399]/18 border-[#34d399] text-[#a7f3d0]'
                                  : 'bg-[#f43f5e]/18 border-[#f43f5e] text-[#fda4af]'
                                : 'bg-[#0c131f] border-[rgba(148,163,184,0.22)] text-[#dbe6f5] hover:border-[rgba(148,163,184,0.48)]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {selectedAns !== null && (
                      <div
                        className={`font-mono-tab text-[11px] ${
                          selectedAns === unit.clearanceCorrectIdx ? 'text-[#34d399]' : 'text-[#f43f5e]'
                        }`}
                      >
                        {selectedAns === unit.clearanceCorrectIdx
                          ? `Verified! Unit ${unit.id} unlocked on Unit 404’s Autonomy Stack.`
                          : 'Close — tweak the bench dial and try another answer.'}
                      </div>
                    )}
                  </div>
                )}

                {/* Living 5-Layer Autonomy Stack Compact Map */}
                <div className="bg-[#070b12] border border-[rgba(148,163,184,0.14)] rounded-[2px] p-2.5 mt-auto">
                  <div className="font-mono-tab text-[9px] text-[#64748b] uppercase mb-1.5">
                    Living Autonomy Stack ({completedUnits.length}/35 Units)
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {ALL_MODULES.map((m) => {
                      const done = m.units.filter((u) => completedUnits.includes(u.id)).length;
                      return (
                        <Link
                          key={m.slug}
                          to={`/academy/${m.slug}`}
                          className="p-1.5 rounded-[2px] bg-[#0c131f] border border-[rgba(148,163,184,0.18)] text-center no-underline"
                        >
                          <div className="font-mono-tab text-[9.5px] font-bold" style={{ color: m.accent }}>
                            M{m.num}
                          </div>
                          <div className="font-mono-tab text-[9px] text-[#9fb0c7]">{done}/7</div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Sticky Bottom Navigation Bar (Desktop footer & Mobile sticky bar) */}
          <div className="fixed lg:static bottom-0 left-0 right-0 z-50 bg-[#05080d]/95 border-t border-[rgba(148,163,184,0.2)] backdrop-blur-md px-3 py-2 pb-safe flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setBeat((b) => Math.max(0, b - 1))}
              disabled={beat === 0}
              className="dnf-btn"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <span className="font-mono-tab text-[10.5px] text-[#9fb0c7]">
              Beat {beat + 1}/5
            </span>
            {beat < 4 ? (
              <button
                type="button"
                onClick={() => setBeat((b) => Math.min(4, b + 1))}
                className="dnf-btn dnf-btn-cyan"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : unitIdx < mod.units.length - 1 ? (
              <button type="button" onClick={goNextUnit} className="dnf-btn dnf-btn-emerald">
                Next Unit <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : nextModule ? (
              <Link to={`/academy/${nextModule.slug}`} className="dnf-btn dnf-btn-primary">
                Module {nextModule.num} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link to="/play" className="dnf-btn dnf-btn-primary">
                Proving Ground <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
