import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';
import type { SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import { validateCustomScenario, type CustomScenario } from '../core/scenarioForge.ts';
import {
  compactRecordedSession,
  MAX_RECORDED_SESSIONS,
  validateRecordedSession,
  type NotebookEntry,
  type RecordedDriveSession,
  type VaultProgress,
} from './localVault.ts';

export const BACKUP_SCHEMA_VERSION = 2;
export const BACKUP_ENVELOPE_VERSION = 1;
export const APP_VERSION = '4.0.0-4a';
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit on raw/compressed backup file
export const MAX_DECOMPRESSED_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MB safety limit after decompression (zip-bomb guard)

export interface CompressedBackupEnvelope {
  format: 'drivernotfound-backup';
  envelope: 'gzip+base64';
  envelopeVersion: number;
  schemaVersion: number;
  backupVersion: number;
  appVersion: string;
  uncompressedBytes: number;
  data: string;
}

export interface DnfBackupPayload {
  format: 'drivernotfound-backup';
  schemaVersion: number;
  backupVersion: number;
  appVersion: string;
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
  recordedSessions: RecordedDriveSession[];
  ppoCheckpoint: SerializedPpoCheckpoint | null;
  customScenarios: CustomScenario[];
  notebookEntries: NotebookEntry[];
}

export interface BackupPreview {
  valid: true;
  payload: DnfBackupPayload;
  summary: {
    schemaVersion: number;
    backupVersion: number;
    appVersion: string;
    exportedAt: string;
    learnerName: string;
    unitsCount: number;
    starsTotal: number;
    hasClone: boolean;
    hasNeat: boolean;
    hasPpo: boolean;
    recordedSessions: number;
    customScenarios: number;
    notebookEntries: number;
    migratedFromV1: boolean;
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

function isValidPpoCheckpoint(cp: unknown): cp is SerializedPpoCheckpoint | null {
  if (cp === null || cp === undefined) return true;
  if (typeof cp !== 'object' || Array.isArray(cp)) return false;
  const obj = cp as Record<string, unknown>;
  if (obj.schemaVersion !== 1 && obj.schemaVersion !== 2) return false;
  if (
    typeof obj.inN !== 'number' ||
    typeof obj.hidN !== 'number' ||
    obj.inN < 1 ||
    obj.inN > 32 ||
    obj.hidN < 1 ||
    obj.hidN > 64 ||
    typeof obj.iterationsTrained !== 'number' ||
    !Number.isFinite(obj.iterationsTrained)
  ) {
    return false;
  }
  return (
    isFiniteNumberArray(obj.actorW1, 2048) &&
    isFiniteNumberArray(obj.actorB1, 128) &&
    isFiniteNumberArray(obj.actorW2, 512) &&
    isFiniteNumberArray(obj.actorB2, 16) &&
    isFiniteNumberArray(obj.logStd, 4) &&
    isFiniteNumberArray(obj.criticW1, 2048) &&
    isFiniteNumberArray(obj.criticB1, 128) &&
    isFiniteNumberArray(obj.criticW2, 128) &&
    isFiniteNumberArray(obj.criticB2, 8)
  );
}

function sanitizeNotebookEntry(raw: unknown): NotebookEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== 'string' || typeof o.title !== 'string') return null;
  return {
    id: o.id.slice(0, 64),
    title: o.title.trim().slice(0, 80) || 'Experiment',
    topic: typeof o.topic === 'string' ? o.topic.slice(0, 48) : 'Experiment',
    linkedUnitId: typeof o.linkedUnitId === 'string' ? o.linkedUnitId.slice(0, 16) : '',
    hypothesis: typeof o.hypothesis === 'string' ? o.hypothesis.slice(0, 300) : '',
    seed: typeof o.seed === 'number' && Number.isFinite(o.seed) ? Math.round(o.seed) : 0,
    policy: typeof o.policy === 'string' ? o.policy.slice(0, 32) : 'math',
    settingsSummary: typeof o.settingsSummary === 'string' ? o.settingsSummary.slice(0, 200) : '',
    observation: typeof o.observation === 'string' ? o.observation.slice(0, 400) : '',
    conclusion: typeof o.conclusion === 'string' ? o.conclusion.slice(0, 300) : '',
    createdAt: typeof o.createdAt === 'string' ? o.createdAt.slice(0, 40) : new Date().toISOString(),
  };
}

/** Build a validated versioned .dnf backup JSON payload from current device state. */
export function buildBackupPayload(
  progress: VaultProgress,
  extras?: Partial<Pick<DnfBackupPayload, 'recordedSessions' | 'ppoCheckpoint' | 'customScenarios' | 'notebookEntries'>>
): DnfBackupPayload {
  return {
    format: 'drivernotfound-backup',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    backupVersion: BACKUP_SCHEMA_VERSION,
    appVersion: APP_VERSION,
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

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array | null {
  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function supportsGzipStreams(): boolean {
  return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
}

async function gzipCompressBytes(input: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('gzip');
  const writer = cs.writable.getWriter();
  const writePromise = writer.write(input as BufferSource).then(() => writer.close());
  const reader = cs.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  await writePromise;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

async function gzipDecompressWithLimit(
  compressed: Uint8Array,
  maxBytes: number
): Promise<{ ok: true; text: string; byteLength: number } | { ok: false; error: string }> {
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  const writePromise = writer.write(compressed as BufferSource).then(() => writer.close()).catch(() => {});

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel('decompressed size limit exceeded').catch(() => {});
        await writer.abort('decompressed size limit exceeded').catch(() => {});
        return {
          ok: false,
          error: `Backup expands beyond the ${Math.round(maxBytes / (1024 * 1024))} MB safety limit and was blocked.`,
        };
      }
      chunks.push(value);
    }
    await writePromise;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return { ok: true, text: new TextDecoder().decode(out), byteLength: total };
  } catch {
    return { ok: false, error: 'Backup file could not be decompressed. It may be corrupted.' };
  }
}

/**
 * Synchronously serialize a backup payload to compact minified JSON with columnar drive frames.
 * Used as the direct payload inside gzip envelopes and as the automatic uncompressed fallback.
 */
export function serializeBackup(payload: DnfBackupPayload): string {
  const compactPayload = {
    ...payload,
    recordedSessions: payload.recordedSessions.slice(0, MAX_RECORDED_SESSIONS).map(compactRecordedSession),
  };
  return JSON.stringify(compactPayload);
}

/**
 * Serialize a backup payload using browser-native gzip compression wrapped in a clear JSON envelope.
 * Falls back automatically to compact uncompressed JSON when CompressionStream is unavailable.
 */
export async function serializeBackupAsync(
  payload: DnfBackupPayload
): Promise<{ text: string; compressed: boolean; byteLength: number; uncompressedBytes: number }> {
  const encoder = new TextEncoder();
  const compactJson = serializeBackup(payload);
  const rawBytes = encoder.encode(compactJson);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const gzBytes = await gzipCompressBytes(rawBytes);
      const envelope: CompressedBackupEnvelope = {
        format: 'drivernotfound-backup',
        envelope: 'gzip+base64',
        envelopeVersion: BACKUP_ENVELOPE_VERSION,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        backupVersion: BACKUP_SCHEMA_VERSION,
        appVersion: APP_VERSION,
        uncompressedBytes: rawBytes.byteLength,
        data: bytesToBase64(gzBytes),
      };
      const text = JSON.stringify(envelope);
      return {
        text,
        compressed: true,
        byteLength: encoder.encode(text).length,
        uncompressedBytes: rawBytes.byteLength,
      };
    } catch {
      // Fall back to compact uncompressed JSON below
    }
  }

  return {
    text: compactJson,
    compressed: false,
    byteLength: rawBytes.byteLength,
    uncompressedBytes: rawBytes.byteLength,
  };
}

