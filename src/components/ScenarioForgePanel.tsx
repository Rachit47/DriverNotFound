import { useRef, useState } from 'react';
import { Play, Save, Share2, Download, Upload, Plus, Trash2 } from 'lucide-react';
import { CORRIDOR_LIST } from '../core/roadSpline.ts';
import {
  encodeScenarioUrlToken,
  makeDefaultScenario,
  validateCustomScenario,
  type CustomScenario,
} from '../core/scenarioForge.ts';
import type { ChaosKind, CorridorId, PerceptionQualityMode, PolicyId, WeatherId } from '../core/types.ts';
import { useAppStore } from '../store/useAppStore.ts';

interface Props {
  onLaunchScenario: (scenario: CustomScenario) => void;
}

export function ScenarioForgePanel({ onLaunchScenario }: Props) {
  const savedScenarios = useAppStore((s) => s.customScenarios);
  const saveCustomScenario = useAppStore((s) => s.saveCustomScenario);
  const deleteCustomScenario = useAppStore((s) => s.deleteCustomScenario);

  const [draft, setDraft] = useState<CustomScenario>(() => makeDefaultScenario());
  const [status, setStatus] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSave = () => {
    const clean = validateCustomScenario({ ...draft, id: draft.id || `forge-${Date.now()}` });
    if (!clean) {
      setStatus('Scenario failed validation.');
      return;
    }
    saveCustomScenario(clean);
    setStatus(`Saved "${clean.name}" to IndexedDB.`);
  };

  const handleShareUrl = async () => {
    const tok = encodeScenarioUrlToken(draft);
    if (!tok) {
      setStatus('Scenario too complex for URL (<1.8 KB cap) — use Export JSON.');
      return;
    }
    const url = `${window.location.origin}/play?forge=${tok}`;
    try {
      await navigator.clipboard.writeText(url);
      setStatus(`Copied compact share URL (${tok.length} bytes)!`);
    } catch {
      setStatus(`URL token ready (${tok.length} bytes).`);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dnf-scenario-${draft.seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Exported validated scenario JSON.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || f.size > 1024 * 1024) return;
    try {
      const parsed = validateCustomScenario(JSON.parse(await f.text()));
      if (!parsed) {
        setStatus('Invalid scenario JSON schema.');
        return;
      }
      setDraft(parsed);
      setStatus(`Loaded "${parsed.name}"!`);
    } catch {
      setStatus('Could not parse JSON file.');
    }
  };

  const addHazard = () => {
    if (draft.hazards.length >= 16) return;
    setDraft((prev) => ({
      ...prev,
      hazards: [...prev.hazards, { kind: 'cone', offsetM: 180, lane: 1 }],
    }));
  };

  return (
    <div className="shrink-0 bg-[#0c1017] border-b border-[rgba(180,194,214,0.16)] p-3 sm:p-4 flex flex-col gap-3 max-h-[46vh] overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono-tab text-[10.5px] uppercase text-[#d98a4a] font-bold">
            Scenario Forge · Build, Save &amp; Share Custom Roads
          </div>
          <p className="text-[12px] text-[#8e9cb2] m-0">
            Zero executable code — strictly schema-validated JSON and compact URL tokens (&lt; 1.8 KB).
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={handleSave} className="dnf-btn dnf-btn-warm !min-h-[34px] !text-[12px]">
            <Save className="w-3.5 h-3.5" /> Save
          </button>
          <button type="button" onClick={handleShareUrl} className="dnf-btn !min-h-[34px] !text-[12px]">
            <Share2 className="w-3.5 h-3.5" /> Copy URL
          </button>
          <button type="button" onClick={handleExportJson} className="dnf-btn !min-h-[34px] !text-[12px]">
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="dnf-btn !min-h-[34px] !text-[12px]">
            <Upload className="w-3.5 h-3.5" /> Import
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportJson} />
          <button type="button" onClick={() => onLaunchScenario(draft)} className="dnf-btn dnf-btn-primary !min-h-[34px] !text-[12px]">
            <Play className="w-3.5 h-3.5 fill-current" /> Run Custom Road
          </button>
        </div>
      </div>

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
            <option value="ground-truth">Perfect Ground Truth</option>
            <option value="raw-noisy">Raw Noisy Sensors</option>
            <option value="fused-kalman">Fused Kalman World Model</option>
            <option value="degraded">Degraded (Camera Glare)</option>
          </select>
        </label>
        <label className="block">
          <span className="text-[#8e9cb2] block mb-0.5">Driver Policy</span>
          <select
            value={draft.policy}
            onChange={(e) => setDraft({ ...draft, policy: e.target.value as PolicyId })}
            className="w-full px-2.5 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8]"
          >
            <option value="math">Math Rules</option>
            <option value="neat">NEAT Brain</option>
            <option value="clone">AI Twin (Clone)</option>
            <option value="rl">Risk Heuristic / PPO</option>
            <option value="manual">Manual Driver</option>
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

      {/* Placed Hazards */}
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
                <option value="auto-cutin">Auto Cut-In</option>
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

      {/* Saved Custom Scenarios */}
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

      {status && <div className="font-mono-tab text-[11px] text-[#4ade80]">{status}</div>}
    </div>
  );
}
