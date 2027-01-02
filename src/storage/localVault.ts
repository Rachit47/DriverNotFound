import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';
import type { SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import type { CustomScenario } from '../core/scenarioForge.ts';
import type { WeatherId } from '../core/types.ts';

export const MAX_RECORDED_SESSIONS = 20;
export const MAX_CUSTOM_SCENARIOS = 50;
export const MAX_NOTEBOOK_ENTRIES = 200;
export const MAX_FRAMES_PER_SESSION = 2400;
export const OFFLINE_CACHE_PREFIX = 'dnf-shell-';

const WEATHER_LIST: WeatherId[] = ['dry', 'wet', 'fog', 'monsoon'];

function weatherToCode(w: WeatherId): number {
  if (w === 'wet') return 1;
  if (w === 'fog') return 2;
  if (w === 'monsoon') return 3;
  return 0;
}

function codeToWeather(c: unknown): WeatherId {
  if (c === 1 || c === 'wet') return 'wet';
  if (c === 2 || c === 'fog') return 'fog';
  if (c === 3 || c === 'monsoon') return 'monsoon';
  return 'dry';
}

function roundTo(v: number, decimals: number): number {
  const f = 10 ** decimals;
  const r = Math.round(v * f) / f;
  return Object.is(r, -0) ? 0 : r;
}

/**
 * Compact columnar representation of a recorded drive session.
 * Eliminates repeated object keys, rounds floats safely, and delta-encodes timestamps.
 */
export interface CompactRecordedDriveSession {
  id: string;
  label: string;
  corridorId: string;
  weather: WeatherId;
  seed: number;
  createdAt: string;
  c: 1; // compact columnar marker
  n: number; // frame count
  t0: number; // initial timestampMs
  dt: number[]; // timestampMs deltas from previous frame
  f: [
    number[],
    number[],
    number[],
    number[],
    number[],
    number[],
    number[],
    number[],
    number[],
  ]; // 9 feature columns rounded to 4 decimals
  st: number[]; // steer rounded to 3 decimals
  th: number[]; // throttle rounded to 3 decimals
  sp: number[]; // speedKmh rounded to 1 decimal
  mu: number[]; // grip mu rounded to 2 decimals
  w?: number[]; // optional weather code column (omitted when all frames match session weather)
  sd?: number[]; // optional per-frame seed column (omitted when all frames match session seed)
}

export function compactRecordedSession(session: RecordedDriveSession): CompactRecordedDriveSession {
  const frames = session.frames.slice(0, MAX_FRAMES_PER_SESSION);
  const n = frames.length;
  const f: CompactRecordedDriveSession['f'] = [
    new Array<number>(n),
    new Array<number>(n),
    new Array<number>(n),
    new Array<number>(n),
    new Array<number>(n),
    new Array<number>(n),
    new Array<number>(n),
    new Array<number>(n),
    new Array<number>(n),
  ];
  const st = new Array<number>(n);
  const th = new Array<number>(n);
  const sp = new Array<number>(n);
  const mu = new Array<number>(n);
  const dt = new Array<number>(n);
  const wArr = new Array<number>(n);
  const sdArr = new Array<number>(n);

  const baseWeather = weatherToCode(session.weather);
  const baseSeed = Math.round(session.seed);
  let weatherDiffers = false;
  let seedDiffers = false;
  const t0 = n > 0 && Number.isFinite(frames[0].timestampMs) ? Math.round(frames[0].timestampMs) : 0;
  let prevT = t0;

  for (let i = 0; i < n; i++) {
    const fr = frames[i];
    for (let j = 0; j < 9; j++) {
      const val = Number.isFinite(fr.features[j]) ? Math.max(-2, Math.min(2, fr.features[j])) : 0;
      f[j][i] = roundTo(val, 4);
    }
    st[i] = roundTo(Math.max(-1, Math.min(1, Number.isFinite(fr.steer) ? fr.steer : 0)), 3);
    th[i] = roundTo(Math.max(-1, Math.min(1, Number.isFinite(fr.throttle) ? fr.throttle : 0)), 3);
    sp[i] = roundTo(Math.max(0, Number.isFinite(fr.speedKmh) ? fr.speedKmh : 0), 1);
    mu[i] = roundTo(Math.max(0.2, Math.min(1, Number.isFinite(fr.mu) ? fr.mu : 0.85)), 2);
    const curT = Number.isFinite(fr.timestampMs) ? Math.round(fr.timestampMs) : prevT;
    dt[i] = curT - prevT;
    prevT = curT;

    const wc = weatherToCode(fr.weather);
    wArr[i] = wc;
    if (wc !== baseWeather) weatherDiffers = true;

    const fs = Number.isFinite(fr.seed) ? Math.round(fr.seed) : baseSeed;
    sdArr[i] = fs;
    if (fs !== baseSeed) seedDiffers = true;
  }

  const compact: CompactRecordedDriveSession = {
    id: session.id.slice(0, 64),
    label: session.label.trim().slice(0, 64) || 'Recorded Drive',
    corridorId: (session.corridorId || 'hyderabad-orr').slice(0, 32),
    weather: WEATHER_LIST[baseWeather] ?? 'dry',
    seed: baseSeed,
    createdAt: (session.createdAt || new Date().toISOString()).slice(0, 40),
    c: 1,
    n,
    t0,
    dt,
    f,
    st,
    th,
    sp,
    mu,
  };
  if (weatherDiffers) compact.w = wArr;
  if (seedDiffers) compact.sd = sdArr;
  return compact;
}

export function isCompactRecordedSession(raw: unknown): raw is CompactRecordedDriveSession {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const o = raw as Record<string, unknown>;
  return o.c === 1 && typeof o.n === 'number' && Array.isArray(o.f) && o.f.length === 9;
}

export function expandRecordedSession(raw: unknown): RecordedDriveSession | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (!isCompactRecordedSession(o)) {
    return validateLegacyRecordedSession(o);
  }
  if (typeof o.id !== 'string' || typeof o.label !== 'string') return null;
  if (!Array.isArray(o.st) || !Array.isArray(o.th) || !Array.isArray(o.sp) || !Array.isArray(o.mu) || !Array.isArray(o.dt)) {
    return null;
  }
  for (let j = 0; j < 9; j++) {
    if (!Array.isArray(o.f[j])) return null;
  }

  const count = Math.min(MAX_FRAMES_PER_SESSION, Math.max(0, Math.floor(o.n)));
  if (count === 0) return null;

  const baseWeather = codeToWeather(o.weather);
  const baseSeed = typeof o.seed === 'number' && Number.isFinite(o.seed) ? Math.round(o.seed) : 0;
  let curT = typeof o.t0 === 'number' && Number.isFinite(o.t0) ? Math.round(o.t0) : 0;
  const hasW = Array.isArray(o.w);
  const hasSd = Array.isArray(o.sd);
  const frames: RecordedDriveFrame[] = [];

  for (let i = 0; i < count; i++) {
    const features = new Array<number>(9);
    let ok = true;
    for (let j = 0; j < 9; j++) {
      const v = o.f[j][i];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        ok = false;
        break;
      }
      features[j] = Math.max(-2, Math.min(2, v));
    }
    const steer = o.st[i];
    const throttle = o.th[i];
    const speedKmh = o.sp[i];
    const mu = o.mu[i];
    const deltaT = o.dt[i];
    if (
      !ok ||
      typeof steer !== 'number' ||
      !Number.isFinite(steer) ||
      typeof throttle !== 'number' ||
      !Number.isFinite(throttle)
    ) {
      continue;
    }
    if (typeof deltaT === 'number' && Number.isFinite(deltaT)) {
      curT += Math.round(deltaT);
    }
    frames.push({
      features,
      steer: Math.max(-1, Math.min(1, steer)),
      throttle: Math.max(-1, Math.min(1, throttle)),
      speedKmh: typeof speedKmh === 'number' && Number.isFinite(speedKmh) ? Math.max(0, speedKmh) : 0,
      mu: typeof mu === 'number' && Number.isFinite(mu) ? Math.max(0.2, Math.min(1, mu)) : 0.85,
      weather: hasW ? codeToWeather(o.w![i]) : baseWeather,
      seed: hasSd && typeof o.sd![i] === 'number' && Number.isFinite(o.sd![i]) ? Math.round(o.sd![i]) : baseSeed,
      timestampMs: curT,
    });
  }

  if (frames.length === 0) return null;
  return {
    id: o.id.slice(0, 64),
    label: o.label.trim().slice(0, 64) || 'Recorded Drive',
    corridorId: typeof o.corridorId === 'string' ? o.corridorId.slice(0, 32) : 'hyderabad-orr',
    weather: baseWeather,
    seed: baseSeed,
    createdAt: typeof o.createdAt === 'string' ? o.createdAt.slice(0, 40) : new Date().toISOString(),
    frames,
  };
}

