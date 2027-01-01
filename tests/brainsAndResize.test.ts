import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ACADEMY_INSPECTOR_WIDTH,
  DEFAULT_PLAY_INSPECTOR_WIDTH,
  clampInspectorWidth,
} from '../src/components/ResizableInspectorHandle.tsx';
import { DRIVER_REGISTRY } from '../src/core/driverRegistry.ts';
import { BRAINS_STUDIO_TABS } from '../src/pages/BrainsStudioPage.tsx';

describe('Resizable Desktop Inspector & /brains Visual Studio', () => {
  it('1. clampInspectorWidth enforces safe [280, min(560, 45% vw)] bounds for Proving Ground', () => {
    expect(DEFAULT_PLAY_INSPECTOR_WIDTH).toBe(364);
    expect(DEFAULT_ACADEMY_INSPECTOR_WIDTH).toBe(460);

    // Lower clamp
    expect(clampInspectorWidth(120, 1440)).toBe(280);
    expect(clampInspectorWidth(-50, 1280)).toBe(280);
    expect(clampInspectorWidth(Number.NaN, 1280)).toBe(280);

    // Standard 1280px desktop (45% = 576 -> capped at 560)
    expect(clampInspectorWidth(700, 1280)).toBe(560);
    expect(clampInspectorWidth(420, 1280)).toBe(420);

    // Narrow 1024px laptop (45% = 460)
    expect(clampInspectorWidth(550, 1024)).toBe(460);
    expect(clampInspectorWidth(300, 1024)).toBe(300);

    // Ultrawide 2560px desktop (still capped at 560)
    expect(clampInspectorWidth(1100, 2560)).toBe(560);

    // Academy custom bounds [340, min(680, 50% vw)]
    expect(
      clampInspectorWidth(200, 1440, { minWidth: 340, maxWidth: 680, maxViewportRatio: 0.5 })
    ).toBe(340);
    expect(
      clampInspectorWidth(900, 1440, { minWidth: 340, maxWidth: 680, maxViewportRatio: 0.5 })
    ).toBe(680);
    expect(
      clampInspectorWidth(600, 1024, { minWidth: 340, maxWidth: 680, maxViewportRatio: 0.5 })
    ).toBe(512);
  });

  it('2. /brains tab progression aligns strictly with Option-A registry with zero legacy labels or dev jargon', () => {
    expect(BRAINS_STUDIO_TABS.map((t) => t.id)).toEqual(['math', 'clone', 'neat', 'rl', 'compare']);
    expect(BRAINS_STUDIO_TABS[0].label).toContain(DRIVER_REGISTRY.math.shortLabel);
    expect(BRAINS_STUDIO_TABS[1].label).toContain(DRIVER_REGISTRY.clone.shortLabel);
    expect(BRAINS_STUDIO_TABS[2].label).toContain(DRIVER_REGISTRY.neat.shortLabel);
    expect(BRAINS_STUDIO_TABS[3].label).toContain(DRIVER_REGISTRY.rl.shortLabel);

    expect(BRAINS_STUDIO_TABS[0].nextTarget).toBe('clone');
    expect(BRAINS_STUDIO_TABS[1].nextTarget).toBe('neat');
    expect(BRAINS_STUDIO_TABS[2].nextTarget).toBe('rl');
    expect(BRAINS_STUDIO_TABS[3].nextTarget).toBe('compare');
    expect(BRAINS_STUDIO_TABS[4].nextTarget).toBe('exam');

    const legacyRe =
      /Physics Pilot|MATH RULES|Rule Driver|Human Clone|AI TWIN|Copy Driver|Evolved AI|Reward AI|Reward Driver|Reward \(PPO\)/i;
    const jargonRe = /\b(frontend|backend|client-side|server-side|database|SPA|API|IndexedDB|localStorage|Web Worker)\b/i;

    for (const tab of BRAINS_STUDIO_TABS) {
      expect(tab.label).not.toMatch(legacyRe);
      expect(tab.nextLabel).not.toMatch(legacyRe);
      expect(tab.label).not.toMatch(jargonRe);
      expect(tab.nextLabel).not.toMatch(jargonRe);
    }
  });
});
