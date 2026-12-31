/**
 * Privacy-friendly on-device analytics (§9):
 * Tracks ONLY 4 integer counts locally in localStorage — zero personal info,
 * zero cookies, zero network requests, zero third-party scripts.
 */
export type LocalAnalyticsEvent = 'first_brake' | 'chapter1_done' | 'daily_played' | 'share_clicked';

export const LOCAL_ANALYTICS_KEY = 'dnf_local_events_v1';

export interface LocalAnalyticsState {
  enabled: boolean;
  counts: Record<LocalAnalyticsEvent, number>;
}

const DEFAULT_STATE = (): LocalAnalyticsState => ({
  enabled: true,
  counts: {
    first_brake: 0,
    chapter1_done: 0,
    daily_played: 0,
    share_clicked: 0,
  },
});

const ALLOWED_EVENTS = new Set<LocalAnalyticsEvent>([
  'first_brake',
  'chapter1_done',
  'daily_played',
  'share_clicked',
]);

export function readLocalAnalytics(): LocalAnalyticsState {
  if (typeof localStorage === 'undefined') return DEFAULT_STATE();
  try {
    const raw = localStorage.getItem(LOCAL_ANALYTICS_KEY);
    if (!raw) return DEFAULT_STATE();
    const parsed = JSON.parse(raw) as Partial<LocalAnalyticsState>;
    const base = DEFAULT_STATE();
    base.enabled = parsed.enabled !== false;
    if (parsed.counts && typeof parsed.counts === 'object') {
      for (const k of ALLOWED_EVENTS) {
        const v = Number(parsed.counts[k]);
        if (Number.isFinite(v) && v >= 0) base.counts[k] = Math.floor(v);
      }
    }
    return base;
  } catch {
    return DEFAULT_STATE();
  }
}

function writeLocalAnalytics(state: LocalAnalyticsState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_ANALYTICS_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function trackLocalEvent(event: LocalAnalyticsEvent): LocalAnalyticsState {
  const st = readLocalAnalytics();
  if (!st.enabled || !ALLOWED_EVENTS.has(event)) return st;
  st.counts[event] += 1;
  writeLocalAnalytics(st);
  return st;
}

export function setLocalAnalyticsEnabled(enabled: boolean): LocalAnalyticsState {
  const st = readLocalAnalytics();
  st.enabled = Boolean(enabled);
  writeLocalAnalytics(st);
  return st;
}

export function resetLocalAnalytics(): LocalAnalyticsState {
  const cur = readLocalAnalytics();
  const next = DEFAULT_STATE();
  next.enabled = cur.enabled;
  writeLocalAnalytics(next);
  return next;
}
