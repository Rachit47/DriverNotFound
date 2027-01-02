/**
 * Phase 4 — Cookieless, opt-out-first anonymous counts (GoatCounter).
 * Zero cookies, zero names, zero user IDs, zero typed text, zero IP/PII collection.
 * Automatically skips localhost, 127.0.0.1, [::1], file:, navigator.webdriver,
 * opt-out OFF, and unset VITE_GOATCOUNTER_CODE.
 * Never throws or blocks rendering when offline or blocked by ad-blockers.
 */
import { readLocalAnalytics, setLocalAnalyticsEnabled } from './localAnalytics.ts';

export type AnalyticsEvent =
  | 'lesson1_start'
  | 'lesson1_done'
  | 'chapter1_done'
  | 'first_drive'
  | 'exam_run'
  | 'share';

export type ReturnCohort = 'new' | 'return_day1' | 'return_day2to7' | 'return_day8plus';

export const VISIT_COHORT_KEY = 'dnf_visit_cohort_v1';
export const ANALYTICS_OPT_OUT_KEY = 'dnf_analytics_opt_out_v1';
export const FIRST_DRIVE_FIRED_KEY = 'dnf_first_drive_evt_v1';

export interface VisitCohortState {
  firstVisitDate: string;
  lastVisitDate: string;
  lastCohortSentDate: string;
}

export interface AnalyticsEnvCheck {
  siteCode?: string | null;
  optOut?: boolean;
  hostname?: string;
  protocol?: string;
  webdriver?: boolean;
}

export function formatIsoDateUtc(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calendarDaysBetween(startYmd: string, endYmd: string): number {
  const s = Date.parse(`${startYmd}T00:00:00Z`);
  const e = Date.parse(`${endYmd}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return 0;
  return Math.max(0, Math.round((e - s) / 86_400_000));
}

export function classifyReturnCohort(firstVisitDate: string, todayDate: string): ReturnCohort {
  const days = calendarDaysBetween(firstVisitDate, todayDate);
  if (days <= 0) return 'new';
  if (days === 1) return 'return_day1';
  if (days <= 7) return 'return_day2to7';
  return 'return_day8plus';
}

export function getGoatCounterCode(): string {
  try {
    const raw = (import.meta as unknown as { env?: { VITE_GOATCOUNTER_CODE?: string } }).env
      ?.VITE_GOATCOUNTER_CODE;
    return typeof raw === 'string' ? raw.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
  } catch {
    return '';
  }
}

export function isAnalyticsEnabled(): boolean {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(ANALYTICS_OPT_OUT_KEY) === '1') {
      return false;
    }
    return readLocalAnalytics().enabled;
  } catch {
    return false;
  }
}

export function setAnalyticsEnabled(enabled: boolean): boolean {
  const next = Boolean(enabled);
  setLocalAnalyticsEnabled(next);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ANALYTICS_OPT_OUT_KEY, next ? '0' : '1');
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function shouldSkipRemoteAnalytics(env: AnalyticsEnvCheck): boolean {
  if (!env.siteCode || env.siteCode.trim().length === 0) return true;
  if (env.optOut === true) return true;
  if (env.webdriver === true) return true;
  const proto = (env.protocol ?? '').toLowerCase();
  if (proto === 'file:') return true;
  const host = (env.hostname ?? '').toLowerCase();
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1') {
    return true;
  }
  return false;
}

export function buildGoatCounterUrl(siteCode: string, eventName: string): string {
  const safeCode = siteCode.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const safeEvent = encodeURIComponent(eventName);
  return `https://${safeCode}.goatcounter.com/count?p=${encodeURIComponent(`/event/${eventName}`)}&t=${safeEvent}&e=true`;
}

function sendPingSafely(url: string): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const ok = navigator.sendBeacon(url);
      if (ok) return true;
    }
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = url;
      return true;
    }
  } catch {
    // Swallow network / ad-blocker / CSP errors cleanly
  }
  return false;
}

function readCurrentEnv(overrideCode?: string): AnalyticsEnvCheck {
  const siteCode = overrideCode ?? getGoatCounterCode();
  const win = typeof window !== 'undefined' ? window : undefined;
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  return {
    siteCode,
    optOut: !isAnalyticsEnabled(),
    hostname: win?.location?.hostname ?? '',
    protocol: win?.location?.protocol ?? '',
    webdriver: nav?.webdriver === true,
  };
}

export function trackAnalyticsEvent(
  event: AnalyticsEvent,
  options?: { siteCode?: string; ping?: (url: string) => void }
): boolean {
  const env = readCurrentEnv(options?.siteCode);
  if (shouldSkipRemoteAnalytics(env)) return false;
  const url = buildGoatCounterUrl(env.siteCode!, event);
  if (options?.ping) {
    try {
      options.ping(url);
      return true;
    } catch {
      return false;
    }
  }
  return sendPingSafely(url);
}

export function readVisitCohortState(): VisitCohortState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(VISIT_COHORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VisitCohortState>;
    if (
      typeof parsed.firstVisitDate === 'string' &&
      typeof parsed.lastVisitDate === 'string' &&
      typeof parsed.lastCohortSentDate === 'string'
    ) {
      return parsed as VisitCohortState;
    }
    return null;
  } catch {
    return null;
  }
}

export function recordDailyVisitCohort(options?: {
  todayDate?: string;
  siteCode?: string;
  ping?: (url: string) => void;
}): { cohort: ReturnCohort | null; sent: boolean } {
  const today = options?.todayDate ?? formatIsoDateUtc();
  const existing = readVisitCohortState();
  const firstVisitDate = existing?.firstVisitDate ?? today;

  // Already recorded today — send at most once per calendar day
  if (existing?.lastCohortSentDate === today) {
    return { cohort: null, sent: false };
  }

  const cohort = classifyReturnCohort(firstVisitDate, today);
  const env = readCurrentEnv(options?.siteCode);

  const nextState: VisitCohortState = {
    firstVisitDate,
    lastVisitDate: today,
    lastCohortSentDate: existing?.lastCohortSentDate ?? '',
  };

  let sent = false;
  if (!shouldSkipRemoteAnalytics(env)) {
    const url = buildGoatCounterUrl(env.siteCode!, cohort);
    if (options?.ping) {
      try {
        options.ping(url);
        sent = true;
      } catch {
        sent = false;
      }
    } else {
      sent = sendPingSafely(url);
    }
    if (sent) {
      nextState.lastCohortSentDate = today;
    }
  } else {
    // Still update local visit dates without sending any network request
    nextState.lastCohortSentDate = today;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(VISIT_COHORT_KEY, JSON.stringify(nextState));
    }
  } catch {
    // Ignore storage errors
  }

  return { cohort, sent };
}
