import { create } from 'zustand';
import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';
import type { SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import {
  loadVault,
  MAX_CUSTOM_SCENARIOS,
  MAX_NOTEBOOK_ENTRIES,
  MAX_RECORDED_SESSIONS,
  requestPersistentStorage,
  saveVault,
  type NotebookEntry,
  type RecordedDriveSession,
  type VaultProgress,
  type VaultSaveStatus,
} from '../storage/localVault.ts';
import type { CustomScenario } from '../core/scenarioForge.ts';
import type { LensMode } from '../core/types.ts';

interface ReturnBreadcrumb {
  label: string;
  path: string;
}

interface AppState {
  hydrated: boolean;
  completedUnits: string[];
  missionStars: Record<string, number>;
  learnerName: string;
  cloneModel: SerializedMlp | null;
  neatChampion: NeatGenome | null;
  ppoModel: SerializedPpoCheckpoint | null;
  recordedSessions: RecordedDriveSession[];
  customScenarios: CustomScenario[];
  notebookEntries: NotebookEntry[];
  notebookOpen: boolean;
  notebookPrefill: Partial<NotebookEntry> | null;
  dailyBestScore: number;
  dailyBestDate: string;
  lens: LensMode;
  muted: boolean;
  activeTermId: string | null;
  returnBreadcrumb: ReturnBreadcrumb | null;
  saveStatus: 'idle' | 'saving' | VaultSaveStatus;
  lastSavedAt: number | null;
  saveError: string | null;
  usedFallbackStorage: boolean;
  storagePersisted: boolean | null;

  hydrate: () => Promise<void>;
  markUnitDone: (unitId: string) => void;
  setMissionStars: (missionId: string, stars: number) => void;
  setLearnerName: (name: string) => void;
  setCloneModel: (model: SerializedMlp | null) => void;
  setNeatChampion: (genome: NeatGenome | null) => void;
  setPpoModel: (checkpoint: SerializedPpoCheckpoint | null) => void;
  addRecordedSession: (session: RecordedDriveSession) => void;
  deleteRecordedSession: (sessionId: string) => void;
  saveCustomScenario: (scenario: CustomScenario) => void;
  deleteCustomScenario: (scenarioId: string) => void;
  addNotebookEntry: (entry: NotebookEntry) => void;
  deleteNotebookEntry: (entryId: string) => void;
  openNotebook: (prefill?: Partial<NotebookEntry> | null) => void;
  closeNotebook: () => void;
  recordDailyScore: (dateKey: string, score: number) => void;
  toggleLens: () => void;
  setLens: (lens: LensMode) => void;
  toggleMute: () => void;
  openTerm: (termId: string) => void;
  closeTerm: () => void;
  setReturnBreadcrumb: (b: ReturnBreadcrumb | null) => void;
  importProgress: (partial: Partial<VaultProgress>, mode?: 'merge' | 'replace') => void;
  resetProgress: () => void;
}

function persist(s: AppState, setState: (partial: Partial<AppState>) => void): void {
  setState({ saveStatus: 'saving', saveError: null });
  void saveVault({
    completedUnits: s.completedUnits,
    missionStars: s.missionStars,
    learnerName: s.learnerName,
    cloneModel: s.cloneModel,
    neatChampion: s.neatChampion,
    ppoModel: s.ppoModel,
    recordedSessions: s.recordedSessions,
    customScenarios: s.customScenarios,
    notebookEntries: s.notebookEntries,
    dailyBestScore: s.dailyBestScore,
    dailyBestDate: s.dailyBestDate,
    lens: s.lens,
    muted: s.muted,
    updatedAt: new Date().toISOString(),
  }).then((res) => {
    setState({
      saveStatus: res.status,
      lastSavedAt: res.savedAt ?? null,
      saveError: res.errorMessage ?? null,
      usedFallbackStorage: Boolean(res.usedFallback),
    });
  });
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  completedUnits: [],
  missionStars: {},
  learnerName: 'Cadet Unit-404',
  cloneModel: null,
  neatChampion: null,
  ppoModel: null,
  recordedSessions: [],
  customScenarios: [],
  notebookEntries: [],
  notebookOpen: false,
  notebookPrefill: null,
  dailyBestScore: 0,
  dailyBestDate: '',
  lens: 'plain',
  muted: false,
  activeTermId: null,
  returnBreadcrumb: null,
  saveStatus: 'idle',
  lastSavedAt: null,
  saveError: null,
  usedFallbackStorage: false,
  storagePersisted: null,

  hydrate: async () => {
    const v = await loadVault();
    const persisted = await requestPersistentStorage();
    audioEngine.setMuted(v.muted);
    set({
      hydrated: true,
      completedUnits: v.completedUnits,
      missionStars: v.missionStars,
      learnerName: v.learnerName,
      cloneModel: v.cloneModel,
      neatChampion: v.neatChampion,
      ppoModel: v.ppoModel ?? null,
      recordedSessions: v.recordedSessions ?? [],
      customScenarios: v.customScenarios ?? [],
      notebookEntries: v.notebookEntries ?? [],
      dailyBestScore: v.dailyBestScore,
      dailyBestDate: v.dailyBestDate,
      lens: v.lens,
      muted: v.muted,
      storagePersisted: persisted,
    });
  },

  markUnitDone: (unitId) => {
    set((s) => {
      if (s.completedUnits.includes(unitId)) return s;
      const next = { ...s, completedUnits: [...s.completedUnits, unitId] };
      audioEngine.playGoalChime();
      persist(next, set);
      return { completedUnits: next.completedUnits };
    });
  },

  setMissionStars: (missionId, stars) => {
    set((s) => {
      const prev = s.missionStars[missionId] ?? 0;
      const best = Math.max(prev, Math.min(3, Math.max(0, stars)));
      const next = { ...s, missionStars: { ...s.missionStars, [missionId]: best } };
      persist(next, set);
      return { missionStars: next.missionStars };
    });
  },

  setLearnerName: (name) => {
    set((s) => {
      const clean = name.trim().slice(0, 40) || 'Cadet Unit-404';
      const next = { ...s, learnerName: clean };
      persist(next, set);
      return { learnerName: clean };
    });
  },

  setCloneModel: (model) => {
    set((s) => {
      const next = { ...s, cloneModel: model };
      persist(next, set);
      return { cloneModel: model };
    });
  },

  setNeatChampion: (genome) => {
    set((s) => {
      const next = { ...s, neatChampion: genome };
      persist(next, set);
      return { neatChampion: genome };
    });
  },

  setPpoModel: (checkpoint) => {
    set((s) => {
      const next = { ...s, ppoModel: checkpoint };
      persist(next, set);
      return { ppoModel: checkpoint };
    });
  },

  addRecordedSession: (session) => {
    set((s) => {
      const nextSessions = [session, ...s.recordedSessions].slice(0, MAX_RECORDED_SESSIONS);
      const next = { ...s, recordedSessions: nextSessions };
      persist(next, set);
      return { recordedSessions: nextSessions };
    });
  },

  deleteRecordedSession: (sessionId) => {
    set((s) => {
      const nextSessions = s.recordedSessions.filter((x) => x.id !== sessionId);
      const next = { ...s, recordedSessions: nextSessions };
      persist(next, set);
      return { recordedSessions: nextSessions };
    });
  },

  saveCustomScenario: (scenario) => {
    set((s) => {
      const rest = s.customScenarios.filter((x) => x.id !== scenario.id);
      const nextList = [scenario, ...rest].slice(0, MAX_CUSTOM_SCENARIOS);
      const next = { ...s, customScenarios: nextList };
      persist(next, set);
      return { customScenarios: nextList };
    });
  },

  deleteCustomScenario: (scenarioId) => {
    set((s) => {
      const nextList = s.customScenarios.filter((x) => x.id !== scenarioId);
      const next = { ...s, customScenarios: nextList };
      persist(next, set);
      return { customScenarios: nextList };
    });
  },

  addNotebookEntry: (entry) => {
    set((s) => {
      const nextNotes = [entry, ...s.notebookEntries].slice(0, MAX_NOTEBOOK_ENTRIES);
      const next = { ...s, notebookEntries: nextNotes };
      persist(next, set);
      return { notebookEntries: nextNotes };
    });
  },

  deleteNotebookEntry: (entryId) => {
    set((s) => {
      const nextNotes = s.notebookEntries.filter((x) => x.id !== entryId);
      const next = { ...s, notebookEntries: nextNotes };
      persist(next, set);
      return { notebookEntries: nextNotes };
    });
  },

  openNotebook: (prefill = null) => set({ notebookOpen: true, notebookPrefill: prefill }),
  closeNotebook: () => set({ notebookOpen: false, notebookPrefill: null }),

  recordDailyScore: (dateKey, score) => {
    set((s) => {
      const best = s.dailyBestDate === dateKey ? Math.max(s.dailyBestScore, score) : score;
      const next = { ...s, dailyBestDate: dateKey, dailyBestScore: best };
      persist(next, set);
      return { dailyBestDate: dateKey, dailyBestScore: best };
    });
  },

  toggleLens: () => {
    audioEngine.unlock();
    audioEngine.playClick();
    set((s) => {
      const lens: LensMode = s.lens === 'plain' ? 'engineer' : 'plain';
      const next = { ...s, lens };
      persist(next, set);
      return { lens };
    });
  },

  setLens: (lens) => {
    set((s) => {
      const next = { ...s, lens };
      persist(next, set);
      return { lens };
    });
  },

  toggleMute: () => {
    audioEngine.unlock();
    const muted = audioEngine.toggleMute();
    set((s) => {
      const next = { ...s, muted };
      persist(next, set);
      return { muted };
    });
  },

  openTerm: (termId) => {
    audioEngine.unlock();
    audioEngine.playClick();
    set({ activeTermId: termId });
  },

  closeTerm: () => set({ activeTermId: null }),

  setReturnBreadcrumb: (b) => set({ returnBreadcrumb: b }),

  importProgress: (partial, mode = 'merge') => {
    set((s) => {
      if (mode === 'replace') {
        const next = {
          ...s,
          learnerName: partial.learnerName ?? 'Cadet Unit-404',
          completedUnits: Array.from(new Set(partial.completedUnits ?? [])),
          missionStars: partial.missionStars ? { ...partial.missionStars } : {},
          cloneModel: partial.cloneModel !== undefined ? partial.cloneModel : s.cloneModel,
          neatChampion: partial.neatChampion !== undefined ? partial.neatChampion : s.neatChampion,
          ppoModel: partial.ppoModel !== undefined ? partial.ppoModel : s.ppoModel,
          recordedSessions:
            partial.recordedSessions !== undefined
              ? partial.recordedSessions.slice(0, MAX_RECORDED_SESSIONS)
              : s.recordedSessions,
          customScenarios:
            partial.customScenarios !== undefined
              ? partial.customScenarios.slice(0, MAX_CUSTOM_SCENARIOS)
              : s.customScenarios,
          notebookEntries:
            partial.notebookEntries !== undefined
              ? partial.notebookEntries.slice(0, MAX_NOTEBOOK_ENTRIES)
              : s.notebookEntries,
          dailyBestDate: partial.dailyBestDate ?? '',
          dailyBestScore: partial.dailyBestScore ?? 0,
          lens: partial.lens ?? s.lens,
          muted: partial.muted ?? s.muted,
        };
        audioEngine.setMuted(next.muted);
        persist(next, set);
        return {
          learnerName: next.learnerName,
          completedUnits: next.completedUnits,
          missionStars: next.missionStars,
          cloneModel: next.cloneModel,
          neatChampion: next.neatChampion,
          ppoModel: next.ppoModel,
          recordedSessions: next.recordedSessions,
          customScenarios: next.customScenarios,
          notebookEntries: next.notebookEntries,
          dailyBestDate: next.dailyBestDate,
          dailyBestScore: next.dailyBestScore,
          lens: next.lens,
          muted: next.muted,
        };
      }

      const mergeById = <T extends { id: string }>(existing: T[], incoming: T[] | undefined, cap: number): T[] => {
        if (!incoming || incoming.length === 0) return existing;
        const seen = new Set(existing.map((x) => x.id));
        const extra = incoming.filter((x) => !seen.has(x.id));
        return [...extra, ...existing].slice(0, cap);
      };

      const mergedUnits = Array.from(new Set([...s.completedUnits, ...(partial.completedUnits ?? [])]));
      const mergedStars = { ...s.missionStars };
      if (partial.missionStars) {
        for (const [k, v] of Object.entries(partial.missionStars)) {
          mergedStars[k] = Math.max(mergedStars[k] ?? 0, Number(v) || 0);
        }
      }
      const next = {
        ...s,
        learnerName: partial.learnerName ?? s.learnerName,
        completedUnits: mergedUnits,
        missionStars: mergedStars,
        cloneModel: partial.cloneModel ?? s.cloneModel,
        neatChampion: partial.neatChampion ?? s.neatChampion,
        ppoModel: partial.ppoModel ?? s.ppoModel,
        recordedSessions: mergeById(s.recordedSessions, partial.recordedSessions, MAX_RECORDED_SESSIONS),
        customScenarios: mergeById(s.customScenarios, partial.customScenarios, MAX_CUSTOM_SCENARIOS),
        notebookEntries: mergeById(s.notebookEntries, partial.notebookEntries, MAX_NOTEBOOK_ENTRIES),
        dailyBestDate: partial.dailyBestDate || s.dailyBestDate,
        dailyBestScore: Math.max(s.dailyBestScore, partial.dailyBestScore ?? 0),
      };
      persist(next, set);
      return {
        learnerName: next.learnerName,
        completedUnits: next.completedUnits,
        missionStars: next.missionStars,
        cloneModel: next.cloneModel,
        neatChampion: next.neatChampion,
        ppoModel: next.ppoModel,
        recordedSessions: next.recordedSessions,
        customScenarios: next.customScenarios,
        notebookEntries: next.notebookEntries,
        dailyBestDate: next.dailyBestDate,
        dailyBestScore: next.dailyBestScore,
      };
    });
  },

  resetProgress: () => {
    const empty = {
      completedUnits: [] as string[],
      missionStars: {} as Record<string, number>,
      learnerName: 'Cadet Unit-404',
      cloneModel: null,
      neatChampion: null,
      ppoModel: null,
      recordedSessions: [] as RecordedDriveSession[],
      customScenarios: [] as CustomScenario[],
      notebookEntries: [] as NotebookEntry[],
      dailyBestScore: 0,
      dailyBestDate: '',
    };
    set((s) => {
      persist({ ...s, ...empty }, set);
      return empty;
    });
  },
}));
