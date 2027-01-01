import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Save, Share2, Download, Upload, Plus, Trash2, Search, Copy, Eye, X, Library } from 'lucide-react';
import { CORRIDOR_LIST, CORRIDORS } from '../core/roadSpline.ts';
import {
  encodeScenarioUrlToken,
  makeDefaultScenario,
  validateCustomScenario,
  type CustomScenario,
} from '../core/scenarioForge.ts';
import {
  CURATED_SCENARIOS,
  type CuratedScenario,
  type ScenarioDifficulty,
  type ScenarioTopic,
} from '../core/scenarioLibrary.ts';
import type { ChaosKind, CorridorId, PerceptionQualityMode, PolicyId, WeatherId } from '../core/types.ts';
import { useAppStore } from '../store/useAppStore.ts';

interface Props {
  onLaunchScenario: (scenario: CustomScenario) => void;
}

const TOPICS: ('All' | ScenarioTopic)[] = ['All', 'Cruising', 'Traffic', 'Weather', 'Sensors', 'Hazards', 'Edge Case'];
const DIFFS: ('All' | ScenarioDifficulty)[] = ['All', 'Beginner', 'Intermediate', 'Hard'];

export function ScenarioForgePanel({ onLaunchScenario }: Props) {
  const savedScenarios = useAppStore((s) => s.customScenarios);
  const saveCustomScenario = useAppStore((s) => s.saveCustomScenario);
  const deleteCustomScenario = useAppStore((s) => s.deleteCustomScenario);

  const [view, setView] = useState<'library' | 'builder'>('library');
  const [query, setQuery] = useState('');
  const [diffFilter, setDiffFilter] = useState<'All' | ScenarioDifficulty>('All');
  const [topicFilter, setTopicFilter] = useState<'All' | ScenarioTopic>('All');
  const [inspectItem, setInspectItem] = useState<CuratedScenario | null>(null);

  const [draft, setDraft] = useState<CustomScenario>(() => makeDefaultScenario());
  const [status, setStatus] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filteredLibrary = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CURATED_SCENARIOS.filter((sc) => {
      if (diffFilter !== 'All' && sc.difficulty !== diffFilter) return false;
      if (topicFilter !== 'All' && sc.topic !== topicFilter) return false;
      if (!q) return true;
      return (
        sc.name.toLowerCase().includes(q) ||
        sc.shortDescription.toLowerCase().includes(q) ||
        sc.learningGoal.toLowerCase().includes(q) ||
        sc.topic.toLowerCase().includes(q)
      );
    });
  }, [query, diffFilter, topicFilter]);

  const handleSave = () => {
    const clean = validateCustomScenario({ ...draft, id: draft.id || `forge-${Date.now()}` });
    if (!clean) {
      setStatus('Scenario failed validation.');
      return;
    }
    saveCustomScenario(clean);
    setStatus(`Saved "${clean.name}" safely on this device.`);
  };

  const handleShareUrl = async (sc: CustomScenario) => {
    const tok = encodeScenarioUrlToken(sc);
    if (!tok) {
      setStatus('Scenario too complex for URL (<1.8 KB cap) — use Export JSON.');
      return;
    }
    const url = `${window.location.origin}/play?forge=${tok}`;
    try {
      await navigator.clipboard.writeText(url);
      setStatus(`Copied Challenge Link for "${sc.name}" (${tok.length} bytes)!`);
    } catch {
      setStatus(`Challenge link ready (${tok.length} bytes).`);
    }
  };

  const handleExportJson = (sc: CustomScenario) => {
    const blob = new Blob([JSON.stringify(sc, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dnf-scenario-${sc.seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Exported "${sc.name}" JSON.`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 1024 * 1024) {
      setStatus('File is too large (max 1 MB).');
      return;
    }
    try {
      const parsed = validateCustomScenario(JSON.parse(await f.text()));
      if (!parsed) {
        setStatus('Invalid scenario JSON schema.');
        return;
      }
      setDraft(parsed);
      setView('builder');
      setStatus(`Loaded "${parsed.name}" into Custom Builder!`);
    } catch {
      setStatus('Could not parse JSON file.');
    }
  };

  const editCopy = (sc: CustomScenario) => {
    setDraft({
      ...sc,
      id: `copy-${Date.now()}`,
      name: `${sc.name} (Copy)`.slice(0, 56),
      hazards: sc.hazards.map((h) => ({ ...h })),
    });
    setView('builder');
    setInspectItem(null);
    setStatus(`Editing a copy of "${sc.name}".`);
  };

  const addHazard = () => {
    if (draft.hazards.length >= 16) return;
    setDraft((prev) => ({
      ...prev,
      hazards: [...prev.hazards, { kind: 'cone', offsetM: 180, lane: 1 }],
    }));
  };

  return (
    <div className="shrink-0 bg-[#0c1017] border-b border-[rgba(180,194,214,0.16)] p-3 sm:p-4 flex flex-col gap-3 max-h-[60vh] overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="dnf-seg">
            <button
              type="button"
              onClick={() => setView('library')}
              className={`dnf-seg-btn ${view === 'library' ? 'active' : ''}`}
            >
              <Library className="w-3.5 h-3.5 inline mr-1" />
              Scenario Library ({CURATED_SCENARIOS.length})
            </button>
            <button
              type="button"
              onClick={() => setView('builder')}
              className={`dnf-seg-btn ${view === 'builder' ? 'active' : ''}`}
            >
              Custom Builder
            </button>
          </div>
          <span className="text-[11.5px] text-[#8e9cb2] hidden sm:inline">
            100% local · Shareable &ldquo;Dare a Friend&rdquo; links
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => fileRef.current?.click()} className="dnf-btn !min-h-[34px] !text-[12px]">
            <Upload className="w-3.5 h-3.5" /> Import JSON
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportJson} />
          {view === 'builder' && (
            <>
              <button type="button" onClick={handleSave} className="dnf-btn dnf-btn-warm !min-h-[34px] !text-[12px]">
                <Save className="w-3.5 h-3.5" /> Save
              </button>
              <button type="button" onClick={() => void handleShareUrl(draft)} className="dnf-btn !min-h-[34px] !text-[12px]">
                <Share2 className="w-3.5 h-3.5" /> Copy Challenge Link
              </button>
              <button type="button" onClick={() => handleExportJson(draft)} className="dnf-btn !min-h-[34px] !text-[12px]">
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
              <button type="button" onClick={() => onLaunchScenario(draft)} className="dnf-btn dnf-btn-primary !min-h-[34px] !text-[12px]">
                <Play className="w-3.5 h-3.5 fill-current" /> Run Road
              </button>
            </>
          )}
        </div>
      </div>

      {status && <div className="font-mono-tab text-[11px] text-[#4ade80]">{status}</div>}

      {/* ==================== BUILT-IN SCENARIO LIBRARY ==================== */}
      {view === 'library' && (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#8e9cb2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 12 driving scenarios…"
                className="w-full pl-8 pr-3 py-1.5 min-h-[36px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
                aria-label="Search scenarios"
              />
            </label>
            <select
              value={diffFilter}
              onChange={(e) => setDiffFilter(e.target.value as 'All' | ScenarioDifficulty)}
              className="px-2.5 py-1.5 min-h-[36px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
              aria-label="Filter by difficulty"
            >
              {DIFFS.map((d) => (
                <option key={d} value={d}>{d === 'All' ? 'All Levels' : d}</option>
              ))}
            </select>
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value as 'All' | ScenarioTopic)}
              className="px-2.5 py-1.5 min-h-[36px] bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
              aria-label="Filter by topic"
            >
              {TOPICS.map((t) => (
                <option key={t} value={t}>{t === 'All' ? 'All Topics' : t}</option>
              ))}
            </select>
          </div>

          {inspectItem && (
            <div className="bg-[#121822] border border-[#38bdf8]/45 rounded-[8px] p-3 flex flex-col gap-2 text-[12px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-tab text-[10px] uppercase text-[#7dd3fc]">Inspect Setup · Seed #{inspectItem.seed}</span>
                  <h4 className="font-display text-[15px] font-bold m-0 text-[#f2f4f8]">{inspectItem.name}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectItem(null)}
                  className="bg-transparent border-0 text-[#8e9cb2] hover:text-[#f2f4f8] cursor-pointer p-1"
                  aria-label="Close setup preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 text-[#dbe6f5]">
                <div><strong className="text-[#f5b982]">Learning Goal:</strong> {inspectItem.learningGoal}</div>
                <div><strong className="text-[#34d399]">Expected Safe Drive:</strong> {inspectItem.expectedSafeBehaviour}</div>
                <div><strong>Traffic:</strong> {inspectItem.trafficSummary}</div>
                <div><strong>Hazards:</strong> {inspectItem.hazardDetails}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button type="button" onClick={() => onLaunchScenario(inspectItem)} className="dnf-btn dnf-btn-primary !min-h-[34px] !text-[12px]">
                  <Play className="w-3.5 h-3.5 fill-current" /> Launch in Proving Ground
                </button>
                <button type="button" onClick={() => editCopy(inspectItem)} className="dnf-btn !min-h-[34px] !text-[12px]">
                  <Copy className="w-3.5 h-3.5" /> Edit a Copy
                </button>
                <Link
                  to={`/academy/module-${inspectItem.suggestedUnitId.split('.')[0]}?unit=${inspectItem.suggestedUnitId}`}
                  className="dnf-btn dnf-btn-warm !min-h-[34px] !text-[12px]"
                >
                  Open Unit {inspectItem.suggestedUnitId} →
                </Link>
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredLibrary.map((sc) => {
              const badgeColor =
                sc.difficulty === 'Beginner'
                  ? '#34d399'
                  : sc.difficulty === 'Intermediate'
                    ? '#f59e0b'
                    : '#f43f5e';
              return (
                <div
                  key={sc.id}
                  className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[7px] p-3 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-tab text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] border"
                        style={{ color: badgeColor, borderColor: `${badgeColor}55`, background: `${badgeColor}14` }}
                      >
                        {sc.difficulty}
                      </span>
                      <span className="font-mono-tab text-[10px] text-[#8e9cb2]">{sc.topic} · {sc.weather}</span>
                    </div>
                    <div className="font-semibold text-[13.5px] text-[#f2f4f8] leading-snug mt-0.5">
                      {sc.name}
                    </div>
                    <p className="text-[11.5px] text-[#b6c2d4] m-0 leading-snug">
                      {sc.shortDescription}
                    </p>
                    <div className="font-mono-tab text-[10px] text-[#8e9cb2] pt-0.5">
                      {CORRIDORS[sc.corridorId].name} · {sc.hazards.length} hazard{sc.hazards.length === 1 ? '' : 's'} · #{sc.seed}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[rgba(180,194,214,0.08)]">
                    <button
                      type="button"
                      onClick={() => onLaunchScenario(sc)}
                      className="dnf-btn dnf-btn-cyan flex-1 !min-h-[34px] !py-1 !px-2 !text-[11.5px]"
                    >
                      <Play className="w-3 h-3 fill-current" /> Launch
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectItem(sc)}
                      className="dnf-btn !min-h-[34px] !py-1 !px-2 !text-[11.5px]"
                      aria-label={`Inspect ${sc.name}`}
                      title="Inspect Setup"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => editCopy(sc)}
                      className="dnf-btn !min-h-[34px] !py-1 !px-2 !text-[11.5px]"
                      aria-label={`Edit copy of ${sc.name}`}
                      title="Edit a Copy"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareUrl(sc)}
                      className="dnf-btn !min-h-[34px] !py-1 !px-2 !text-[11.5px]"
                      aria-label={`Copy challenge link for ${sc.name}`}
                      title="Copy Challenge Link"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredLibrary.length === 0 && (
              <div className="col-span-full text-[12.5px] text-[#8e9cb2] py-4 text-center">
                No scenarios match your filter — try clearing search or choosing &ldquo;All Levels&rdquo;.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== CUSTOM SCENARIO BUILDER ==================== */}
      {view === 'builder' && (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[12px]">
            <label className="block">
              <span className="text-[#8e9cb2] block mb-0.5">Name</span>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8]"
              />
            </label>
            <label className="block">
              <span className="text-[#8e9cb2] block mb-0.5">Corridor</span>
              <select
                value={draft.corridorId}
                onChange={(e) => setDraft({ ...draft, corridorId: e.target.value as CorridorId })}
                className="w-full px-2.5 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8]"
              >
                {CORRIDOR_LIST.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[#8e9cb2] block mb-0.5">Weather</span>
              <select
                value={draft.weather}
                onChange={(e) => setDraft({ ...draft, weather: e.target.value as WeatherId })}
                className="w-full px-2.5 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8]"
              >
                <option value="dry">Dry</option>
                <option value="wet">Wet</option>
                <option value="fog">Fog</option>
                <option value="monsoon">Monsoon</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[#8e9cb2] block mb-0.5">Sensor Quality</span>
              <select
                value={draft.perceptionMode}
                onChange={(e) => setDraft({ ...draft, perceptionMode: e.target.value as PerceptionQualityMode })}
                className="w-full px-2.5 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8]"
              >
                <option value="ground-truth">Clean Ideal Sensors</option>
                <option value="raw-noisy">Raw Noisy Sensors</option>
                <option value="fused-kalman">Fused Kalman Filter</option>
                <option value="degraded">Degraded (Camera Glare)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[#8e9cb2] block mb-0.5">Driver Approach</span>
              <select
                value={draft.policy}
                onChange={(e) => setDraft({ ...draft, policy: e.target.value as PolicyId })}
                className="w-full px-2.5 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8]"
              >
                <option value="math">Atlas · Rule-Based</option>
                <option value="neat">Darwin · NEAT</option>
                <option value="clone">Echo · Behaviour Cloning</option>
                <option value="rl">Nova · PPO</option>
                <option value="manual">Manual Control</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[#8e9cb2] block mb-0.5">Target Speed: {draft.targetSpeedKmh} km/h</span>
              <input
                type="range"
                className="dnf-dial"
                min={35}
                max={120}
                step={5}
                value={draft.targetSpeedKmh}
                onChange={(e) => setDraft({ ...draft, targetSpeedKmh: Number(e.target.value) })}
              />
            </label>
            <label className="block">
              <span className="text-[#8e9cb2] block mb-0.5">Traffic: {draft.trafficCount} cars</span>
              <input
                type="range"
                className="dnf-dial"
                min={4}
                max={32}
                step={2}
                value={draft.trafficCount}
                onChange={(e) => setDraft({ ...draft, trafficCount: Number(e.target.value) })}
              />
            </label>
            <label className="block">
              <span className="text-[#8e9cb2] block mb-0.5">Seed</span>
              <input
                type="number"
                value={draft.seed}
                onChange={(e) => setDraft({ ...draft, seed: Number(e.target.value) || 1 })}
                className="w-full px-2.5 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8] font-mono-tab"
              />
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tab text-[10px] uppercase text-[#f5b982]">
                Placed Hazards ({draft.hazards.length})
              </span>
              <button type="button" onClick={addHazard} className="dnf-btn !min-h-[28px] !py-0.5 !px-2 !text-[11px]">
                <Plus className="w-3 h-3" /> Add Hazard
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {draft.hazards.map((hz, i) => (
                <div key={i} className="flex items-center gap-1 bg-[#090d13] border border-[rgba(180,194,214,0.18)] rounded-[5px] px-2 py-1 text-[11px]">
                  <select
                    value={hz.kind}
                    onChange={(e) => {
                      const next = [...draft.hazards];
                      next[i] = { ...hz, kind: e.target.value as ChaosKind };
                      setDraft({ ...draft, hazards: next });
                    }}
                    className="bg-transparent text-[#f2f4f8] border-0 text-[11px]"
                  >
                    <option value="stalled-car">Stalled Truck</option>
                    <option value="auto-cutin">Cut-In Auto</option>
                    <option value="wrong-way">Wrong-Way Scooter</option>
                    <option value="puddle">Wet Puddle</option>
                    <option value="cone">Cone</option>
                  </select>
                  <input
                    type="number"
                    value={hz.offsetM}
                    onChange={(e) => {
                      const next = [...draft.hazards];
                      next[i] = { ...hz, offsetM: Number(e.target.value) || 60 };
                      setDraft({ ...draft, hazards: next });
                    }}
                    className="w-12 bg-[#121822] text-[#f2f4f8] border-0 rounded px-1 font-mono-tab text-[10.5px]"
                    title="Distance (m)"
                  />
                  <span className="text-[#8e9cb2]">m L{hz.lane + 1}</span>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, hazards: draft.hazards.filter((_, idx) => idx !== i) })}
                    className="bg-transparent border-0 text-[#fda4af] cursor-pointer p-0.5"
                    aria-label="Remove hazard"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {savedScenarios.length > 0 && (
            <div className="flex flex-wrap gap-1.5 items-center pt-2 border-t border-[rgba(180,194,214,0.12)]">
              <span className="font-mono-tab text-[10px] uppercase text-[#8e9cb2]">Saved:</span>
              {savedScenarios.map((sc) => (
                <span key={sc.id} className="inline-flex items-center gap-1 bg-[#121822] border border-[rgba(180,194,214,0.2)] rounded-[5px] px-2 py-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setDraft(sc)}
                    className="bg-transparent border-0 text-[#7dd3fc] cursor-pointer"
                  >
                    {sc.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCustomScenario(sc.id)}
                    className="bg-transparent border-0 text-[#fda4af] cursor-pointer px-0.5"
                    aria-label={`Delete scenario ${sc.name}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
