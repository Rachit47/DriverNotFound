import { beforeEach, describe, expect, it } from 'vitest';
import { getDailyIstSeed, getIstDayNumber } from '../src/core/prng.ts';
import { buildDailyConfig } from '../src/core/scenarios.ts';
import {
  readLocalAnalytics,
  resetLocalAnalytics,
  setLocalAnalyticsEnabled,
  trackLocalEvent,
} from '../src/utils/localAnalytics.ts';
import {
  formatBeatMyRoadUrl,
  formatChapterShareText,
  formatDailyShareText,
} from '../src/utils/shareText.ts';
import { decodeReplayParams } from '../src/utils/urlCodec.ts';

// Minimal in-memory localStorage mock for Node test environment
const mem = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, v); },
    removeItem: (k: string) => { mem.delete(k); },
    clear: () => { mem.clear(); },
  },
});

describe('Phase 6 — Share & Return (§9) + IST Daily Road', () => {
  beforeEach(() => {
    mem.clear();
  });

  it('switches Daily Road seed at midnight IST (18:30 UTC), not midnight UTC', () => {
    // 2026-12-30 18:20 UTC = 2026-12-30 23:50 IST
    const beforeIstMidnight = new Date('2026-12-30T18:20:00Z');
    // 2026-12-30 18:40 UTC = 2026-12-31 00:10 IST
    const afterIstMidnight = new Date('2026-12-30T18:40:00Z');

    const a = getDailyIstSeed(beforeIstMidnight);
    const b = getDailyIstSeed(afterIstMidnight);
    expect(a.dateKey).toBe('2026-12-30');
    expect(b.dateKey).toBe('2026-12-31');
    expect(a.seed).not.toBe(b.seed);
    expect(getIstDayNumber(afterIstMidnight)).toBe(getIstDayNumber(beforeIstMidnight) + 1);

    // Same instant produces identical Daily config seed
    const c1 = buildDailyConfig(['math'], afterIstMidnight);
    const c2 = buildDailyConfig(['math'], afterIstMidnight);
    expect(c1.config.seed).toBe(c2.config.seed);
    expect(c1.dateKey).toBe('2026-12-31');
  });

  it('formats Daily share text, chapter summary, and round-trips Beat My Road URL', () => {
    const url = formatBeatMyRoadUrl('https://drivernotfound.vercel.app/', {
      seed: 424242,
      mode: 'daily',
      preset: 'nh-909',
      weather: 'monsoon',
      focus: 'math',
      lens: 'plain',
    });
    expect(url.startsWith('https://drivernotfound.vercel.app/play?')).toBe(true);
    const decoded = decodeReplayParams(url.slice(url.indexOf('?')));
    expect(decoded.seed).toBe(424242);
    expect(decoded.preset).toBe('nh-909');
    expect(decoded.weather).toBe('monsoon');

    const dailyTxt = formatDailyShareText({ dayNum: 12, outcomeLine: 'stopped 2 m short', stars: 2, url });
    expect(dailyTxt).toBe(`Day 12 | stopped 2 m short | 2 of 3 stars — ${url}`);

    const chTxt = formatChapterShareText({
      chapterNum: 1,
      chapterTitle: 'Stop in time',
      unitsDone: 7,
      totalUnits: 7,
      url: 'https://drivernotfound.vercel.app/academy/module-1',
    });
    expect(chTxt).toContain('Chapter 1');
    expect(chTxt).toContain('7 of 7');
  });

  it('tracks the 4 privacy-friendly local events, honours opt-out, and resets cleanly', () => {
    trackLocalEvent('first_brake');
    trackLocalEvent('first_brake');
    trackLocalEvent('daily_played');
    trackLocalEvent('share_clicked');
    let st = readLocalAnalytics();
    expect(st.counts).toEqual({ first_brake: 2, chapter1_done: 0, daily_played: 1, share_clicked: 1 });

    setLocalAnalyticsEnabled(false);
    trackLocalEvent('chapter1_done');
    st = readLocalAnalytics();
    expect(st.enabled).toBe(false);
    expect(st.counts.chapter1_done).toBe(0);

    resetLocalAnalytics();
    st = readLocalAnalytics();
    expect(st.counts).toEqual({ first_brake: 0, chapter1_done: 0, daily_played: 0, share_clicked: 0 });
  });
});
