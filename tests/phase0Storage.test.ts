import { describe, expect, it } from 'vitest';
import {
  buildBackupPayload,
  MAX_BACKUP_BYTES,
  MAX_DECOMPRESSED_BACKUP_BYTES,
  parseAndValidateBackup,
  parseAndValidateBackupAsync,
  serializeBackup,
  serializeBackupAsync,
} from '../src/storage/backupCodec.ts';
import {
  clearOfflineAppFiles,
  compactRecordedSession,
  expandRecordedSession,
  findOldestRecordedSession,
  MAX_RECORDED_SESSIONS,
  OFFLINE_CACHE_PREFIX,
  type RecordedDriveFrame,
  type RecordedDriveSession,
  type VaultProgress,
} from '../src/storage/localVault.ts';
import { Mulberry32 } from '../src/core/prng.ts';
import { Float32Mlp } from '../src/ai/behavioralCloning.ts';
import { PpoTrainer, DEFAULT_PPO_REWARDS } from '../src/ai/ppoTrainer.ts';
import { STARTER_NEAT_CHAMPION } from '../src/ai/starterChampion.ts';

function makeFullLengthDrive(index: number, frameCount = 2400): RecordedDriveSession {
  const rng = new Mulberry32(1000 + index * 97);
  const weatherList = ['dry', 'wet', 'fog', 'monsoon'] as const;
  const weather = weatherList[index % weatherList.length];
  const mu = weather === 'dry' ? 0.85 : weather === 'wet' ? 0.58 : weather === 'fog' ? 0.78 : 0.42;
  const frames: RecordedDriveFrame[] = [];
  for (let i = 0; i < frameCount; i++) {
    const t = i * 0.1;
    frames.push({
      features: [
        Math.sin(t * 0.4 + index) * 0.8 + (rng.next() - 0.5) * 0.05,
        Math.cos(t * 0.3) * 0.6 + (rng.next() - 0.5) * 0.04,
        (rng.next() - 0.5) * 0.5,
        0.2 + 0.6 * Math.abs(Math.sin(t * 0.15)),
        0.15 + 0.5 * Math.abs(Math.cos(t * 0.2)),
        0.3 + 0.4 * Math.sin(t * 0.1 + index),
        Math.max(-1, Math.min(1, Math.sin(t * 0.25) * 0.9)),
        0.4 + 0.3 * Math.cos(t * 0.12),
        mu,
      ],
      steer: Math.max(-1, Math.min(1, Math.sin(t * 0.35 + index) * 0.45)),
      throttle: Math.max(-1, Math.min(1, 0.35 + 0.5 * Math.cos(t * 0.18))),
      speedKmh: Number((42 + 18 * Math.sin(t * 0.1 + index)).toFixed(1)),
      mu,
      weather,
      seed: 1000 + index,
      timestampMs: i * 100,
    });
  }
  return {
    id: `rec-full-${index}`,
    label: `Hyderabad · ${frameCount}f #${index}`,
    corridorId: 'hyderabad-orr',
    weather,
    seed: 1000 + index,
    createdAt: new Date(Date.UTC(2026, 11, 1 + index, 10, 0, 0)).toISOString(),
    frames,
  };
}

function makeVaultWithDrives(count: number, frameCount = 2400): VaultProgress {
  const drives = Array.from({ length: count }, (_, i) => makeFullLengthDrive(i, frameCount));
  const ppo = new PpoTrainer(3311).serialize(DEFAULT_PPO_REWARDS, { trainingMode: 'full-sim' });
  return {
    completedUnits: ['1.1', '1.2', '1.3', '2.1', '3.1', '4.1'],
    missionStars: { m1: 3, m2: 2, m3: 3 },
    learnerName: 'Aarav',
    cloneModel: new Float32Mlp(9, 12, 2, new Mulberry32(42)).serialize(),
    neatChampion: STARTER_NEAT_CHAMPION,
    ppoModel: ppo,
    recordedSessions: drives,
    customScenarios: [],
    notebookEntries: [],
    dailyBestScore: 640,
    dailyBestDate: '2026-12-30',
    lens: 'plain',
    muted: false,
    updatedAt: '2026-12-30T10:00:00.000Z',
  };
}

