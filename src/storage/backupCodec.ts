import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';
import type { VaultProgress } from './localVault.ts';

export const BACKUP_SCHEMA_VERSION = 2;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

export interface DnfBackupPayload {
  format: 'drivernotfound-backup';
  schemaVersion: number;
  exportedAt: string;
  progress: {
    learnerName: string;
    completedUnits: string[];
    missionStars: Record<string, number>;
    dailyBestScore: number;
    dailyBestDate: string;
    lens: 'plain' | 'engineer';
    muted: boolean;
    cloneModel: SerializedMlp | null;
    neatChampion: NeatGenome | null;
  };
  /** Forward-compatible containers populated in Phases C–E */
  recordedSessions: unknown[];
  ppoCheckpoint: unknown | null;
  customScenarios: unknown[];
  notebookEntries: unknown[];
}

export interface BackupPreview {
  valid: true;
  payload: DnfBackupPayload;
  summary: {
    schemaVersion: number;
    exportedAt: string;
    learnerName: string;
    unitsCount: number;
    starsTotal: number;
    hasClone: boolean;
    hasNeat: boolean;
    recordedSessions: number;
    customScenarios: number;
    notebookEntries: number;
  };
}

export interface BackupError {
  valid: false;
  error: string;
}

export type BackupParseResult = BackupPreview | BackupError;

function isFiniteNumberArray(arr: unknown, maxLen: number): arr is number[] {
  if (!Array.isArray(arr) || arr.length > maxLen) return false;
  return arr.every((v) => typeof v === 'number' && Number.isFinite(v));
}

function isValidCloneModel(m: unknown): m is SerializedMlp | null {
  if (m === null || m === undefined) return true;
  if (typeof m !== 'object') return false;
  const obj = m as Record<string, unknown>;
  if (
    typeof obj.inputSize !== 'number' ||
    typeof obj.hiddenSize !== 'number' ||
    typeof obj.outputSize !== 'number' ||
    obj.inputSize < 1 ||
    obj.inputSize > 64 ||
    obj.hiddenSize < 1 ||
    obj.hiddenSize > 128 ||
    obj.outputSize < 1 ||
    obj.outputSize > 16
  ) {
    return false;
  }
  return (
    isFiniteNumberArray(obj.w1, 10000) &&
    isFiniteNumberArray(obj.b1, 256) &&
    isFiniteNumberArray(obj.w2, 10000) &&
    isFiniteNumberArray(obj.b2, 64)
  );
}

function isValidNeatGenome(g: unknown): g is NeatGenome | null {
  if (g === null || g === undefined) return true;
  if (typeof g !== 'object') return false;
  const obj = g as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    !Array.isArray(obj.nodes) ||
    !Array.isArray(obj.connections) ||
    obj.nodes.length > 500 ||
    obj.connections.length > 2000
  ) {
    return false;
  }
  if (typeof obj.fitness !== 'number' || !Number.isFinite(obj.fitness)) return false;
  return true;
}

/** Build a validated versioned .dnf backup JSON string from current vault state. */
export function buildBackupPayload(
  progress: VaultProgress,
  extras?: Partial<Pick<DnfBackupPayload, 'recordedSessions' | 'ppoCheckpoint' | 'customScenarios' | 'notebookEntries'>>
): DnfBackupPayload {
  return {
    format: 'drivernotfound-backup',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    progress: {
      learnerName: progress.learnerName.slice(0, 40) || 'Cadet Unit-404',
      completedUnits: Array.from(new Set(progress.completedUnits)).slice(0, 64),
      missionStars: { ...progress.missionStars },
      dailyBestScore: Number.isFinite(progress.dailyBestScore) ? progress.dailyBestScore : 0,
      dailyBestDate: typeof progress.dailyBestDate === 'string' ? progress.dailyBestDate.slice(0, 32) : '',
      lens: progress.lens === 'engineer' ? 'engineer' : 'plain',
      muted: Boolean(progress.muted),
      cloneModel: progress.cloneModel ?? null,
      neatChampion: progress.neatChampion ?? null,
    },
    recordedSessions: Array.isArray(extras?.recordedSessions)
      ? extras.recordedSessions.slice(0, 20)
      : progress.recordedSessions.slice(0, 20),
    ppoCheckpoint: extras?.ppoCheckpoint ?? progress.ppoModel ?? null,
    customScenarios: Array.isArray(extras?.customScenarios)
      ? extras.customScenarios.slice(0, 50)
      : (progress.customScenarios ?? []).slice(0, 50),
    notebookEntries: Array.isArray(extras?.notebookEntries)
      ? extras.notebookEntries.slice(0, 200)
      : (progress.notebookEntries ?? []).slice(0, 200),
  };
}

