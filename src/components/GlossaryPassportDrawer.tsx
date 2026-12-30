import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Search, BookOpen, Copy, Download, Upload, ArrowRight, ShieldCheck, HardDrive, Award, CheckCircle2, CircleDot, Compass } from 'lucide-react';
import { TERM_REGISTRY } from '../ui/termRegistry.ts';
import { ACRONYM_LIST } from '../ui/acronymRegistry.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { decodePassport, encodePassport, validateRecordedSession, type NotebookEntry, type RecordedDriveSession } from '../storage/localVault.ts';
import { validateCustomScenario, type CustomScenario } from '../core/scenarioForge.ts';
import type { SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import {
  buildBackupPayload,
  estimateStorageHealth,
  parseAndValidateBackup,
  serializeBackup,
  type BackupPreview,
} from '../storage/backupCodec.ts';
import { buildRevisionQueue, computeSkillMastery } from '../storage/masteryTracker.ts';
import { downloadLicencePng } from '../utils/licenceCard.ts';
import { audioEngine } from '../audio/audioEngine.ts';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function GlossaryPassportDrawer({ open, onClose }: Props) {
  const [tab, setTab] = useState<'glossary' | 'acronyms' | 'mastery' | 'passport'>('glossary');
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [passportInput, setPassportInput] = useState('');
  const [msg, setMsg] = useState('');
  const [backupError, setBackupError] = useState('');
  const [backupPreview, setBackupPreview] = useState<BackupPreview | null>(null);
  const [storageInfo, setStorageInfo] = useState<{
    backend: 'IndexedDB' | 'localStorage';
    usedKb: number | null;
    quotaMb: number | null;
  }>({ backend: 'IndexedDB', usedKb: null, quotaMb: null });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const store = useAppStore();
  const totalStars = Object.values(store.missionStars).reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (!open) return;
    void estimateStorageHealth().then(setStorageInfo);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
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

  const acronyms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACRONYM_LIST.filter((a) => {
      if (!q) return true;
      return (
        a.acronym.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        a.plain.toLowerCase().includes(q)
      );
    });
  }, [query]);

  const skillStatuses = useMemo(
    () =>
      computeSkillMastery({
        completedUnits: store.completedUnits,
        missionStars: store.missionStars,
        hasCloneModel: Boolean(store.cloneModel),
        hasNeatChampion: Boolean(store.neatChampion),
        hasPpoModel: Boolean(store.ppoModel),
        recordedSessionsCount: store.recordedSessions.length,
        notebookCount: store.notebookEntries.length,
      }),
    [
      store.completedUnits,
      store.missionStars,
      store.cloneModel,
      store.neatChampion,
      store.ppoModel,
      store.recordedSessions.length,
      store.notebookEntries.length,
    ]
  );

  const revisionQueue = useMemo(() => buildRevisionQueue(skillStatuses, 3), [skillStatuses]);
  const masteredCount = skillStatuses.filter((s) => s.level === 'Mastered').length;

  if (!open) return null;

  const passportCode = encodePassport({
    completedUnits: store.completedUnits,
    missionStars: store.missionStars,
    learnerName: store.learnerName,
    cloneModel: null,
    neatChampion: null,
    ppoModel: null,
    recordedSessions: [],
    customScenarios: [],
    notebookEntries: [],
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
    store.importProgress(decoded, 'merge');
    setMsg(`Merged ${decoded.completedUnits?.length ?? 0} units cleanly!`);
    setPassportInput('');
  };

  const handleExportBackup = () => {
    const payload = buildBackupPayload({
      completedUnits: store.completedUnits,
      missionStars: store.missionStars,
      learnerName: store.learnerName,
      cloneModel: store.cloneModel,
      neatChampion: store.neatChampion,
      ppoModel: store.ppoModel,
      recordedSessions: store.recordedSessions,
      customScenarios: store.customScenarios,
      notebookEntries: store.notebookEntries,
      dailyBestScore: store.dailyBestScore,
      dailyBestDate: store.dailyBestDate,
      lens: store.lens,
      muted: store.muted,
      updatedAt: new Date().toISOString(),
    });
    const blob = new Blob([serializeBackup(payload)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `DriverNotFound-backup-${dateTag}.dnf`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupError('');
    setMsg('Exported full .dnf backup!');
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError('');
    setBackupPreview(null);
    if (file.size > 5 * 1024 * 1024) {
      setBackupError('Backup file exceeds the 5 MB safety limit.');
      return;
    }
    try {
      const text = await file.text();
      const result = parseAndValidateBackup(text);
      if (!result.valid) {
        setBackupError(result.error);
        return;
      }
      setBackupPreview(result);
    } catch {
      setBackupError('Could not read the selected file.');
    }
  };

  const applyBackup = (mode: 'merge' | 'replace') => {
    if (!backupPreview) return;
    const p = backupPreview.payload;
    const cleanSessions = p.recordedSessions
      .map((x) => validateRecordedSession(x))
      .filter((x): x is RecordedDriveSession => x !== null);
    const cleanScenarios = p.customScenarios
      .map((x) => validateCustomScenario(x))
      .filter((x): x is CustomScenario => x !== null);
    const cleanNotes = p.notebookEntries.filter(
      (x): x is NotebookEntry =>
        Boolean(x && typeof x === 'object' && typeof (x as NotebookEntry).id === 'string' && typeof (x as NotebookEntry).title === 'string')
    );
    store.importProgress(
      {
        ...p.progress,
        ppoModel: (p.ppoCheckpoint as SerializedPpoCheckpoint | null | undefined) ?? null,
        recordedSessions: cleanSessions,
        customScenarios: cleanScenarios,
        notebookEntries: cleanNotes,
      },
      mode
    );
    setMsg(
      mode === 'merge'
        ? `Merged backup (${backupPreview.summary.unitsCount} units, ${cleanNotes.length} notes, ${cleanScenarios.length} scenarios).`
        : `Replaced local vault from backup (${backupPreview.summary.unitsCount} units).`
    );
    setBackupPreview(null);
    setBackupError('');
  };

  return (
    <div
      className="fixed inset-0 z-[125] bg-black/70 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Glossary, Acronyms, and Progress Passport"
    >
      <div
        className="w-full max-w-[440px] h-full max-h-[100dvh] bg-[#0c1017] border-l border-[rgba(180,194,214,0.22)] flex flex-col shadow-2xl overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-[#090d13] border-b border-[rgba(180,194,214,0.14)] flex items-center justify-between gap-2 pt-safe">
          <div className="flex items-center gap-2 font-display font-bold text-[16px]">
            <BookOpen className="w-4 h-4 text-[#d98a4a]" />
            Glossary &amp; Passport
          </div>
          <button
            type="button"
            onClick={onClose}
            className="dnf-btn !min-h-[44px] !w-[44px] !p-0 sm:!min-h-[34px] sm:!w-[34px]"
            aria-label="Close Glossary & Passport"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-3 pt-3 pb-2 border-b border-[rgba(180,194,214,0.12)]">
          <div className="dnf-seg w-full">
            <button
              type="button"
              onClick={() => setTab('glossary')}
              className={`dnf-seg-btn flex-1 !px-1 !text-[11px] whitespace-nowrap ${tab === 'glossary' ? 'active' : ''}`}
            >
              Terms<span className="hidden sm:inline"> ({Object.keys(TERM_REGISTRY).length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('acronyms')}
              className={`dnf-seg-btn flex-1 !px-1 !text-[11px] whitespace-nowrap ${tab === 'acronyms' ? 'active' : ''}`}
            >
              A–Z<span className="hidden sm:inline"> ({ACRONYM_LIST.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('mastery')}
              className={`dnf-seg-btn flex-1 !px-1 !text-[11px] whitespace-nowrap ${tab === 'mastery' ? 'active' : ''}`}
            >
              Mastery<span className="hidden sm:inline"> ({masteredCount}/9)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('passport')}
              className={`dnf-seg-btn flex-1 !px-1 !text-[11px] whitespace-nowrap ${tab === 'passport' ? 'active' : ''}`}
            >
              Backup<span className="hidden sm:inline"> ({store.completedUnits.length}/35)</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-safe flex flex-col gap-3">
          {tab === 'glossary' && (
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
          )}

          {tab === 'acronyms' && (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8e9cb2] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search acronyms (TTC, PID, LHT, SOTIF...)"
                  className="w-full pl-8 pr-3 py-2 bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[6px] text-[13px] text-[#f2f4f8]"
                />
              </div>

              <div className="bg-[#f59e0b]/10 border border-[#f59e0b]/35 rounded-[7px] p-3 text-[12.5px] text-[#fde68a]">
                <strong>TTC vs. TTL Note:</strong> In driving safety, <strong>TTC</strong> means{' '}
                <em>Time-to-Collision</em> (seconds before impact). Do not confuse it with <strong>TTL</strong>{' '}
                (<em>Time To Live</em>), which is a networking/caching expiry timer.
              </div>

              {acronyms.map((a) => (
                <div
                  key={a.acronym}
                  className="bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[7px] p-3 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tab text-[13px] font-bold text-[#f5b982]">{a.acronym}</span>
                    {a.unitId && <span className="font-mono-tab text-[10px] text-[#8e9cb2]">Unit {a.unitId}</span>}
                  </div>
                  <div className="text-[13px] font-semibold text-[#f2f4f8]">{a.fullName}</div>
                  <p className="text-[12.5px] text-[#b6c2d4] m-0 leading-snug">{a.plain}</p>
                  {a.confusion && (
                    <p className="text-[11.5px] text-[#fcd34d] m-0 mt-1">{a.confusion}</p>
                  )}
                </div>
              ))}
            </>
          )}

          {tab === 'mastery' && (
            <div className="flex flex-col gap-3">
              <div className="bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[7px] p-3 text-[12.5px] text-[#b6c2d4] leading-snug">
                <div className="flex items-center gap-1.5 font-mono-tab text-[10.5px] uppercase font-bold text-[#d98a4a] mb-1">
                  <Award className="w-3.5 h-3.5" /> Multi-Evidence Skill Mastery
                </div>
                Skills reach <strong>Mastered</strong> only when you combine all linked units with hands-on lab or driving evidence.
              </div>

              {revisionQueue.length > 0 && (
                <div className="workshop-card p-3 flex flex-col gap-2 border-l-[3px] border-l-[#38bdf8]">
                  <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#7dd3fc]">
                    Quick 2-Minute Revision
                  </div>
                  <p className="text-[11.5px] text-[#8e9cb2] m-0">
                    Pick any topic below for a calm refresher — no streaks, no penalties.
                  </p>
                  {revisionQueue.map((item) => (
                    <div
                      key={item.skill.id}
                      className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-2.5 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="font-semibold text-[#f2f4f8]">{item.skill.title}</span>
                        <span className="font-mono-tab text-[10.5px] text-[#8e9cb2]">{item.pct}%</span>
                      </div>
                      <p className="text-[11.5px] text-[#b6c2d4] m-0 leading-snug">{item.skill.recallPrompt}</p>
                      <Link
                        to={item.skill.reviewPath}
                        onClick={onClose}
                        className="inline-flex items-center gap-1 text-[11.5px] text-[#7dd3fc] no-underline mt-0.5"
                      >
                        Revisit in Academy <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2">
                {skillStatuses.map((s) => {
                  const badgeStyle =
                    s.level === 'Mastered'
                      ? { bg: 'rgba(52,211,153,0.14)', border: 'rgba(52,211,153,0.45)', text: '#6ee7b7', Icon: CheckCircle2 }
                      : s.level === 'Practicing'
                        ? { bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.45)', text: '#fcd34d', Icon: CircleDot }
                        : { bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.35)', text: '#cbd5e1', Icon: Compass };
                  const LevelIcon = badgeStyle.Icon;
                  return (
                    <div
                      key={s.skill.id}
                      className="bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[7px] p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[13.5px] font-semibold text-[#f2f4f8]">{s.skill.title}</div>
                          <div className="font-mono-tab text-[10.5px] text-[#8e9cb2]">
                            {s.unitsDone}/{s.unitsTotal} units · {s.pct}% evidence
                          </div>
                        </div>
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono-tab text-[10px] font-bold whitespace-nowrap"
                          style={{
                            background: badgeStyle.bg,
                            borderColor: badgeStyle.border,
                            color: badgeStyle.text,
                          }}
                        >
                          <LevelIcon className="w-3 h-3" /> {s.level}
                        </span>
                      </div>

                      <div className="h-1.5 bg-[#090d13] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${s.pct}%`, background: s.skill.color }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#b6c2d4]">
                        <span className="leading-snug">
                          <strong className="text-[#dbe6f5]">What you can now do:</strong> {s.skill.capabilityBadge}
                        </span>
                        <Link
                          to={s.skill.reviewPath}
                          onClick={onClose}
                          className="shrink-0 text-[#7dd3fc] no-underline inline-flex items-center gap-0.5 font-mono-tab text-[10.5px]"
                        >
                          Open <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'passport' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2.5 font-mono-tab">
                {[
                  { k: 'Academy Units', v: `${store.completedUnits.length} / 35`, c: '#d98a4a' },
                  { k: 'Mission Stars', v: `${totalStars} / 30 ★`, c: '#f5b982' },
                  { k: 'Saved AI Twin', v: store.cloneModel ? 'Ready' : 'Default', c: store.cloneModel ? '#34d399' : '#8e9cb2' },
                  { k: 'NEAT Champion', v: store.neatChampion ? `Gen ${store.neatChampion.generation}` : 'Starter', c: '#a78bfa' },
                  { k: 'Daily Best', v: store.dailyBestScore ? String(store.dailyBestScore) : '—', c: '#38bdf8' },
                  { k: 'Storage', v: storageInfo.backend, c: '#4ade80' },
                ].map((s) => (
                  <div key={s.k} className="bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-3">
                    <div className="text-[10px] text-[#8e9cb2] uppercase">{s.k}</div>
                    <div className="text-[15px] font-bold mt-0.5" style={{ color: s.c }}>{s.v}</div>
                  </div>
                ))}
              </div>

              {/* Storage Health Readout */}
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] px-3 py-2 flex items-center justify-between gap-2 text-[11.5px] font-mono-tab text-[#b6c2d4]">
                <span className="inline-flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-[#34d399]" /> Local Storage Health
                </span>
                <span>
                  {storageInfo.usedKb !== null
                    ? `${storageInfo.usedKb} KB${storageInfo.quotaMb ? ` / ${storageInfo.quotaMb} MB` : ''}`
                    : 'Active · Local only'}
                </span>
              </div>

              {/* Full .dnf Backup & Safe Restore */}
              <div className="workshop-card p-3.5 flex flex-col gap-2.5">
                <div className="font-mono-tab text-[10.5px] text-[#d98a4a] uppercase font-bold">
                  Full Backup (.dnf · Schema v2)
                </div>
                <p className="text-[12px] text-[#b6c2d4] m-0 leading-snug">
                  Exports progress, stars, Clone MLP, NEAT Champion, PPO checkpoint, recorded drives, custom scenarios, and notebook entries (max 5 MB).
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={handleExportBackup} className="dnf-btn dnf-btn-warm w-full">
                    <Download className="w-3.5 h-3.5" /> Export .dnf
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="dnf-btn dnf-btn-cyan w-full"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import .dnf
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".dnf,.json,application/json"
                    className="hidden"
                    onChange={handleSelectBackupFile}
                  />
                </div>
                {backupError && (
                  <div className="text-[12px] text-[#fda4af] bg-[#f43f5e]/12 border border-[#f43f5e]/40 rounded-[5px] p-2.5">
                    {backupError}
                  </div>
                )}
                {backupPreview && (
                  <div className="bg-[#090d13] border border-[#34d399]/40 rounded-[6px] p-3 flex flex-col gap-2">
                    <div className="font-mono-tab text-[10.5px] text-[#4ade80] uppercase font-bold">
                      Backup Ready to Restore (v{backupPreview.summary.schemaVersion})
                    </div>
                    <div className="text-[12px] text-[#dbe6f5] leading-snug">
                      <strong>{backupPreview.summary.learnerName}</strong> · {backupPreview.summary.unitsCount}/35 units ·{' '}
                      {backupPreview.summary.starsTotal} ★ · Clone: {backupPreview.summary.hasClone ? 'Yes' : 'No'} · NEAT:{' '}
                      {backupPreview.summary.hasNeat ? 'Yes' : 'No'} · {backupPreview.summary.customScenarios} scenarios ·{' '}
                      {backupPreview.summary.notebookEntries} notes
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => applyBackup('merge')} className="dnf-btn dnf-btn-emerald">
                        Merge Safely
                      </button>
                      <button type="button" onClick={() => applyBackup('replace')} className="dnf-btn dnf-btn-danger">
                        Replace All
                      </button>
                    </div>
                  </div>
                )}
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
