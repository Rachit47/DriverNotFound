import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';
import type { SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import type { CustomScenario } from '../core/scenarioForge.ts';
import type { WeatherId } from '../core/types.ts';

export const MAX_RECORDED_SESSIONS = 20;
export const MAX_CUSTOM_SCENARIOS = 50;
export const MAX_NOTEBOOK_ENTRIES = 200;

export interface NotebookEntry {
  id: string;
  title: string;
  topic: string;
  linkedUnitId: string;
  hypothesis: string;
  seed: number;
  policy: string;
  settingsSummary: string;
  observation: string;
  conclusion: string;
  createdAt: string;
}

export interface RecordedDriveFrame {
  features: number[]; // length 9
  steer: number; // [-1, 1]
  throttle: number; // [-1, 1]
  speedKmh: number;
  mu: number;
  weather: WeatherId;
  seed: number;
  timestampMs: number;
}

export interface RecordedDriveSession {
  id: string;
  label: string;
  corridorId: string;
  weather: WeatherId;
  seed: number;
  createdAt: string;
  frames: RecordedDriveFrame[];
}

export interface VaultProgress {
  completedUnits: string[]; // e.g. ["1.1", "1.2", ...]
  missionStars: Record<string, number>; // missionId -> 0..3
  learnerName: string;
  cloneModel: SerializedMlp | null;
  neatChampion: NeatGenome | null;
  ppoModel: SerializedPpoCheckpoint | null;
  recordedSessions: RecordedDriveSession[];
  customScenarios: CustomScenario[];
  notebookEntries: NotebookEntry[];
  dailyBestScore: number;
  dailyBestDate: string;
  lens: 'plain' | 'engineer';
  muted: boolean;
  updatedAt: string;
}

const DEFAULT_PROGRESS: VaultProgress = {
  completedUnits: [],
  missionStars: {},
  learnerName: 'Cadet Unit-404',
  cloneModel: null,
  neatChampion: null,
  ppoModel: null,
  recordedSessions: [],
  customScenarios: [],
  notebookEntries: [],
  dailyBestScore: 0,
  dailyBestDate: '',
  lens: 'plain',
  muted: false,
  updatedAt: new Date().toISOString(),
};

const DB_NAME = 'drivernotfound-vault';
const DB_VERSION = 2;
const STORE_NAME = 'state';
const KEY = 'progress';
const LS_FALLBACK = 'dnf_vault_progress_v1';

/** Strictly validate an imported or recorded manual driving session. */
export function validateRecordedSession(raw: unknown): RecordedDriveSession | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.label !== 'string' || !Array.isArray(obj.frames)) {
    return null;
  }
  const cleanFrames: RecordedDriveFrame[] = [];
  for (const fr of obj.frames.slice(0, 2400)) {
    if (!fr || typeof fr !== 'object') continue;
    const fObj = fr as Record<string, unknown>;
    if (!Array.isArray(fObj.features) || fObj.features.length !== 9) continue;
    if (!fObj.features.every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    if (
      typeof fObj.steer !== 'number' ||
      !Number.isFinite(fObj.steer) ||
      typeof fObj.throttle !== 'number' ||
      !Number.isFinite(fObj.throttle)
    ) {
      continue;
    }
    cleanFrames.push({
      features: (fObj.features as number[]).map((v) => Math.max(-2, Math.min(2, v))),
      steer: Math.max(-1, Math.min(1, fObj.steer)),
      throttle: Math.max(-1, Math.min(1, fObj.throttle)),
      speedKmh: typeof fObj.speedKmh === 'number' && Number.isFinite(fObj.speedKmh) ? Math.max(0, fObj.speedKmh) : 0,
      mu: typeof fObj.mu === 'number' && Number.isFinite(fObj.mu) ? Math.max(0.2, Math.min(1, fObj.mu)) : 0.85,
      weather: fObj.weather === 'wet' || fObj.weather === 'fog' || fObj.weather === 'monsoon' ? fObj.weather : 'dry',
      seed: typeof fObj.seed === 'number' && Number.isFinite(fObj.seed) ? Math.round(fObj.seed) : 0,
      timestampMs: typeof fObj.timestampMs === 'number' && Number.isFinite(fObj.timestampMs) ? fObj.timestampMs : 0,
    });
  }
  if (cleanFrames.length === 0) return null;
  return {
    id: obj.id.slice(0, 64),
    label: obj.label.trim().slice(0, 64) || 'Recorded Drive',
    corridorId: typeof obj.corridorId === 'string' ? obj.corridorId.slice(0, 32) : 'hyderabad-orr',
    weather: obj.weather === 'wet' || obj.weather === 'fog' || obj.weather === 'monsoon' ? obj.weather : 'dry',
    seed: typeof obj.seed === 'number' && Number.isFinite(obj.seed) ? Math.round(obj.seed) : 0,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt.slice(0, 40) : new Date().toISOString(),
    frames: cleanFrames,
  };
}

export type VaultSaveStatus =
  | 'saved'
  | 'save-failed'
  | 'storage-unavailable'
  | 'quota-exceeded';

export interface VaultSaveResult {
  ok: boolean;
  status: VaultSaveStatus;
  errorMessage?: string;
  savedAt?: number;
  usedFallback?: boolean;
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number; message?: string };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014 ||
    (typeof e.message === 'string' && /quota/i.test(e.message))
  );
}

/** Safely request persistent storage when supported by the browser (never throws or blocks). */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

function openDb(): Promise<{ db: IDBDatabase | null; error?: unknown }> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve({ db: null });
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve({ db: req.result });
      req.onerror = () => resolve({ db: null, error: req.error });
    } catch (err) {
      resolve({ db: null, error: err });
    }
  });
}