/** Find the oldest saved drive (by createdAt timestamp, falling back to last entry). */
export function findOldestRecordedSession(sessions: RecordedDriveSession[]): RecordedDriveSession | null {
  if (sessions.length === 0) return null;
  let oldest = sessions[sessions.length - 1];
  let oldestTime = Date.parse(oldest.createdAt);
  if (!Number.isFinite(oldestTime)) oldestTime = Infinity;
  for (let i = sessions.length - 2; i >= 0; i--) {
    const t = Date.parse(sessions[i].createdAt);
    if (Number.isFinite(t) && t < oldestTime) {
      oldest = sessions[i];
      oldestTime = t;
    }
  }
  return oldest;
}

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
const DB_VERSION = 3;
const STORE_NAME = 'state';
const DRIVES_STORE_NAME = 'drives';
const KEY = 'progress';
const LS_FALLBACK = 'dnf_vault_progress_v1';

function validateLegacyRecordedSession(raw: unknown): RecordedDriveSession | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.label !== 'string' || !Array.isArray(obj.frames)) {
    return null;
  }
  const cleanFrames: RecordedDriveFrame[] = [];
  for (const fr of obj.frames.slice(0, MAX_FRAMES_PER_SESSION)) {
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
      features: (fObj.features as number[]).map((v) => roundTo(Math.max(-2, Math.min(2, v)), 4)),
      steer: roundTo(Math.max(-1, Math.min(1, fObj.steer)), 3),
      throttle: roundTo(Math.max(-1, Math.min(1, fObj.throttle)), 3),
      speedKmh:
        typeof fObj.speedKmh === 'number' && Number.isFinite(fObj.speedKmh)
          ? roundTo(Math.max(0, fObj.speedKmh), 1)
          : 0,
      mu:
        typeof fObj.mu === 'number' && Number.isFinite(fObj.mu)
          ? roundTo(Math.max(0.2, Math.min(1, fObj.mu)), 2)
          : 0.85,
      weather: codeToWeather(fObj.weather),
      seed: typeof fObj.seed === 'number' && Number.isFinite(fObj.seed) ? Math.round(fObj.seed) : 0,
      timestampMs:
        typeof fObj.timestampMs === 'number' && Number.isFinite(fObj.timestampMs)
          ? Math.round(fObj.timestampMs)
          : 0,
    });
  }
  if (cleanFrames.length === 0) return null;
  return {
    id: obj.id.slice(0, 64),
    label: obj.label.trim().slice(0, 64) || 'Recorded Drive',
    corridorId: typeof obj.corridorId === 'string' ? obj.corridorId.slice(0, 32) : 'hyderabad-orr',
    weather: codeToWeather(obj.weather),
    seed: typeof obj.seed === 'number' && Number.isFinite(obj.seed) ? Math.round(obj.seed) : 0,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt.slice(0, 40) : new Date().toISOString(),
    frames: cleanFrames,
  };
}

