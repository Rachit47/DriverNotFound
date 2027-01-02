import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'small-android', width: 360, height: 640 },
  { name: 'modern-phone', width: 390, height: 844 },
  { name: 'landscape-phone', width: 844, height: 390 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1366, height: 768 },
  { name: 'desktop', width: 1920, height: 1080 },
];

const ROUTES = ['/', '/academy/module-1?unit=1.1', '/play', '/brains', '/exam', '/settings'];

test.describe('Phase 5 — 6-Viewport Gate, Offline Analytics & Opt-Out', () => {
  for (const vp of VIEWPORTS) {
    test(`zero overflow & zero errors at ${vp.name} (${vp.width}x${vp.height}) with GoatCounter blocked`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text();
          if (text.includes('ERR_NAME_NOT_RESOLVED') || text.includes('goatcounter')) return;
          errors.push(`console.error: ${text}`);
        }
      });

      await page.route('**/*goatcounter.com/**', (route) => route.abort());
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const r of ROUTES) {
        await page.goto(r, { waitUntil: 'networkidle' });
        await page.waitForTimeout(120);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Overflow on ${r} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
      }

      expect(errors, `Runtime errors at ${vp.width}x${vp.height}`).toEqual([]);
    });
  }

  test('Settings opt-out switch persists cleanly and meets >=44px touch target', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/settings');

    const toggle = page.getByRole('switch', { name: /Anonymous usage counts/i });
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    const box = await toggle.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(toggle).toContainText('OFF');

    await page.reload();
    const afterReload = page.getByRole('switch', { name: /Anonymous usage counts/i });
    await expect(afterReload).toHaveAttribute('aria-checked', 'false');

    // Reset back ON
    await afterReload.click();
    await expect(afterReload).toHaveAttribute('aria-checked', 'true');
  });
});
