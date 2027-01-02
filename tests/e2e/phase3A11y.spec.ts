import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/home', '/academy/module-1?unit=1.1', '/play', '/brains', '/exam', '/settings'];

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1366, height: 768 },
];

test.describe('Phase 3 — Automated Axe Accessibility Gate', () => {
  for (const vp of VIEWPORTS) {
    test(`zero serious/critical axe violations across 7 routes at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ROUTES) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await page.waitForTimeout(200);
        const results = await new AxeBuilder({ page }).analyze();
        const seriousOrCritical = results.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical'
        );
        expect(
          seriousOrCritical.map((v) => ({
            id: v.id,
            impact: v.impact,
            help: v.help,
            targets: v.nodes.slice(0, 3).map((n) => n.target),
          })),
          `Axe serious/critical violations on ${route} (${vp.name} ${vp.width}x${vp.height})`
        ).toEqual([]);
      }
    });
  }
});