/** Strictly validate an imported or recorded manual driving session (legacy object or compact columnar format). */
export function validateRecordedSession(raw: unknown): RecordedDriveSession | null {
  return expandRecordedSession(raw);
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
        if (!db.objectStoreNames.contains(DRIVES_STORE_NAME)) {
          db.createObjectStore(DRIVES_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve({ db: req.result });
      req.onerror = () => resolve({ db: null, error: req.error });
    } catch (err) {
      resolve({ db: null, error: err });
    }
  });
}

function sortSessionsNewestFirst(sessions: RecordedDriveSession[]): RecordedDriveSession[] {
  return [...sessions].sort((a, b) => {
    const ta = Date.parse(a.createdAt);
    const tb = Date.parse(b.createdAt);
    const na = Number.isFinite(ta) ? ta : 0;
    const nb = Number.isFinite(tb) ? tb : 0;
    return nb - na;
  });
}

function buildLightFallback(payload: VaultProgress): VaultProgress {
  return {
    ...payload,
    recordedSessions: [],
  };
}

function writeLocalFallback(payload: VaultProgress): { ok: boolean; error?: unknown } {
  if (typeof localStorage === 'undefined') return { ok: false };
  try {
    localStorage.setItem(LS_FALLBACK, JSON.stringify(buildLightFallback(payload)));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err };
  }
}

