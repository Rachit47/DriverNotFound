import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  VISIT_COHORT_KEY,
  buildGoatCounterUrl,
  classifyReturnCohort,
  recordDailyVisitCohort,
  shouldSkipRemoteAnalytics,
  trackAnalyticsEvent,
  setAnalyticsEnabled,
  type AnalyticsEvent,
} from '../src/utils/analytics.ts';
import { formatMissionShareText } from '../src/utils/shareText.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe('Phase 4 — Cookieless GoatCounter Analytics, Daily Return Cohorts & Share Text', () => {
  const origLocalStorage = globalThis.localStorage;
  const origWindow = (globalThis as { window?: unknown }).window;
  const origNavigator = (globalThis as { navigator?: unknown }).navigator;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: { location: { hostname: 'drivernotfound.vercel.app', protocol: 'https:' } },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { webdriver: false },
      configurable: true,
      writable: true,
    });
    setAnalyticsEnabled(true);
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: origLocalStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: origWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: origNavigator,
      configurable: true,
      writable: true,
    });
  });

  it('1. classifies calendar return cohorts accurately', () => {
    expect(classifyReturnCohort('2027-01-01', '2027-01-01')).toBe('new');
    expect(classifyReturnCohort('2027-01-01', '2027-01-02')).toBe('return_day1');
    expect(classifyReturnCohort('2027-01-01', '2027-01-03')).toBe('return_day2to7');
    expect(classifyReturnCohort('2027-01-01', '2027-01-08')).toBe('return_day2to7');
    expect(classifyReturnCohort('2027-01-01', '2027-01-09')).toBe('return_day8plus');
    expect(classifyReturnCohort('2027-01-01', '2027-02-15')).toBe('return_day8plus');
  });

  it('2. sends cohort event at most once per calendar day', () => {
    const ping = vi.fn();
    const first = recordDailyVisitCohort({ todayDate: '2027-01-01', siteCode: 'dnf-test', ping });
    expect(first).toEqual({ cohort: 'new', sent: true });
    expect(ping).toHaveBeenCalledTimes(1);
    expect(ping.mock.calls[0][0]).toContain('new');

    // Same day retry -> blocked by once-per-day guard
    const dup = recordDailyVisitCohort({ todayDate: '2027-01-01', siteCode: 'dnf-test', ping });
    expect(dup).toEqual({ cohort: null, sent: false });
    expect(ping).toHaveBeenCalledTimes(1);

    // Next day -> return_day1
    const next = recordDailyVisitCohort({ todayDate: '2027-01-02', siteCode: 'dnf-test', ping });
    expect(next).toEqual({ cohort: 'return_day1', sent: true });
    expect(ping).toHaveBeenCalledTimes(2);
    expect(ping.mock.calls[1][0]).toContain('return_day1');

    // Day +5 -> return_day2to7
    const wk = recordDailyVisitCohort({ todayDate: '2027-01-06', siteCode: 'dnf-test', ping });
    expect(wk).toEqual({ cohort: 'return_day2to7', sent: true });

    // Day +10 -> return_day8plus
    const late = recordDailyVisitCohort({ todayDate: '2027-01-11', siteCode: 'dnf-test', ping });
    expect(late).toEqual({ cohort: 'return_day8plus', sent: true });

    const stored = JSON.parse(globalThis.localStorage.getItem(VISIT_COHORT_KEY) || '{}');
    expect(stored.firstVisitDate).toBe('2027-01-01');
    expect(stored.lastVisitDate).toBe('2027-01-11');
    expect(stored.lastCohortSentDate).toBe('2027-01-11');
  });

  it('3. strictly skips localhost, 127.0.0.1, [::1], file:, webdriver, unset code, and opt-out OFF', () => {
    expect(shouldSkipRemoteAnalytics({ siteCode: '', hostname: 'drivernotfound.vercel.app', protocol: 'https:' })).toBe(true);
    expect(shouldSkipRemoteAnalytics({ siteCode: 'dnf', hostname: 'localhost', protocol: 'http:' })).toBe(true);
    expect(shouldSkipRemoteAnalytics({ siteCode: 'dnf', hostname: '127.0.0.1', protocol: 'http:' })).toBe(true);
    expect(shouldSkipRemoteAnalytics({ siteCode: 'dnf', hostname: '[::1]', protocol: 'http:' })).toBe(true);
    expect(shouldSkipRemoteAnalytics({ siteCode: 'dnf', hostname: 'drivernotfound.vercel.app', protocol: 'file:' })).toBe(true);
    expect(shouldSkipRemoteAnalytics({ siteCode: 'dnf', hostname: 'drivernotfound.vercel.app', protocol: 'https:', webdriver: true })).toBe(true);
    expect(shouldSkipRemoteAnalytics({ siteCode: 'dnf', hostname: 'drivernotfound.vercel.app', protocol: 'https:', optOut: true })).toBe(true);
    expect(shouldSkipRemoteAnalytics({ siteCode: 'dnf', hostname: 'drivernotfound.vercel.app', protocol: 'https:', optOut: false, webdriver: false })).toBe(false);
  });

  it('4. supports all 6 event names, honours opt-out, and swallows blocked/throwing pings safely', () => {
    const events: AnalyticsEvent[] = [
      'lesson1_start',
      'lesson1_done',
      'chapter1_done',
      'first_drive',
      'exam_run',
      'share',
    ];
    const ping = vi.fn();
    for (const ev of events) {
      expect(trackAnalyticsEvent(ev, { siteCode: 'dnf-live', ping })).toBe(true);
    }
    expect(ping).toHaveBeenCalledTimes(6);
    expect(buildGoatCounterUrl('dnf-live', 'chapter1_done')).toBe(
      'https://dnf-live.goatcounter.com/count?p=%2Fevent%2Fchapter1_done&t=chapter1_done&e=true'
    );

    // Opt-out immediately stops outgoing pings
    setAnalyticsEnabled(false);
    expect(trackAnalyticsEvent('share', { siteCode: 'dnf-live', ping })).toBe(false);
    expect(ping).toHaveBeenCalledTimes(6);

    // Throwing ping (adblocker / network failure) never crashes
    setAnalyticsEnabled(true);
    const throwingPing = () => {
      throw new Error('Blocked by adblocker');
    };
    expect(() => trackAnalyticsEvent('share', { siteCode: 'dnf-live', ping: throwingPing })).not.toThrow();
    expect(trackAnalyticsEvent('share', { siteCode: 'dnf-live', ping: throwingPing })).toBe(false);
  });

  it('5. formatMissionShareText creates crisp 1-line summary with zero PII', () => {
    const text = formatMissionShareText({
      missionName: 'Dry Expressway Stop',
      stars: 3,
      driverName: 'Atlas',
    });
    expect(text).toContain('Dry Expressway Stop');
    expect(text).toContain('3/3 stars');
    expect(text).toContain('Atlas');
    expect(text).toContain('https://drivernotfound.vercel.app/');
    expect(text.length).toBeLessThan(140);
  });
});