/**
 * Strictly validate an imported uncompressed .dnf backup JSON string (legacy v1, v2, or compact v2).
 * Rejects oversized files, wrong schema versions, non-finite weights, or unsafe shapes.
 */
export function parseAndValidateBackup(raw: string, maxByteLimit: number = MAX_BACKUP_BYTES): BackupParseResult {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Backup content must be plain JSON text.' };
  }
  const byteLen = new TextEncoder().encode(raw).length;
  if (byteLen === 0) {
    return { valid: false, error: 'Backup file is empty.' };
  }
  if (byteLen > maxByteLimit) {
    const limitMb = Math.round(maxByteLimit / (1024 * 1024));
    return {
      valid: false,
      error: `Backup exceeds the ${limitMb} MB safety limit (${(byteLen / (1024 * 1024)).toFixed(2)} MB).`,
    };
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
  if (root.envelope === 'gzip+base64') {
    return { valid: false, error: 'This backup is compressed. Please use the async backup importer.' };
  }
  return validateBackupObject(root);
}

/**
 * Validate an imported .dnf backup supporting BOTH compressed gzip+base64 envelopes
 * and legacy uncompressed v1/v2 JSON backups, with strict streaming post-decompression size limits.
 */
export async function parseAndValidateBackupAsync(raw: string | ArrayBuffer | Uint8Array): Promise<BackupParseResult> {
  let text: string;
  if (typeof raw === 'string') {
    text = raw;
  } else {
    const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
    if (bytes.byteLength === 0) {
      return { valid: false, error: 'Backup file is empty.' };
    }
    if (bytes.byteLength > MAX_DECOMPRESSED_BACKUP_BYTES) {
      return {
        valid: false,
        error: `Backup exceeds the ${Math.round(MAX_DECOMPRESSED_BACKUP_BYTES / (1024 * 1024))} MB safety limit.`,
      };
    }
    text = new TextDecoder().decode(bytes);
  }

  const byteLen = new TextEncoder().encode(text).length;
  if (byteLen === 0) {
    return { valid: false, error: 'Backup file is empty.' };
  }
  if (byteLen > MAX_DECOMPRESSED_BACKUP_BYTES) {
    return {
      valid: false,
      error: `Backup exceeds the ${Math.round(MAX_DECOMPRESSED_BACKUP_BYTES / (1024 * 1024))} MB safety limit (${(byteLen / (1024 * 1024)).toFixed(2)} MB).`,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { valid: false, error: 'Backup file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Backup root must be a JSON object.' };
  }

  const root = parsed as Record<string, unknown>;
  if (root.envelope === 'gzip+base64') {
    if (root.format !== 'drivernotfound-backup') {
      return { valid: false, error: 'Unrecognized backup format.' };
    }
    if (byteLen > MAX_BACKUP_BYTES) {
      return {
        valid: false,
        error: `Compressed backup exceeds the 5 MB safety limit (${(byteLen / (1024 * 1024)).toFixed(2)} MB).`,
      };
    }
    if (root.envelopeVersion !== BACKUP_ENVELOPE_VERSION) {
      return { valid: false, error: `Unsupported backup envelope version (${String(root.envelopeVersion)}).` };
    }
    if (typeof root.uncompressedBytes === 'number' && root.uncompressedBytes > MAX_DECOMPRESSED_BACKUP_BYTES) {
      return {
        valid: false,
        error: `Backup exceeds the ${Math.round(MAX_DECOMPRESSED_BACKUP_BYTES / (1024 * 1024))} MB safety limit after unpacking.`,
      };
    }
    if (typeof root.data !== 'string' || root.data.length === 0) {
      return { valid: false, error: 'Compressed backup is missing its data payload.' };
    }
    if (typeof DecompressionStream === 'undefined') {
      return {
        valid: false,
        error: 'This browser cannot open compressed backups. Please open it in a newer browser.',
      };
    }
    const compressedBytes = base64ToBytes(root.data);
    if (!compressedBytes || compressedBytes.byteLength === 0) {
      return { valid: false, error: 'Compressed backup data is corrupted.' };
    }
    const decomp = await gzipDecompressWithLimit(compressedBytes, MAX_DECOMPRESSED_BACKUP_BYTES);
    if (!decomp.ok) {
      return { valid: false, error: decomp.error };
    }
    return parseAndValidateBackup(decomp.text, MAX_DECOMPRESSED_BACKUP_BYTES);
  }

  // Legacy uncompressed v1/v2 or compact uncompressed v2 JSON
  return validateBackupObject(root);
}

function validateBackupObject(root: Record<string, unknown>): BackupParseResult {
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
  if (!isValidPpoCheckpoint(root.ppoCheckpoint ?? null)) {
    return { valid: false, error: 'Saved PPO model failed shape or finite-number validation.' };
  }

  const migratedFromV1 = root.schemaVersion === 1;
  const cleanSessions = Array.isArray(root.recordedSessions)
    ? root.recordedSessions
        .slice(0, 20)
        .map((x) => validateRecordedSession(x))
        .filter((x): x is RecordedDriveSession => x !== null)
    : [];
  const cleanScenarios = Array.isArray(root.customScenarios)
    ? root.customScenarios
        .slice(0, 50)
        .map((x) => validateCustomScenario(x))
        .filter((x): x is CustomScenario => x !== null)
    : [];
  const cleanNotes = Array.isArray(root.notebookEntries)
    ? root.notebookEntries
        .slice(0, 200)
        .map((x) => sanitizeNotebookEntry(x))
        .filter((x): x is NotebookEntry => x !== null)
    : [];

  const dailyBestScore =
    typeof p.dailyBestScore === 'number' && Number.isFinite(p.dailyBestScore)
      ? Math.max(0, Math.min(1000000, p.dailyBestScore))
      : 0;

  const learnerName =
    typeof p.learnerName === 'string' ? p.learnerName.trim().slice(0, 40) || 'Cadet Unit-404' : 'Cadet Unit-404';

  const payload: DnfBackupPayload = {
    format: 'drivernotfound-backup',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    backupVersion: BACKUP_SCHEMA_VERSION,
    appVersion: typeof root.appVersion === 'string' ? root.appVersion.slice(0, 32) : 'legacy',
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
    recordedSessions: cleanSessions,
    ppoCheckpoint: (root.ppoCheckpoint as SerializedPpoCheckpoint | null | undefined) ?? null,
    customScenarios: cleanScenarios,
    notebookEntries: cleanNotes,
  };

  const starsTotal = Object.values(safeStars).reduce((a, b) => a + b, 0);

  return {
    valid: true,
    payload,
    summary: {
      schemaVersion: payload.schemaVersion,
      backupVersion: payload.backupVersion,
      appVersion: payload.appVersion,
      exportedAt: payload.exportedAt,
      learnerName: payload.progress.learnerName,
      unitsCount: payload.progress.completedUnits.length,
      starsTotal,
      hasClone: payload.progress.cloneModel !== null,
      hasNeat: payload.progress.neatChampion !== null,
      hasPpo: payload.ppoCheckpoint !== null,
      recordedSessions: payload.recordedSessions.length,
      customScenarios: payload.customScenarios.length,
      notebookEntries: payload.notebookEntries.length,
      migratedFromV1,
    },
  };
}

/** Estimate current browser storage health using StorageManager when available. */
export async function estimateStorageHealth(): Promise<{
  backend: 'IndexedDB' | 'localStorage';
  label: string;
  usedKb: number | null;
  quotaMb: number | null;
  persisted: boolean | null;
}> {
  const hasFullStore = typeof indexedDB !== 'undefined';
  const backend = hasFullStore ? 'IndexedDB' : 'localStorage';
  const label = hasFullStore ? 'Saved on this device' : 'Limited fallback storage';
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : null;
      return {
        backend,
        label,
        usedKb: est.usage !== undefined ? Math.round(est.usage / 1024) : null,
        quotaMb: est.quota !== undefined ? Math.round(est.quota / (1024 * 1024)) : null,
        persisted,
      };
    } catch {
      // Feature unavailable in this browsing mode
    }
  }
  return { backend, label, usedKb: null, quotaMb: null, persisted: null };
}