describe('Phase 0 — Storage Safety, Backup Symmetry & Cache Versioning', () => {
  it('round-trips 1, 5, and 20 full-length drives (compact JSON & gzip+base64) cleanly under 10 MB', async () => {
    const encoder = new TextEncoder();
    for (const count of [1, 5, 20]) {
      const payload = buildBackupPayload(makeVaultWithDrives(count, 2400));

      // Compact uncompressed JSON round-trip
      const compactText = serializeBackup(payload);
      const compactBytes = encoder.encode(compactText).length;
      const syncParsed = parseAndValidateBackup(compactText);
      expect(syncParsed.valid, `compact ${count}-drive backup should import cleanly`).toBe(true);
      expect(compactBytes).toBeLessThan(MAX_DECOMPRESSED_BACKUP_BYTES);

      // Gzip+base64 envelope round-trip
      const gzOut = await serializeBackupAsync(payload);
      const asyncParsed = await parseAndValidateBackupAsync(gzOut.text);
      console.log(
        `[AFTER BACKUP] ${count} full-length drive(s): compact=${compactBytes} B (${(compactBytes / (1024 * 1024)).toFixed(3)} MB) | gzip=${gzOut.compressed} ${gzOut.byteLength} B (${(gzOut.byteLength / (1024 * 1024)).toFixed(3)} MB) | syncValid=${syncParsed.valid} | asyncValid=${asyncParsed.valid}`
      );
      expect(gzOut.byteLength).toBeLessThan(MAX_BACKUP_BYTES);
      expect(gzOut.uncompressedBytes).toBeLessThan(MAX_DECOMPRESSED_BACKUP_BYTES);
      expect(asyncParsed.valid, `gzip ${count}-drive backup should import cleanly`).toBe(true);
      if (asyncParsed.valid) {
        expect(asyncParsed.summary.recordedSessions).toBe(count);
        expect(asyncParsed.payload.recordedSessions[0].frames.length).toBe(2400);
        expect(asyncParsed.summary.hasClone).toBe(true);
        expect(asyncParsed.summary.hasNeat).toBe(true);
        expect(asyncParsed.summary.hasPpo).toBe(true);
      }
    }
  }, 15_000);

  it('compacts and expands drive frames losslessly within rounding tolerance including mixed weather/seed', () => {
    const original = makeFullLengthDrive(0, 120);
    // Mix weather & seed on one frame to verify optional columns
    original.frames[55].weather = 'monsoon';
    original.frames[55].seed = 9999;

    const compact = compactRecordedSession(original);
    expect(compact.c).toBe(1);
    expect(compact.w).toBeDefined();
    expect(compact.sd).toBeDefined();

    const expanded = expandRecordedSession(compact);
    expect(expanded).not.toBeNull();
    expect(expanded!.frames.length).toBe(120);
    expect(expanded!.frames[55].weather).toBe('monsoon');
    expect(expanded!.frames[55].seed).toBe(9999);
    expect(expanded!.frames[119].timestampMs).toBe(original.frames[119].timestampMs);
    for (let j = 0; j < 9; j++) {
      expect(Math.abs(expanded!.frames[10].features[j] - original.frames[10].features[j])).toBeLessThanOrEqual(0.0001);
    }
    expect(Math.abs(expanded!.frames[10].steer - original.frames[10].steer)).toBeLessThanOrEqual(0.001);
    expect(Math.abs(expanded!.frames[10].throttle - original.frames[10].throttle)).toBeLessThanOrEqual(0.001);

    // Uniform drive omits optional weather/seed columns
    const uniform = makeFullLengthDrive(1, 50);
    const uniformCompact = compactRecordedSession(uniform);
    expect(uniformCompact.w).toBeUndefined();
    expect(uniformCompact.sd).toBeUndefined();
  });

  it('imports legacy uncompressed v2 backup (verbose object frames) and legacy v1 backup cleanly', async () => {
    const legacyDrive = makeFullLengthDrive(2, 60);
    const legacyV2Obj = buildBackupPayload(makeVaultWithDrives(0));
    const legacyV2String = JSON.stringify(
      {
        ...legacyV2Obj,
        recordedSessions: [legacyDrive],
      },
      null,
      2
    );

    const syncRes = parseAndValidateBackup(legacyV2String);
    const asyncRes = await parseAndValidateBackupAsync(legacyV2String);
    expect(syncRes.valid).toBe(true);
    expect(asyncRes.valid).toBe(true);
    if (asyncRes.valid) {
      expect(asyncRes.summary.recordedSessions).toBe(1);
      expect(asyncRes.payload.recordedSessions[0].frames.length).toBe(60);
      expect(asyncRes.summary.migratedFromV1).toBe(false);
    }

    const legacyV1String = JSON.stringify({
      format: 'drivernotfound-backup',
      schemaVersion: 1,
      progress: {
        learnerName: 'Old Cadet',
        completedUnits: ['1.1'],
        missionStars: { m1: 2 },
      },
    });
    const v1Res = await parseAndValidateBackupAsync(legacyV1String);
    expect(v1Res.valid).toBe(true);
    if (v1Res.valid) {
      expect(v1Res.summary.migratedFromV1).toBe(true);
      expect(v1Res.summary.unitsCount).toBe(1);
    }
  });

  it('falls back to compact uncompressed JSON cleanly when CompressionStream is unavailable', async () => {
    const origCS = globalThis.CompressionStream;
    // @ts-expect-error simulating older browser without CompressionStream
    globalThis.CompressionStream = undefined;
    try {
      const payload = buildBackupPayload(makeVaultWithDrives(2, 200));
      const out = await serializeBackupAsync(payload);
      expect(out.compressed).toBe(false);
      const parsed = await parseAndValidateBackupAsync(out.text);
      expect(parsed.valid).toBe(true);
      if (parsed.valid) {
        expect(parsed.summary.recordedSessions).toBe(2);
      }
    } finally {
      globalThis.CompressionStream = origCS;
    }
  });

  it('blocks gzip zip-bomb payloads that expand beyond the 10 MB post-decompression limit', async () => {
    // 11 MB of highly compressible zeros -> tiny gzip (~11 KB) but huge decompressed payload
    const bombRaw = new Uint8Array(11 * 1024 * 1024);
    bombRaw.fill(0x20); // spaces
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    const writeP = writer.write(bombRaw).then(() => writer.close());
    const reader = cs.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    await writeP;
    const gz = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      gz.set(c, offset);
      offset += c.byteLength;
    }
    let binary = '';
    for (let i = 0; i < gz.length; i++) binary += String.fromCharCode(gz[i]);
    const b64 = btoa(binary);

    // Deliberately lie about uncompressedBytes in the header to test streaming abort defense!
    const spoofedEnvelope = JSON.stringify({
      format: 'drivernotfound-backup',
      envelope: 'gzip+base64',
      envelopeVersion: 1,
      schemaVersion: 2,
      backupVersion: 2,
      appVersion: '4.0.0-4a',
      uncompressedBytes: 512,
      data: b64,
    });

    const res = await parseAndValidateBackupAsync(spoofedEnvelope);
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.error).toMatch(/10 MB safety limit/i);
    }
  });

  it('finds the truly oldest saved drive before 21st-drive eviction', () => {
    const sessions = Array.from({ length: MAX_RECORDED_SESSIONS }, (_, i) => makeFullLengthDrive(i, 10));
    // Shuffle order to verify timestamp comparison rather than index assumption
    const reordered = [sessions[10], sessions[3], sessions[0], ...sessions.slice(4, 10), sessions[1], sessions[2], ...sessions.slice(11)];
    const oldest = findOldestRecordedSession(reordered);
    expect(oldest?.id).toBe('rec-full-0');
  });

  it('clearOfflineAppFiles deletes only dnf-shell-* caches and preserves unrelated caches', async () => {
    const deleted: string[] = [];
    const origCaches = (globalThis as { caches?: CacheStorage }).caches;
    (globalThis as { caches?: unknown }).caches = {
      keys: async () => [`${OFFLINE_CACHE_PREFIX}old-1`, `${OFFLINE_CACHE_PREFIX}new-2`, 'unrelated-app-cache'],
      delete: async (k: string) => {
        deleted.push(k);
        return true;
      },
    };
    try {
      const res = await clearOfflineAppFiles();
      expect(res.ok).toBe(true);
      expect(res.deletedCaches).toBe(2);
      expect(deleted).toEqual([`${OFFLINE_CACHE_PREFIX}old-1`, `${OFFLINE_CACHE_PREFIX}new-2`]);
    } finally {
      (globalThis as { caches?: CacheStorage }).caches = origCaches;
    }
  });

});