export function serializeBackup(payload: DnfBackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

/**
 * Strictly validate an imported .dnf backup JSON string.
 * Rejects oversized files, wrong schema versions, non-finite weights, or unsafe shapes.
 */
export function parseAndValidateBackup(raw: string): BackupParseResult {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Backup content must be plain JSON text.' };
  }
  const byteLen = new TextEncoder().encode(raw).length;
  if (byteLen === 0) {
    return { valid: false, error: 'Backup file is empty.' };
  }
  if (byteLen > MAX_BACKUP_BYTES) {
    return { valid: false, error: `Backup exceeds the 5 MB safety limit (${(byteLen / (1024 * 1024)).toFixed(2)} MB).` };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { valid: false, error: 'Backup file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Backup root must be a JSON object.' };
  }

  const root = parsed as Record<string, unknown>;
  if (root.format !== 'drivernotfound-backup') {
    return { valid: false, error: 'Unrecognized backup format (expected "drivernotfound-backup").' };
  }
  if (typeof root.schemaVersion !== 'number' || root.schemaVersion < 1 || root.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return { valid: false, error: `Unsupported backup schemaVersion (${String(root.schemaVersion)}).` };
  }
  if (!root.progress || typeof root.progress !== 'object' || Array.isArray(root.progress)) {
    return { valid: false, error: 'Backup is missing a valid "progress" object.' };
  }

  const p = root.progress as Record<string, unknown>;
  if (!Array.isArray(p.completedUnits) || p.completedUnits.length > 64 || !p.completedUnits.every((x) => typeof x === 'string')) {
    return { valid: false, error: 'completedUnits must be an array of at most 64 unit IDs.' };
  }

  const safeStars: Record<string, number> = {};
  if (p.missionStars && typeof p.missionStars === 'object' && !Array.isArray(p.missionStars)) {
    for (const [k, v] of Object.entries(p.missionStars as Record<string, unknown>)) {
      if (typeof k === 'string' && k.length <= 24 && typeof v === 'number' && Number.isFinite(v)) {
        safeStars[k] = Math.max(0, Math.min(3, Math.round(v)));
      }
    }
  }

  if (!isValidCloneModel(p.cloneModel ?? null)) {
    return { valid: false, error: 'Saved Clone MLP failed shape or finite-number validation.' };
  }
  if (!isValidNeatGenome(p.neatChampion ?? null)) {
    return { valid: false, error: 'Saved NEAT Champion failed structural validation.' };
  }

  const dailyBestScore =
    typeof p.dailyBestScore === 'number' && Number.isFinite(p.dailyBestScore)
      ? Math.max(0, Math.min(1000000, p.dailyBestScore))
      : 0;

  const learnerName =
    typeof p.learnerName === 'string' ? p.learnerName.trim().slice(0, 40) || 'Cadet Unit-404' : 'Cadet Unit-404';

  const payload: DnfBackupPayload = {
    format: 'drivernotfound-backup',
    schemaVersion: root.schemaVersion,
    exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt.slice(0, 40) : new Date().toISOString(),
    progress: {
      learnerName,
      completedUnits: Array.from(new Set(p.completedUnits as string[])),
      missionStars: safeStars,
      dailyBestScore,
      dailyBestDate: typeof p.dailyBestDate === 'string' ? p.dailyBestDate.slice(0, 32) : '',
      lens: p.lens === 'engineer' ? 'engineer' : 'plain',
      muted: Boolean(p.muted),
      cloneModel: (p.cloneModel as SerializedMlp | null | undefined) ?? null,
      neatChampion: (p.neatChampion as NeatGenome | null | undefined) ?? null,
    },
    recordedSessions: Array.isArray(root.recordedSessions) ? root.recordedSessions.slice(0, 20) : [],
    ppoCheckpoint: root.ppoCheckpoint ?? null,
    customScenarios: Array.isArray(root.customScenarios) ? root.customScenarios.slice(0, 50) : [],
    notebookEntries: Array.isArray(root.notebookEntries) ? root.notebookEntries.slice(0, 200) : [],
  };

  const starsTotal = Object.values(safeStars).reduce((a, b) => a + b, 0);

  return {
    valid: true,
    payload,
    summary: {
      schemaVersion: payload.schemaVersion,
      exportedAt: payload.exportedAt,
      learnerName: payload.progress.learnerName,
      unitsCount: payload.progress.completedUnits.length,
      starsTotal,
      hasClone: payload.progress.cloneModel !== null,
      hasNeat: payload.progress.neatChampion !== null,
      recordedSessions: payload.recordedSessions.length,
      customScenarios: payload.customScenarios.length,
      notebookEntries: payload.notebookEntries.length,
    },
  };
}

/** Estimate current browser storage health using StorageManager when available. */
export async function estimateStorageHealth(): Promise<{
  backend: 'IndexedDB' | 'localStorage';
  usedKb: number | null;
  quotaMb: number | null;
}> {
  const backend = typeof indexedDB !== 'undefined' ? 'IndexedDB' : 'localStorage';
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        backend,
        usedKb: est.usage !== undefined ? Math.round(est.usage / 1024) : null,
        quotaMb: est.quota !== undefined ? Math.round(est.quota / (1024 * 1024)) : null,
      };
    } catch {
      // Ignore
    }
  }
  return { backend, usedKb: null, quotaMb: null };
}
