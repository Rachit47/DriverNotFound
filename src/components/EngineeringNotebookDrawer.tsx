import { useEffect, useState } from 'react';
import { X, NotebookPen, Trash2, GitCompare } from 'lucide-react';
import { useAppStore } from '../store/useAppStore.ts';

export function EngineeringNotebookDrawer() {
  const open = useAppStore((s) => s.notebookOpen);
  const prefill = useAppStore((s) => s.notebookPrefill);
  const closeNotebook = useAppStore((s) => s.closeNotebook);
  const entries = useAppStore((s) => s.notebookEntries);
  const addEntry = useAppStore((s) => s.addNotebookEntry);
  const deleteEntry = useAppStore((s) => s.deleteNotebookEntry);

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('Perception / Safety');
  const [linkedUnitId, setLinkedUnitId] = useState('1.3');
  const [hypothesis, setHypothesis] = useState('');
  const [seed, setSeed] = useState(404100);
  const [policy, setPolicy] = useState('math');
  const [settingsSummary, setSettingsSummary] = useState('');
  const [observation, setObservation] = useState('');
  const [conclusion, setConclusion] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !prefill) return;
    if (prefill.title) setTitle(prefill.title);
    if (prefill.topic) setTopic(prefill.topic);
    if (prefill.linkedUnitId) setLinkedUnitId(prefill.linkedUnitId);
    if (prefill.seed !== undefined) setSeed(prefill.seed);
    if (prefill.policy) setPolicy(prefill.policy);
    if (prefill.settingsSummary) setSettingsSummary(prefill.settingsSummary);
    if (prefill.observation) setObservation(prefill.observation);
  }, [open, prefill]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNotebook();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, closeNotebook]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addEntry({
      id: `nb-${Date.now()}`,
      title: title.trim().slice(0, 80),
      topic: topic.trim().slice(0, 48),
      linkedUnitId: linkedUnitId.trim().slice(0, 12),
      hypothesis: hypothesis.trim().slice(0, 300),
      seed,
      policy,
      settingsSummary: settingsSummary.trim().slice(0, 200),
      observation: observation.trim().slice(0, 400),
      conclusion: conclusion.trim().slice(0, 300),
      createdAt: new Date().toISOString(),
    });
    setTitle('');
    setHypothesis('');
    setObservation('');
    setConclusion('');
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const cmpA = entries.find((x) => x.id === compareIds[0]);
  const cmpB = entries.find((x) => x.id === compareIds[1]);

  return (
    <div
      className="fixed inset-0 z-[128] bg-black/70 backdrop-blur-[2px] flex justify-end"
      onClick={closeNotebook}
      role="dialog"
      aria-modal="true"
      aria-label="Engineering Notebook"
    >
      <div
        className="w-full max-w-[460px] h-full max-h-[100dvh] bg-[#0c1017] border-l border-[rgba(180,194,214,0.22)] flex flex-col shadow-2xl overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-[#090d13] border-b border-[rgba(180,194,214,0.14)] flex items-center justify-between gap-2 pt-safe">
          <div className="flex items-center gap-2 font-display font-bold text-[16px]">
            <NotebookPen className="w-4 h-4 text-[#d98a4a]" />
            Engineering Notebook ({entries.length})
          </div>
          <button
            type="button"
            onClick={closeNotebook}
            className="dnf-btn !min-h-[44px] !w-[44px] !p-0 sm:!min-h-[34px] sm:!w-[34px]"
            aria-label="Close Engineering Notebook"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-safe flex flex-col gap-4">
          <form onSubmit={handleSave} className="workshop-card p-3.5 flex flex-col gap-2.5">
            <div className="font-mono-tab text-[10.5px] text-[#f5b982] uppercase font-bold">
              Log New Experiment (Saved safely on this device + .dnf backup)
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Experiment title (e.g. Monsoon Kalman vs Noisy)"
              required
              className="w-full px-3 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.22)] rounded-[5px] text-[13px] text-[#f2f4f8]"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Topic"
                className="px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8] text-[11px]"
              />
              <input
                value={policy}
                onChange={(e) => setPolicy(e.target.value)}
                placeholder="Policy"
                className="px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8] font-mono-tab text-[11px]"
              />
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 0)}
                placeholder="Seed"
                className="px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8] font-mono-tab text-[11px]"
              />
              <input
                value={linkedUnitId}
                onChange={(e) => setLinkedUnitId(e.target.value)}
                placeholder="Unit (e.g. 2.4)"
                className="px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[#f2f4f8] font-mono-tab text-[11px]"
              />
            </div>
            <input
              value={settingsSummary}
              onChange={(e) => setSettingsSummary(e.target.value)}
              placeholder="Settings summary (weather, speed, perception mode...)"
              className="w-full px-3 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
            />
            <textarea
              rows={2}
              value={hypothesis}
              onChange={(e) => setHypothesis(e.target.value)}
              placeholder="Hypothesis — what did you expect to happen?"
              className="w-full px-3 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
            />
            <textarea
              rows={2}
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
              placeholder="Observation — real measured distance, TTC, jerk, crash cause..."
              className="w-full px-3 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
            />
            <textarea
              rows={2}
              value={conclusion}
              onChange={(e) => setConclusion(e.target.value)}
              placeholder="Conclusion — what would you change next?"
              className="w-full px-3 py-1.5 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] text-[12px] text-[#f2f4f8]"
            />
            <button type="submit" className="dnf-btn dnf-btn-warm w-full">
              Save Experiment Entry
            </button>
          </form>

          {/* Side-by-Side 2-Experiment Comparison */}
          {cmpA && cmpB && (
            <div className="bg-[#090d13] border border-[#38bdf8]/45 rounded-[7px] p-3 flex flex-col gap-2">
              <div className="font-mono-tab text-[10px] text-[#7dd3fc] uppercase font-bold flex items-center gap-1.5">
                <GitCompare className="w-3.5 h-3.5" /> Side-by-Side Comparison
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                {[cmpA, cmpB].map((x) => (
                  <div key={x.id} className="bg-[#121822] rounded-[5px] p-2 border border-[rgba(180,194,214,0.14)]">
                    <div className="font-semibold text-[#f2f4f8] truncate">{x.title}</div>
                    <div className="font-mono-tab text-[10px] text-[#d98a4a] mt-0.5">
                      {x.policy} · #{x.seed} · U{x.linkedUnitId}
                    </div>
                    <div className="text-[#b6c2d4] mt-1 leading-snug">{x.observation || '—'}</div>
                    <div className="text-[#6ee7b7] mt-1 leading-snug">{x.conclusion || ''}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Saved Entries */}
          <div className="flex flex-col gap-2">
            <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">
              Saved Experiments (Pick any 2 to compare)
            </div>
            {entries.length === 0 ? (
              <div className="text-[12.5px] text-[#8e9cb2] bg-[#121822] rounded-[6px] p-3">
                No experiments logged yet. Click &ldquo;Log Experiment&rdquo; after any run or debrief!
              </div>
            ) : (
              entries.map((entry) => {
                const picked = compareIds.includes(entry.id);
                return (
                  <div
                    key={entry.id}
                    className={`bg-[#121822] border rounded-[6px] p-3 flex flex-col gap-1 ${
                      picked ? 'border-[#38bdf8]' : 'border-[rgba(180,194,214,0.14)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#f2f4f8] truncate">{entry.title}</div>
                        <div className="font-mono-tab text-[10px] text-[#8e9cb2]">
                          {entry.policy} · Seed #{entry.seed} · Unit {entry.linkedUnitId}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleCompare(entry.id)}
                          className={`px-2 py-1 rounded-[4px] border text-[10px] font-mono-tab cursor-pointer ${
                            picked ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#7dd3fc]' : 'bg-[#090d13] border-[rgba(180,194,214,0.2)] text-[#b6c2d4]'
                          }`}
                        >
                          {picked ? 'Selected' : 'Compare'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCompareIds((prev) => prev.filter((x) => x !== entry.id));
                            deleteEntry(entry.id);
                          }}
                          className="p-2 rounded-[4px] bg-transparent border-0 text-[#fda4af] cursor-pointer"
                          aria-label={`Delete note ${entry.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {entry.observation && (
                      <p className="text-[12px] text-[#dbe6f5] m-0 leading-snug">{entry.observation}</p>
                    )}
                    {entry.conclusion && (
                      <p className="text-[11.5px] text-[#6ee7b7] m-0 leading-snug">→ {entry.conclusion}</p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
