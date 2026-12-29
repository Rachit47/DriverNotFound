import { create } from 'zustand';
import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { loadVault, saveVault, type VaultProgress } from '../storage/localVault.ts';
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
  dailyBestScore: number;
  dailyBestDate: string;
  lens: LensMode;
  muted: boolean;
  activeTermId: string | null;
  returnBreadcrumb: ReturnBreadcrumb | null;

  hydrate: () => Promise<void>;
  markUnitDone: (unitId: string) => void;
  setMissionStars: (missionId: string, stars: number) => void;
  setLearnerName: (name: string) => void;
  setCloneModel: (model: SerializedMlp | null) => void;
  setNeatChampion: (genome: NeatGenome | null) => void;
  recordDailyScore: (dateKey: string, score: number) => void;
  toggleLens: () => void;
  setLens: (lens: LensMode) => void;
  toggleMute: () => void;
  openTerm: (termId: string) => void;
  closeTerm: () => void;
  setReturnBreadcrumb: (b: ReturnBreadcrumb | null) => void;
  importProgress: (partial: Partial<VaultProgress>) => void;
  resetProgress: () => void;
}

function persist(s: AppState): void {
  void saveVault({
    completedUnits: s.completedUnits,
    missionStars: s.missionStars,
    learnerName: s.learnerName,
    cloneModel: s.cloneModel,
    neatChampion: s.neatChampion,
    dailyBestScore: s.dailyBestScore,
    dailyBestDate: s.dailyBestDate,
    lens: s.lens,
    muted: s.muted,
    updatedAt: new Date().toISOString(),
  });
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  completedUnits: [],
  missionStars: {},
  learnerName: 'Cadet Unit-404',
  cloneModel: null,
  neatChampion: null,
  dailyBestScore: 0,
  dailyBestDate: '',
  lens: 'plain',
  muted: false,
  activeTermId: null,
  returnBreadcrumb: null,

  hydrate: async () => {
    const v = await loadVault();
    audioEngine.setMuted(v.muted);
    set({
      hydrated: true,
      completedUnits: v.completedUnits,
      missionStars: v.missionStars,
      learnerName: v.learnerName,
      cloneModel: v.cloneModel,
      neatChampion: v.neatChampion,
      dailyBestScore: v.dailyBestScore,
      dailyBestDate: v.dailyBestDate,
      lens: v.lens,
      muted: v.muted,
    });
  },

  markUnitDone: (unitId) => {
    set((s) => {
      if (s.completedUnits.includes(unitId)) return s;
      const next = { ...s, completedUnits: [...s.completedUnits, unitId] };
      audioEngine.playGoalChime();
      persist(next);
      return { completedUnits: next.completedUnits };
    });
  },

  setMissionStars: (missionId, stars) => {
    set((s) => {
      const prev = s.missionStars[missionId] ?? 0;
      const best = Math.max(prev, Math.min(3, Math.max(0, stars)));
      const next = { ...s, missionStars: { ...s.missionStars, [missionId]: best } };
      persist(next);
      return { missionStars: next.missionStars };
    });
  },

  setLearnerName: (name) => {
    set((s) => {
      const clean = name.trim().slice(0, 40) || 'Cadet Unit-404';
      const next = { ...s, learnerName: clean };
      persist(next);
      return { learnerName: clean };
    });
  },

  setCloneModel: (model) => {
    set((s) => {
      const next = { ...s, cloneModel: model };
      persist(next);
      return { cloneModel: model };
    });
  },

  setNeatChampion: (genome) => {
    set((s) => {
      const next = { ...s, neatChampion: genome };
      persist(next);
      return { neatChampion: genome };
    });
  },

  recordDailyScore: (dateKey, score) => {
    set((s) => {
      const best = s.dailyBestDate === dateKey ? Math.max(s.dailyBestScore, score) : score;
      const next = { ...s, dailyBestDate: dateKey, dailyBestScore: best };
      persist(next);
      return { dailyBestDate: dateKey, dailyBestScore: best };
    });
  },

  toggleLens: () => {
    audioEngine.unlock();
    audioEngine.playClick();
    set((s) => {
      const lens: LensMode = s.lens === 'plain' ? 'engineer' : 'plain';
      const next = { ...s, lens };
      persist(next);
      return { lens };
    });
  },

  setLens: (lens) => {
    set((s) => {
      const next = { ...s, lens };
      persist(next);
      return { lens };
    });
  },

  toggleMute: () => {
    audioEngine.unlock();
    const muted = audioEngine.toggleMute();
    set((s) => {
      const next = { ...s, muted };
      persist(next);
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

  importProgress: (partial) => {
    set((s) => {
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
        dailyBestDate: partial.dailyBestDate ?? s.dailyBestDate,
        dailyBestScore: Math.max(s.dailyBestScore, partial.dailyBestScore ?? 0),
      };
      persist(next);
      return {
        learnerName: next.learnerName,
        completedUnits: next.completedUnits,
        missionStars: next.missionStars,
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
      dailyBestScore: 0,
      dailyBestDate: '',
    };
    set((s) => {
      persist({ ...s, ...empty });
      return empty;
    });
  },
}));
