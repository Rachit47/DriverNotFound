import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';

export interface VaultProgress {
  completedUnits: string[]; // e.g. ["1.1", "1.2", ...]
  missionStars: Record<string, number>; // missionId -> 0..3
  learnerName: string;
  cloneModel: SerializedMlp | null;
  neatChampion: NeatGenome | null;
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
  dailyBestScore: 0,
  dailyBestDate: '',
  lens: 'plain',
  muted: false,
  updatedAt: new Date().toISOString(),
};

const DB_NAME = 'drivernotfound-vault';
const STORE_NAME = 'state';
const KEY = 'progress';
const LS_FALLBACK = 'dnf_vault_progress_v1';

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadVault(): Promise<VaultProgress> {
  const db = await openDb();
  if (db) {
    try {
      const val = await new Promise<VaultProgress | undefined>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(KEY);
        req.onsuccess = () => resolve(req.result as VaultProgress | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (val) return { ...DEFAULT_PROGRESS, ...val };
    } catch {
      // Fallback below
    }
  }
  try {
    const raw = localStorage.getItem(LS_FALLBACK);
    if (raw) return { ...DEFAULT_PROGRESS, ...JSON.parse(raw) };
  } catch {
    // Ignore
  }
  return { ...DEFAULT_PROGRESS };
}

export async function saveVault(progress: VaultProgress): Promise<void> {
  const payload = { ...progress, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(LS_FALLBACK, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(payload, KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore
    }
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
