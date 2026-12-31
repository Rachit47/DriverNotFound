import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Trash2, ShieldCheck, Volume2, VolumeX, HardDrive, Sliders } from 'lucide-react';
import { TopBar } from '../components/TopBar.tsx';
import {
  buildBackupPayload,
  estimateStorageHealth,
  parseAndValidateBackup,
  serializeBackup,
} from '../storage/backupCodec.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import {
  readLocalAnalytics,
  resetLocalAnalytics,
  setLocalAnalyticsEnabled,
  type LocalAnalyticsState,
} from '../utils/localAnalytics.ts';

import { applyUiPrefs, loadUiPrefs, UI_PREFS_KEY as PREFS_KEY, type UiPrefs } from '../utils/uiPrefs.ts';
export { applyUiPrefs, loadUiPrefs };

export function SettingsPage() {
  useDocumentTitle('Settings & Privacy — DriverNotFound');
  const store = useAppStore();
  const [prefs, setPrefs] = useState<UiPrefs>(loadUiPrefs);
  const [analytics, setAnalytics] = useState<LocalAnalyticsState>(readLocalAnalytics);
  const [storage, setStorage] = useState<{ label: string; usedKb: number | null; quotaMb: number | null }>({
    label: 'Saved on this device',
    usedKb: null,
    quotaMb: null,
  });
  const [status, setStatus] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void estimateStorageHealth().then((info) => {
      setStorage({ label: info.label, usedKb: info.usedKb, quotaMb: info.quotaMb });
    });
  }, [store.lastSavedAt]);

  const updatePrefs = (next: UiPrefs) => {
    setPrefs(next);
    applyUiPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const downloadBackup = () => {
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
    const text = serializeBackup(payload);
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DriverNotFound-backup-${new Date().toISOString().slice(0, 10)}.dnf`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Downloaded full .dnf backup safely.');
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const text = await f.text();
    const res = parseAndValidateBackup(text);
    if (!res.valid) {
      setStatus(res.error);
      return;
    }
    store.importProgress(
      {
        ...res.payload.progress,
        ppoModel: res.payload.ppoCheckpoint,
        recordedSessions: res.payload.recordedSessions,
        customScenarios: res.payload.customScenarios,
        notebookEntries: res.payload.notebookEntries,
      },
      'merge'
    );
    setStatus('Backup merged safely with your current progress!');
  };

  const savedDate = store.lastSavedAt ? new Date(store.lastSavedAt).toLocaleString() : 'Not saved yet';

  return (
    <div className="min-h-screen grid-bg text-[#f2f4f8] overflow-x-clip">
      <TopBar subtitle="Settings & Privacy" />

      <main className="max-w-[820px] mx-auto px-4 sm:px-6 py-7 flex flex-col gap-5 pb-safe">
        <div>
          <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.09em] text-[#d98a4a] flex items-center gap-1.5 mb-1">
            <Sliders className="w-3.5 h-3.5" /> Preferences &amp; Control
          </div>
          <h1 className="font-display text-[26px] sm:text-[32px] font-bold tracking-[-0.025em] m-0">
            Settings &amp; Privacy
          </h1>
          <p className="prose-workshop m-0 mt-1 text-[14.5px]">
            Adjust sound, text size, motion, and back up your saved progress anytime.
          </p>
        </div>

        {/* General Preferences */}
        <section className="workshop-card p-4 sm:p-5 flex flex-col gap-4">
          <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#7dd3fc]">
            General Preferences
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-[rgba(180,194,214,0.1)]">
            <div>
              <div className="font-semibold text-[14px]">Sound Effects</div>
              <div className="text-[12px] text-[#8e9cb2]">Subtle clicks, sonar warnings, and milestone chimes.</div>
            </div>
            <button type="button" onClick={store.toggleMute} className={`dnf-btn !min-h-[42px] ${!store.muted ? 'dnf-btn-emerald' : ''}`}>
              {store.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {store.muted ? 'Muted' : 'Sound ON'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-[rgba(180,194,214,0.1)]">
            <div>
              <div className="font-semibold text-[14px]">Text Size</div>
              <div className="text-[12px] text-[#8e9cb2]">Increase lesson readability on small screens.</div>
            </div>
            <div className="dnf-seg">
              <button
                type="button"
                onClick={() => updatePrefs({ ...prefs, textSize: 'normal' })}
                className={`dnf-seg-btn !min-h-[38px] ${prefs.textSize === 'normal' ? 'active' : ''}`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ ...prefs, textSize: 'large' })}
                className={`dnf-seg-btn !min-h-[38px] ${prefs.textSize === 'large' ? 'active' : ''}`}
              >
                Large
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-[rgba(180,194,214,0.1)]">
            <div>
              <div className="font-semibold text-[14px]">Reduced Motion</div>
              <div className="text-[12px] text-[#8e9cb2]">Turns off pulses, gentle shakes, and screen transitions.</div>
            </div>
            <button
              type="button"
              onClick={() => updatePrefs({ ...prefs, reducedMotion: !prefs.reducedMotion })}
              className={`dnf-btn !min-h-[42px] ${prefs.reducedMotion ? 'dnf-btn-cyan' : ''}`}
            >
              {prefs.reducedMotion ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              <div className="font-semibold text-[14px]">Default Reading Mode</div>
              <div className="text-[12px] text-[#8e9cb2]">Simple uses everyday English; Expert shows full engineering symbols.</div>
            </div>
            <div className="dnf-seg">
              <button
                type="button"
                onClick={() => store.setLens('plain')}
                className={`dnf-seg-btn !min-h-[38px] ${store.lens === 'plain' ? 'active' : ''}`}
              >
                Simple
              </button>
              <button
                type="button"
                onClick={() => store.setLens('engineer')}
                className={`dnf-seg-btn !min-h-[38px] ${store.lens === 'engineer' ? 'active' : ''}`}
              >
                Expert
              </button>
            </div>
          </div>
        </section>

        {/* Storage & Backup */}
        <section className="workshop-card p-4 sm:p-5 flex flex-col gap-4">
          <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#4ade80] flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5" /> Storage &amp; Backup
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-tab">
            <div className="bg-[#090d13] rounded-[6px] p-3">
              <div className="text-[10px] text-[#8e9cb2] uppercase">Lessons</div>
              <div className="text-[16px] font-bold">{store.completedUnits.length}/35</div>
            </div>
            <div className="bg-[#090d13] rounded-[6px] p-3">
              <div className="text-[10px] text-[#8e9cb2] uppercase">Drives</div>
              <div className="text-[16px] font-bold">{store.recordedSessions.length}</div>
            </div>
            <div className="bg-[#090d13] rounded-[6px] p-3">
              <div className="text-[10px] text-[#8e9cb2] uppercase">Scenarios</div>
              <div className="text-[16px] font-bold">{store.customScenarios.length}</div>
            </div>
            <div className="bg-[#090d13] rounded-[6px] p-3">
              <div className="text-[10px] text-[#8e9cb2] uppercase">Notes</div>
              <div className="text-[16px] font-bold">{store.notebookEntries.length}</div>
            </div>
          </div>

          <div className="text-[12px] text-[#b6c2d4]">
            <strong>Status:</strong> {storage.label}
            {storage.usedKb !== null ? ` · ${storage.usedKb} KB used` : ''}
            {storage.quotaMb !== null ? ` of ${storage.quotaMb} MB available` : ''} · Last saved: {savedDate}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadBackup} className="dnf-btn dnf-signal-go !min-h-[44px]">
              <Download className="w-4 h-4" /> Download Full Backup (.dnf)
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="dnf-btn dnf-signal-help !min-h-[44px]">
              <Upload className="w-4 h-4" /> Restore Backup
            </button>
            <input ref={fileRef} type="file" accept=".dnf,.json" className="hidden" onChange={handleRestore} />
          </div>

          {status && <div className="font-mono-tab text-[11.5px] text-[#4ade80]">{status}</div>}

          <div className="pt-3 border-t border-[rgba(180,194,214,0.1)] flex flex-wrap items-center justify-between gap-2">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="dnf-btn dnf-btn-danger !min-h-[42px]"
              >
                <Trash2 className="w-4 h-4" /> Reset Progress
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] text-[#fecdd3]">Clear all saved progress on this device?</span>
                <button
                  type="button"
                  onClick={() => {
                    store.resetProgress();
                    setConfirmReset(false);
                    setStatus('Progress reset on this device.');
                  }}
                  className="dnf-btn dnf-btn-danger !min-h-[40px]"
                >
                  Yes, Reset Everything
                </button>
                <button type="button" onClick={() => setConfirmReset(false)} className="dnf-btn !min-h-[40px]">
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Plain-English Privacy */}
        <section className="workshop-card p-4 sm:p-5 flex flex-col gap-3 border-l-[3px] border-l-[#34d399]">
          <div className="font-mono-tab text-[10.5px] uppercase font-bold text-[#4ade80] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Your Privacy (Plain English)
          </div>
          <p className="prose-workshop m-0 text-[14px]">
            Everything inside DriverNotFound runs directly on your device. There is no account, no login, and nothing you do—lessons, saved drives, trained models, or notes—is ever sent to a remote server.
          </p>
          <p className="prose-workshop m-0 text-[13.5px] text-[#b6c2d4]">
            Want to move your progress to another phone or laptop? Download a <strong>.dnf backup file</strong> above and restore it on the new device anytime.
          </p>

          {/* §9 Privacy-friendly on-device event counts */}
          <div className="pt-3 border-t border-[rgba(180,194,214,0.14)] flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[14px] font-semibold text-[#f2f4f8]">On-Device Event Counts (No Personal Data)</div>
                <div className="text-[12.5px] text-[#b6c2d4]">
                  Counts only 4 simple milestones right in this browser — zero cookies, zero tracking servers.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAnalytics(setLocalAnalyticsEnabled(!analytics.enabled))}
                className={`dnf-btn !min-h-[40px] ${analytics.enabled ? 'dnf-btn-emerald' : ''}`}
              >
                {analytics.enabled ? 'Counting ON' : 'Counting OFF'}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tab text-[12px]">
              <div className="bg-[#090d13] border border-white/10 rounded-[6px] p-2.5">
                <div className="text-[#8e9cb2] text-[12px]">first_brake</div>
                <div className="text-[16px] font-bold text-[#f2f4f8]">{analytics.counts.first_brake}</div>
              </div>
              <div className="bg-[#090d13] border border-white/10 rounded-[6px] p-2.5">
                <div className="text-[#8e9cb2] text-[12px]">chapter1_done</div>
                <div className="text-[16px] font-bold text-[#f2f4f8]">{analytics.counts.chapter1_done}</div>
              </div>
              <div className="bg-[#090d13] border border-white/10 rounded-[6px] p-2.5">
                <div className="text-[#8e9cb2] text-[12px]">daily_played</div>
                <div className="text-[16px] font-bold text-[#f2f4f8]">{analytics.counts.daily_played}</div>
              </div>
              <div className="bg-[#090d13] border border-white/10 rounded-[6px] p-2.5">
                <div className="text-[#8e9cb2] text-[12px]">share_clicked</div>
                <div className="text-[16px] font-bold text-[#f2f4f8]">{analytics.counts.share_clicked}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setAnalytics(resetLocalAnalytics());
                setStatus('Local event counts cleared.');
              }}
              className="dnf-btn self-start !min-h-[38px] !text-[12px]"
            >
              Clear Local Counts
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