export async function loadVault(): Promise<VaultProgress> {
  const { db } = await openDb();
  if (db) {
    try {
      const hasDrivesStore = db.objectStoreNames.contains(DRIVES_STORE_NAME);
      const val = await new Promise<VaultProgress | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(KEY);
        req.onsuccess = () => resolve(req.result as VaultProgress | undefined);
        req.onerror = () => reject(req.error);
      });

      const storedDrivesRaw = hasDrivesStore
        ? await new Promise<unknown[]>((resolve, reject) => {
            const tx = db.transaction(DRIVES_STORE_NAME, 'readonly');
            const req = tx.objectStore(DRIVES_STORE_NAME).getAll();
            req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
            req.onerror = () => reject(req.error);
          })
        : [];

      const expandedDrives = storedDrivesRaw
        .map((raw) => expandRecordedSession(raw))
        .filter((s): s is RecordedDriveSession => s !== null);

      const legacyDrivesRaw = val && Array.isArray(val.recordedSessions) ? val.recordedSessions : [];
      const legacyDrives = legacyDrivesRaw
        .map((raw) => expandRecordedSession(raw))
        .filter((s): s is RecordedDriveSession => s !== null);

      // Safe atomic migration from legacy single-array record into individual compact drive records
      const seenIds = new Set(expandedDrives.map((d) => d.id));
      const toMigrate = legacyDrives.filter((d) => !seenIds.has(d.id));
      const needsLegacyCompactRewrite = storedDrivesRaw.some((raw) => !isCompactRecordedSession(raw));

      if (hasDrivesStore && (legacyDrivesRaw.length > 0 || needsLegacyCompactRewrite)) {
        try {
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction([STORE_NAME, DRIVES_STORE_NAME], 'readwrite');
            const driveStore = tx.objectStore(DRIVES_STORE_NAME);
            for (const s of toMigrate) {
              driveStore.put(compactRecordedSession(s));
            }
            if (needsLegacyCompactRewrite) {
              for (const s of expandedDrives) {
                driveStore.put(compactRecordedSession(s));
              }
            }
            if (val) {
              tx.objectStore(STORE_NAME).put({ ...val, recordedSessions: [] }, KEY);
            }
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
          });
        } catch {
          // Keep merged drives in memory even if migration write fails (will retry next load)
        }
      }

      const mergedDrives = sortSessionsNewestFirst([...toMigrate, ...expandedDrives]).slice(0, MAX_RECORDED_SESSIONS);

      if (val) {
        return {
          ...DEFAULT_PROGRESS,
          ...val,
          recordedSessions: mergedDrives,
          customScenarios: Array.isArray(val.customScenarios)
            ? val.customScenarios.slice(0, MAX_CUSTOM_SCENARIOS)
            : [],
          notebookEntries: Array.isArray(val.notebookEntries)
            ? val.notebookEntries.slice(0, MAX_NOTEBOOK_ENTRIES)
            : [],
          ppoModel: val.ppoModel ?? null,
        };
      }
      if (mergedDrives.length > 0) {
        return {
          ...DEFAULT_PROGRESS,
          recordedSessions: mergedDrives,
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

function finalizeSaveResult(
  wrotePrimary: boolean,
  wroteFallback: boolean,
  primaryError: unknown,
  fallbackError: unknown,
  hasDrives: boolean,
  savedAt: number
): VaultSaveResult {
  if (wrotePrimary) {
    return { ok: true, status: 'saved', savedAt, usedFallback: false };
  }

  if (wroteFallback) {
    if (hasDrives || isQuotaError(primaryError)) {
      return {
        ok: true,
        status: isQuotaError(primaryError) ? 'quota-exceeded' : 'saved',
        savedAt,
        usedFallback: true,
        errorMessage: isQuotaError(primaryError)
          ? 'Device storage is nearly full. Progress summary saved, but please download a backup file.'
          : 'Saved summary on this device using limited fallback storage. Download a backup file to keep saved drives safe.',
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
      errorMessage: 'Device storage is full. Delete old saved drives or download a backup file.',
    };
  }
  return {
    ok: false,
    status: 'save-failed',
    errorMessage: 'Could not save your latest changes on this device. Please download a backup file.',
  };
}

/**
 * Save ONLY learner metadata (units, stars, models, scenarios, notes) without rewriting saved drives.
 */
export async function saveVaultMeta(progress: VaultProgress): Promise<VaultSaveResult> {
  const boundedScenarios = (progress.customScenarios ?? []).slice(0, MAX_CUSTOM_SCENARIOS);
  const boundedNotes = (progress.notebookEntries ?? []).slice(0, MAX_NOTEBOOK_ENTRIES);
  const savedAt = Date.now();
  const metaPayload: VaultProgress = {
    ...progress,
    recordedSessions: [], // drives live as individual records in the drives store
    customScenarios: boundedScenarios,
    notebookEntries: boundedNotes,
    updatedAt: new Date(savedAt).toISOString(),
  };

  let primaryError: unknown = null;
  let wrotePrimary = false;
  const { db, error: openErr } = await openDb();
  if (openErr) primaryError = openErr;

  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(metaPayload, KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Device write failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('Device write was interrupted.'));
      });
      wrotePrimary = true;
    } catch (err) {
      primaryError = err;
    }
  }

  const fb = writeLocalFallback(metaPayload);
  return finalizeSaveResult(
    wrotePrimary,
    fb.ok,
    primaryError,
    fb.error,
    (progress.recordedSessions?.length ?? 0) > 0,
    savedAt
  );
}