export async function loadVault(): Promise<VaultProgress> {
  const { db } = await openDb();
  if (db) {
    try {
      const val = await new Promise<VaultProgress | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(KEY);
        req.onsuccess = () => resolve(req.result as VaultProgress | undefined);
        req.onerror = () => reject(req.error);
      });
      if (val) {
        return {
          ...DEFAULT_PROGRESS,
          ...val,
          recordedSessions: Array.isArray(val.recordedSessions)
            ? val.recordedSessions.slice(0, MAX_RECORDED_SESSIONS)
            : [],
          customScenarios: Array.isArray(val.customScenarios)
            ? val.customScenarios.slice(0, MAX_CUSTOM_SCENARIOS)
            : [],
          notebookEntries: Array.isArray(val.notebookEntries)
            ? val.notebookEntries.slice(0, MAX_NOTEBOOK_ENTRIES)
            : [],
          ppoModel: val.ppoModel ?? null,
        };
      }
    } catch {
      // Fall through to lightweight backup copy below
    }
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_FALLBACK);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<VaultProgress>;
        return {
          ...DEFAULT_PROGRESS,
          ...parsed,
          recordedSessions: [], // keep heavy recorded drives out of the small fallback store
        };
      }
    } catch {
      // Unable to read fallback store; return safe defaults
    }
  }
  return { ...DEFAULT_PROGRESS };
}

/**
 * Persist learner progress to device storage and return a structured result.
 * Never swallows write failures or reports success before storage resolves.
 */
export async function saveVault(progress: VaultProgress): Promise<VaultSaveResult> {
  const boundedSessions = (progress.recordedSessions ?? []).slice(0, MAX_RECORDED_SESSIONS);
  const boundedScenarios = (progress.customScenarios ?? []).slice(0, MAX_CUSTOM_SCENARIOS);
  const boundedNotes = (progress.notebookEntries ?? []).slice(0, MAX_NOTEBOOK_ENTRIES);
  const savedAt = Date.now();
  const payload: VaultProgress = {
    ...progress,
    recordedSessions: boundedSessions,
    customScenarios: boundedScenarios,
    notebookEntries: boundedNotes,
    updatedAt: new Date(savedAt).toISOString(),
  };

  let primaryError: unknown = null;
  let wrotePrimary = false;
  let wroteFallback = false;
  let fallbackError: unknown = null;

  // Attempt primary browser device store (supports full models & recorded drives)
  const { db, error: openErr } = await openDb();
  if (openErr) primaryError = openErr;

  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(payload, KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Device write failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('Device write was interrupted.'));
      });
      wrotePrimary = true;
    } catch (err) {
      primaryError = err;
    }
  }

  // Write lightweight fallback copy (never puts heavy recorded frames in ~5 MB fallback)
  if (typeof localStorage !== 'undefined') {
    try {
      const light = {
        ...payload,
        recordedSessions: [],
      };
      localStorage.setItem(LS_FALLBACK, JSON.stringify(light));
      wroteFallback = true;
    } catch (err) {
      fallbackError = err;
    }
  }

  if (wrotePrimary) {
    return { ok: true, status: 'saved', savedAt, usedFallback: false };
  }

  if (wroteFallback) {
    if (boundedSessions.length > 0 || isQuotaError(primaryError)) {
      return {
        ok: true,
        status: isQuotaError(primaryError) ? 'quota-exceeded' : 'saved',
        savedAt,
        usedFallback: true,
        errorMessage: isQuotaError(primaryError)
          ? 'Device storage is nearly full. Progress summary saved, but please download a backup file.'
          : 'Saved summary on this device using limited fallback storage. Download a backup file to keep recorded drives safe.',
      };
    }
    return { ok: true, status: 'saved', savedAt, usedFallback: true };
  }

  const finalErr = primaryError ?? fallbackError;
  if (typeof indexedDB === 'undefined' && typeof localStorage === 'undefined') {
    return {
      ok: false,
      status: 'storage-unavailable',
      errorMessage: 'Saving is turned off or unavailable in this browser window. Download a backup file to keep your progress.',
    };
  }
  if (isQuotaError(finalErr)) {
    return {
      ok: false,
      status: 'quota-exceeded',
      errorMessage: 'Device storage is full. Delete old recorded drives or download a backup file.',
    };
  }
  return {
    ok: false,
    status: 'save-failed',
    errorMessage: 'Could not save your latest changes on this device. Please download a backup file.',
  };
}

/** Encode learner progress into a compact copyable Progress Passport string. */
export function encodePassport(p: VaultProgress): string {
  const compact = {
    v: 1,
    n: p.learnerName,
    u: p.completedUnits,
    m: p.missionStars,
    d: p.dailyBestDate,
    s: Math.round(p.dailyBestScore),
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `DNF1:${btoa(bin)}`;
}

/** Decode a copyable Progress Passport string safely. */
export function decodePassport(token: string): Partial<VaultProgress> | null {
  try {
    const clean = token.trim();
    if (!clean.startsWith('DNF1:')) return null;
    const bin = atob(clean.slice(5));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const obj = JSON.parse(json) as {
      v?: number;
      n?: string;
      u?: string[];
      m?: Record<string, number>;
      d?: string;
      s?: number;
    };
    if (obj.v !== 1 || !Array.isArray(obj.u)) return null;
    return {
      learnerName: typeof obj.n === 'string' ? obj.n : 'Cadet Unit-404',
      completedUnits: obj.u.filter((x) => typeof x === 'string'),
      missionStars: obj.m && typeof obj.m === 'object' ? obj.m : {},
      dailyBestDate: typeof obj.d === 'string' ? obj.d : '',
      dailyBestScore: typeof obj.s === 'number' ? obj.s : 0,
    };
  } catch {
    return null;
  }
}
