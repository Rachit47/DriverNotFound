export const UI_PREFS_KEY = 'dnf_ui_prefs_v1';

export interface UiPrefs {
  textSize: 'normal' | 'large';
  reducedMotion: boolean;
}

export function loadUiPrefs(): UiPrefs {
  try {
    const raw = localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return { textSize: 'normal', reducedMotion: false };
    const o = JSON.parse(raw) as Partial<UiPrefs>;
    return {
      textSize: o.textSize === 'large' ? 'large' : 'normal',
      reducedMotion: Boolean(o.reducedMotion),
    };
  } catch {
    return { textSize: 'normal', reducedMotion: false };
  }
}

export function applyUiPrefs(prefs: UiPrefs): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-text-size', prefs.textSize);
  document.documentElement.setAttribute('data-reduced-motion', prefs.reducedMotion ? 'true' : 'false');
}