/** Save a SINGLE recorded drive as its own compact record without rewriting any other drive. */
export async function saveRecordedDrive(session: RecordedDriveSession): Promise<VaultSaveResult> {
  const savedAt = Date.now();
  const compact = compactRecordedSession(session);
  let primaryError: unknown = null;
  let wrotePrimary = false;

  const { db, error: openErr } = await openDb();
  if (openErr) primaryError = openErr;

  if (db && db.objectStoreNames.contains(DRIVES_STORE_NAME)) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(DRIVES_STORE_NAME, 'readwrite');
        tx.objectStore(DRIVES_STORE_NAME).put(compact);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Drive write failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('Drive write was interrupted.'));
      });
      wrotePrimary = true;
    } catch (err) {
      primaryError = err;
    }
  }

  if (wrotePrimary) {
    return { ok: true, status: 'saved', savedAt, usedFallback: false };
  }
  return finalizeSaveResult(false, false, primaryError, undefined, true, savedAt);
}

/** Delete a SINGLE recorded drive record without rewriting any other drive. */
export async function deleteRecordedDrive(sessionId: string): Promise<VaultSaveResult> {
  const savedAt = Date.now();
  let primaryError: unknown = null;
  const { db, error: openErr } = await openDb();
  if (openErr) primaryError = openErr;

  if (db && db.objectStoreNames.contains(DRIVES_STORE_NAME)) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(DRIVES_STORE_NAME, 'readwrite');
        tx.objectStore(DRIVES_STORE_NAME).delete(sessionId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Drive delete failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('Drive delete was interrupted.'));
      });
      return { ok: true, status: 'saved', savedAt, usedFallback: false };
    } catch (err) {
      primaryError = err;
    }
  }
  return finalizeSaveResult(false, false, primaryError, undefined, false, savedAt);
}

