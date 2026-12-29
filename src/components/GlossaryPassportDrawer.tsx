import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Search, BookOpen, Copy, Download, ArrowRight, ShieldCheck } from 'lucide-react';
import { TERM_REGISTRY } from '../ui/termRegistry.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { decodePassport, encodePassport } from '../storage/localVault.ts';
import { downloadLicencePng } from '../utils/licenceCard.ts';
import { audioEngine } from '../audio/audioEngine.ts';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function GlossaryPassportDrawer({ open, onClose }: Props) {
  const [tab, setTab] = useState<'glossary' | 'passport'>('glossary');
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [passportInput, setPassportInput] = useState('');
  const [msg, setMsg] = useState('');

  const store = useAppStore();
  const totalStars = Object.values(store.missionStars).reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(TERM_REGISTRY).filter((e) => {
      if (moduleFilter !== 'all' && !e.unitId.startsWith(`${moduleFilter}.`)) return false;
      if (!q) return true;
      return (
        e.label.toLowerCase().includes(q) ||
        e.plain.toLowerCase().includes(q) ||
        e.unitId.includes(q) ||
        e.unitTitle.toLowerCase().includes(q)
      );
    });
  }, [query, moduleFilter]);

  if (!open) return null;

  const passportCode = encodePassport({
    completedUnits: store.completedUnits,
    missionStars: store.missionStars,
    learnerName: store.learnerName,
    cloneModel: null,
    neatChampion: null,
    dailyBestScore: store.dailyBestScore,
    dailyBestDate: store.dailyBestDate,
    lens: store.lens,
    muted: store.muted,
    updatedAt: new Date().toISOString(),
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(passportCode);
      setMsg('Passport copied to clipboard!');
    } catch {
      setMsg('Select and copy the DNF1 token manually.');
    }
  };

  const handleImport = () => {
    const decoded = decodePassport(passportInput);
    if (!decoded) {
      setMsg('Invalid passport token (must begin with DNF1:).');
      return;
    }
    store.importProgress(decoded);
    setMsg(`Merged ${decoded.completedUnits?.length ?? 0} units cleanly!`);
    setPassportInput('');
  };

  return (
    <div
      className="fixed inset-0 z-[125] bg-black/70 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Glossary and Progress Passport"
    >
      <div
        className="w-full max-w-[430px] h-full bg-[#0c1017] border-l border-[rgba(180,194,214,0.22)] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-[#090d13] border-b border-[rgba(180,194,214,0.14)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display font-bold text-[16px]">
            <BookOpen className="w-4 h-4 text-[#d98a4a]" />
            Glossary &amp; Passport
          </div>
          <button
            type="button"
            onClick={onClose}
            className="dnf-btn !min-h-[34px] !w-[34px] !p-0"
            aria-label="Close Glossary & Passport"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-2 border-b border-[rgba(180,194,214,0.12)]">
          <div className="dnf-seg w-full">
            <button
              type="button"
              onClick={() => setTab('glossary')}
              className={`dnf-seg-btn flex-1 ${tab === 'glossary' ? 'active' : ''}`}
            >
              Search Glossary ({Object.keys(TERM_REGISTRY).length})
            </button>
            <button
              type="button"
              onClick={() => setTab('passport')}
              className={`dnf-seg-btn flex-1 ${tab === 'passport' ? 'active' : ''}`}
            >
              Progress ({store.completedUnits.length}/35)
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {tab === 'glossary' ? (
            <>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#8e9cb2] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search terms (Kalman, TTC, A*, jerk...)"
                    className="w-full pl-8 pr-3 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[6px] text-[13px] text-[#f2f4f8]"
                  />
                </div>
                <select
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  className="px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[6px] text-[12px] text-[#f2f4f8]"
                  aria-label="Filter by module"
                >
                  <option value="all">All</option>
                  <option value="1">M1</option>
                  <option value="2">M2</option>
                  <option value="3">M3</option>
                  <option value="4">M4</option>
                  <option value="5">M5</option>
                </select>
              </div>

              {entries.length === 0 ? (
                <div className="text-[13px] text-[#8e9cb2] p-4 text-center">
                  No terms match “{query}”.
                </div>
              ) : (
                entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[7px] p-3 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-[#f2f4f8]">{entry.label}</span>
                      <span className="font-mono-tab text-[10.5px] text-[#d98a4a]">Unit {entry.unitId}</span>
                    </div>
                    <p className="text-[12.5px] text-[#b6c2d4] m-0 leading-relaxed">{entry.plain}</p>
                    <Link
                      to={`${entry.modulePath}?unit=${entry.unitId}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-[12px] text-[#7dd3fc] no-underline mt-1"
                    >
                      Open {entry.unitTitle} <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                ))
              )}
            </>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2.5 font-mono-tab">
                {[
                  { k: 'Academy Units', v: `${store.completedUnits.length} / 35`, c: '#d98a4a' },
                  { k: 'Mission Stars', v: `${totalStars} / 30 ★`, c: '#f5b982' },
                  { k: 'Saved AI Twin', v: store.cloneModel ? 'Ready' : 'Default', c: store.cloneModel ? '#34d399' : '#8e9cb2' },
                  { k: 'NEAT Champion', v: store.neatChampion ? `Gen ${store.neatChampion.generation}` : 'Starter', c: '#a78bfa' },
                  { k: 'Daily Best', v: store.dailyBestScore ? String(store.dailyBestScore) : '—', c: '#38bdf8' },
                  { k: 'Storage', v: 'IndexedDB', c: '#4ade80' },
                ].map((s) => (
                  <div key={s.k} className="bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-3">
                    <div className="text-[10px] text-[#8e9cb2] uppercase">{s.k}</div>
                    <div className="text-[15px] font-bold mt-0.5" style={{ color: s.c }}>{s.v}</div>
                  </div>
                ))}
              </div>

              <div className="workshop-card p-3.5 flex flex-col gap-2.5">
                <div className="font-mono-tab text-[10.5px] text-[#4ade80] uppercase font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> DNF1 Progress Passport
                </div>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={passportCode}
                    className="flex-1 min-w-0 px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] font-mono-tab text-[11px] text-[#f2f4f8]"
                  />
                  <button type="button" onClick={handleCopy} className="dnf-btn dnf-btn-cyan">
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    value={passportInput}
                    onChange={(e) => setPassportInput(e.target.value)}
                    placeholder="Paste DNF1:... token"
                    className="flex-1 min-w-0 px-2.5 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[5px] font-mono-tab text-[11px] text-[#f2f4f8]"
                  />
                  <button type="button" onClick={handleImport} className="dnf-btn dnf-btn-emerald">
                    Import
                  </button>
                </div>
                {msg && <div className="font-mono-tab text-[11px] text-[#4ade80]">{msg}</div>}
              </div>

              <div className="workshop-card p-3.5 flex flex-col gap-2.5">
                <label className="text-[12.5px] text-[#b6c2d4]">
                  <span className="block mb-1">Certificate Name</span>
                  <input
                    type="text"
                    value={store.learnerName}
                    onChange={(e) => store.setLearnerName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.22)] rounded-[5px] text-[13.5px] text-[#f2f4f8]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playCertificationChord();
                    downloadLicencePng({
                      learnerName: store.learnerName,
                      unitsDone: store.completedUnits.length,
                      totalUnits: 35,
                      missionStars: totalStars,
                    });
                  }}
                  className="dnf-btn dnf-btn-warm w-full"
                >
                  <Download className="w-4 h-4" /> Download Licence PNG
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
