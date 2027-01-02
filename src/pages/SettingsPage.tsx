import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Upload, Trash2, ShieldCheck, Volume2, VolumeX, HardDrive, Sliders, RefreshCw } from 'lucide-react';
import { TopBar } from '../components/TopBar.tsx';
import {
  buildBackupPayload,
  parseAndValidateBackupAsync,
  serializeBackupAsync,
} from '../storage/backupCodec.ts';
import {
  clearOfflineAppFiles,
  estimateVaultBreakdown,
  MAX_RECORDED_SESSIONS,
  type StorageBreakdown,
} from '../storage/localVault.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import {
  readLocalAnalytics,
  resetLocalAnalytics,
  type LocalAnalyticsState,
} from '../utils/localAnalytics.ts';
import { setAnalyticsEnabled } from '../utils/analytics.ts';

import { applyUiPrefs, loadUiPrefs, UI_PREFS_KEY as PREFS_KEY, type UiPrefs } from '../utils/uiPrefs.ts';
export { applyUiPrefs, loadUiPrefs };

function formatApproxSize(bytes: number | null): string {
  if (bytes === null) return 'Not available';
  if (bytes === 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function SettingsPage() {
  useDocumentTitle('Settings & Privacy — DriverNotFound');
  const store = useAppStore();
  const [prefs, setPrefs] = useState<UiPrefs>(loadUiPrefs);
  const [analytics, setAnalytics] = useState<LocalAnalyticsState>(readLocalAnalytics);
  const [breakdown, setBreakdown] = useState<StorageBreakdown>({
    drivesBytes: 0,
    modelsAndProgressBytes: 0,
    offlineAppFilesBytes: null,
    quotaBytes: null,
    storageLabel: 'Saved on this device',
  });
  const [status, setStatus] = useState('');
  const [confirmDeleteDrives, setConfirmDeleteDrives] = useState(false);
  const [confirmClearOffline, setConfirmClearOffline] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refreshBreakdown = useCallback(() => {
    void estimateVaultBreakdown({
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
    }).then(setBreakdown);
  }, [
    store.completedUnits,
    store.missionStars,
    store.learnerName,
    store.cloneModel,
    store.neatChampion,
    store.ppoModel,
    store.recordedSessions,
    store.customScenarios,
    store.notebookEntries,
    store.dailyBestScore,
    store.dailyBestDate,
    store.lens,
    store.muted,
  ]);

  useEffect(() => {
    refreshBreakdown();
  }, [refreshBreakdown, store.lastSavedAt]);

  const updatePrefs = (next: UiPrefs) => {
    setPrefs(next);
    applyUiPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const downloadBackup = async () => {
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
    const out = await serializeBackupAsync(payload);
    const blob = new Blob([out.text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DriverNotFound-backup-${new Date().toISOString().slice(0, 10)}.dnf`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(
      `Downloaded full .dnf backup (${formatApproxSize(out.byteLength)}${out.compressed ? ', compressed' : ''}).`
    );
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const text = await f.text();
    const res = await parseAndValidateBackupAsync(text);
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

  const handleClearOffline = async () => {
    const res = await clearOfflineAppFiles();
    setConfirmClearOffline(false);
    refreshBreakdown();
    if (res.ok) {
      setStatus(
        'Offline app files cleared. Your lessons, stars, trained models, saved drives, and notes were kept safe.'
      );
    } else {
      setStatus('Offline app files are not available to clear in this browser window.');
    }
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
              <div className="text-[10px] text-[#8e9cb2] uppercase">Saved Drives</div>
              <div className="text-[16px] font-bold">
                {store.recordedSessions.length}/{MAX_RECORDED_SESSIONS}
              </div>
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

          <div className="flex flex-col gap-2">
            <div className="text-[12px] font-semibold text-[#d5deeb]">
              Approximate Device Space Used
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.12)] rounded-[6px] p-3">
                <div className="text-[11px] text-[#8e9cb2]">Saved Drives</div>
                <div className="font-mono-tab text-[15px] font-bold text-[#f2f4f8] mt-0.5">
                  {formatApproxSize(breakdown.drivesBytes)}
                </div>
                <div className="text-[11px] text-[#8e9cb2] mt-0.5">
                  {store.recordedSessions.length} recorded drive{store.recordedSessions.length === 1 ? '' : 's'}
                </div>
              </div>
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.12)] rounded-[6px] p-3">
                <div className="text-[11px] text-[#8e9cb2]">Trained Models &amp; Progress</div>
                <div className="font-mono-tab text-[15px] font-bold text-[#f2f4f8] mt-0.5">
                  {formatApproxSize(breakdown.modelsAndProgressBytes)}
                </div>
                <div className="text-[11px] text-[#8e9cb2] mt-0.5">Lessons, stars, models &amp; notes</div>
              </div>
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.12)] rounded-[6px] p-3">
                <div className="text-[11px] text-[#8e9cb2]">Offline App Files</div>
                <div className="font-mono-tab text-[15px] font-bold text-[#f2f4f8] mt-0.5">
                  {formatApproxSize(breakdown.offlineAppFilesBytes)}
                </div>
                <div className="text-[11px] text-[#8e9cb2] mt-0.5">Helps the app open without internet</div>
              </div>
            </div>
          </div>

          <div className="text-[12px] text-[#b6c2d4]">
            <strong>Status:</strong> {breakdown.storageLabel}
            {breakdown.quotaBytes !== null ? ` · about ${Math.round(breakdown.quotaBytes / (1024 * 1024))} MB available on this device` : ''} · Last saved: {savedDate}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void downloadBackup()} className="dnf-btn dnf-signal-go !min-h-[44px]">
              <Download className="w-4 h-4" /> Download Full Backup (.dnf)
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="dnf-btn dnf-signal-help !min-h-[44px]">
              <Upload className="w-4 h-4" /> Restore Backup
            </button>
            <input ref={fileRef} type="file" accept=".dnf,.json" className="hidden" onChange={handleRestore} />
          </div>

          {status && <div className="font-mono-tab text-[11.5px] text-[#4ade80]">{status}</div>}

          <div className="pt-3 border-t border-[rgba(180,194,214,0.1)] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[13.5px] font-semibold text-[#f2f4f8]">Delete Saved Drives</div>
                <div className="text-[12px] text-[#8e9cb2]">
                  Frees space by removing only your recorded drives. Keeps lessons, stars, trained models, and notes.
                </div>
              </div>
              {!confirmDeleteDrives ? (
                <button
                  type="button"
                  disabled={store.recordedSessions.length === 0}
                  onClick={() => setConfirmDeleteDrives(true)}
                  className="dnf-btn !min-h-[42px] disabled:opacity-45"
                >
                  <Trash2 className="w-4 h-4" /> Delete Saved Drives
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      store.clearRecordedSessions();
                      setConfirmDeleteDrives(false);
                      setStatus('Deleted all saved drives. Lessons, models, and notes were kept safe.');
                    }}
                    className="dnf-btn dnf-btn-danger !min-h-[40px]"
                  >
                    Yes, Delete Drives
                  </button>
                  <button type="button" onClick={() => setConfirmDeleteDrives(false)} className="dnf-btn !min-h-[40px]">
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[rgba(180,194,214,0.08)]">
              <div>
                <div className="text-[13.5px] font-semibold text-[#f2f4f8]">Clear Offline App Files</div>
                <div className="text-[12px] text-[#8e9cb2]">
                  Removes temporary offline app files so fresh files download next time. This <strong className="text-[#d5deeb]">never</strong> deletes your learning progress, trained models, saved drives, or notes.
                </div>
              </div>
              {!confirmClearOffline ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearOffline(true)}
                  className="dnf-btn !min-h-[42px]"
                >
                  <RefreshCw className="w-4 h-4" /> Clear Offline App Files
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleClearOffline()}
                    className="dnf-btn dnf-btn-amber !min-h-[40px]"
                  >
                    Yes, Clear Offline Files
                  </button>
                  <button type="button" onClick={() => setConfirmClearOffline(false)} className="dnf-btn !min-h-[40px]">
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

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
            Everything you build and save stays right on this device. There is no account, no login, no cookies, and we never collect your name, ID, or anything you type.
          </p>
          <p className="prose-workshop m-0 text-[13.5px] text-[#b6c2d4]">
            When anonymous usage counts are ON, the live site sends tiny, cookieless anonymous visit counts (only which lessons or runs finish and whether a visitor returned). It works 100% offline or if blocked, and you can turn counts off anytime below.
          </p>

          {/* Privacy-friendly anonymous counts & opt-out switch */}
          <div className="pt-3 border-t border-[rgba(180,194,214,0.14)] flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[14px] font-semibold text-[#f2f4f8]">Anonymous usage counts</div>
                <div className="text-[12.5px] text-[#b6c2d4]">
                  No cookies, no personal info, saved on this device. Flip OFF to stop all counts immediately.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={analytics.enabled}
                onClick={() => {
                  const nextEnabled = !analytics.enabled;
                  setAnalyticsEnabled(nextEnabled);
                  setAnalytics(readLocalAnalytics());
                }}
                className={`dnf-btn !min-h-[44px] ${analytics.enabled ? 'dnf-btn-emerald' : ''}`}
              >
                {analytics.enabled ? 'Anonymous usage counts: ON' : 'Anonymous usage counts: OFF'}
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