/** Clear all saved drive records ONLY (leaves lessons, stars, models, scenarios, and notes untouched). */
export async function clearAllRecordedDrives(): Promise<VaultSaveResult> {
  const savedAt = Date.now();
  let primaryError: unknown = null;
  const { db, error: openErr } = await openDb();
  if (openErr) primaryError = openErr;

  if (db && db.objectStoreNames.contains(DRIVES_STORE_NAME)) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(DRIVES_STORE_NAME, 'readwrite');
        tx.objectStore(DRIVES_STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Clearing drives failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('Clearing drives was interrupted.'));
      });
      return { ok: true, status: 'saved', savedAt, usedFallback: false };
    } catch (err) {
      primaryError = err;
    }
  }
  return finalizeSaveResult(false, false, primaryError, undefined, false, savedAt);
}

/** Replace all drive records (used for full backup replace or full reset). */
export async function replaceRecordedDrives(sessions: RecordedDriveSession[]): Promise<VaultSaveResult> {
  const savedAt = Date.now();
  const bounded = sessions.slice(0, MAX_RECORDED_SESSIONS).map(compactRecordedSession);
  let primaryError: unknown = null;
  const { db, error: openErr } = await openDb();
  if (openErr) primaryError = openErr;

  if (db && db.objectStoreNames.contains(DRIVES_STORE_NAME)) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(DRIVES_STORE_NAME, 'readwrite');
        const store = tx.objectStore(DRIVES_STORE_NAME);
        store.clear();
        for (const item of bounded) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Drive sync failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('Drive sync was interrupted.'));
      });
      return { ok: true, status: 'saved', savedAt, usedFallback: false };
    } catch (err) {
      primaryError = err;
    }
  }
  return finalizeSaveResult(false, false, primaryError, undefined, bounded.length > 0, savedAt);
}

/**
 * Persist full learner progress (metadata + individual compact drive records).
 * Never swallows write failures or reports success before storage resolves.
 */
export async function saveVault(progress: VaultProgress): Promise<VaultSaveResult> {
  const boundedSessions = (progress.recordedSessions ?? []).slice(0, MAX_RECORDED_SESSIONS);
  const boundedScenarios = (progress.customScenarios ?? []).slice(0, MAX_CUSTOM_SCENARIOS);
  const boundedNotes = (progress.notebookEntries ?? []).slice(0, MAX_NOTEBOOK_ENTRIES);
  const savedAt = Date.now();
  const metaPayload: VaultProgress = {
    ...progress,
    recordedSessions: [],
    customScenarios: boundedScenarios,
    notebookEntries: boundedNotes,
    updatedAt: new Date(savedAt).toISOString(),
  };

  let primaryError: unknown = null;
  let wrotePrimary = false;

  const { db, error: openErr } = await openDb();
  if (openErr) primaryError = openErr;

  if (db) {
    try {
      const hasDrivesStore = db.objectStoreNames.contains(DRIVES_STORE_NAME);
      const stores = hasDrivesStore ? [STORE_NAME, DRIVES_STORE_NAME] : [STORE_NAME];
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(stores, 'readwrite');
        tx.objectStore(STORE_NAME).put(
          hasDrivesStore ? metaPayload : { ...metaPayload, recordedSessions: boundedSessions },
          KEY
        );
        if (hasDrivesStore) {
          const driveStore = tx.objectStore(DRIVES_STORE_NAME);
          driveStore.clear();
          for (const s of boundedSessions) {
            driveStore.put(compactRecordedSession(s));
          }
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Device write failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('Device write was interrupted.'));
      });
      wrotePrimary = true;
    } catch (err) {
      primaryError = err;
    }
  }

  const fb = writeLocalFallback(metaPayload);
  return finalizeSaveResult(
    wrotePrimary,
    fb.ok,
    primaryError,
    fb.error,
    boundedSessions.length > 0,
    savedAt
  );
}

export interface StorageBreakdown {
  drivesBytes: number;
  modelsAndProgressBytes: number;
  offlineAppFilesBytes: number | null;
  quotaBytes: number | null;
  storageLabel: string;
}

/** Estimate approximate device space used per plain-English category. */
export async function estimateVaultBreakdown(currentState: VaultProgress): Promise<StorageBreakdown> {
  const encoder = new TextEncoder();
  const drivesCompact = currentState.recordedSessions.slice(0, MAX_RECORDED_SESSIONS).map(compactRecordedSession);
  const drivesBytes = encoder.encode(JSON.stringify(drivesCompact)).length;

  const metaOnly: VaultProgress = {
    ...currentState,
    recordedSessions: [],
  };
  const modelsAndProgressBytes = encoder.encode(JSON.stringify(metaOnly)).length;

  let offlineAppFilesBytes: number | null = null;
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      const dnfKeys = keys.filter((k) => k.startsWith(OFFLINE_CACHE_PREFIX));
      let total = 0;
      for (const k of dnfKeys) {
        const cache = await caches.open(k);
        const requests = await cache.keys();
        for (const req of requests) {
          const res = await cache.match(req);
          if (!res) continue;
          const cl = res.headers.get('content-length');
          if (cl && /^\d+$/.test(cl)) {
            total += Number(cl);
          } else {
            try {
              const buf = await res.clone().arrayBuffer();
              total += buf.byteLength;
            } catch {
              // Skip unreadable opaque response
            }
          }
        }
      }
      offlineAppFilesBytes = total;
    } catch {
      offlineAppFilesBytes = null;
    }
  }

  let quotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === 'number') quotaBytes = est.quota;
    } catch {
      // Ignore unavailable quota estimate
    }
  }

  const storageLabel = typeof indexedDB !== 'undefined' ? 'Saved on this device' : 'Limited fallback storage';

  return {
    drivesBytes,
    modelsAndProgressBytes,
    offlineAppFilesBytes,
    quotaBytes,
    storageLabel,
  };
}

/** Delete ONLY cached offline app files (never touches learning progress, saved drives, models, or notes). */
export async function clearOfflineAppFiles(): Promise<{ ok: boolean; deletedCaches: number }> {
  if (typeof caches === 'undefined') {
    return { ok: false, deletedCaches: 0 };
  }
  try {
    const keys = await caches.keys();
    const targets = keys.filter((k) => k.startsWith(OFFLINE_CACHE_PREFIX));
    await Promise.all(targets.map((k) => caches.delete(k)));
    return { ok: true, deletedCaches: targets.length };
  } catch {
    return { ok: false, deletedCaches: 0 };
  }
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
