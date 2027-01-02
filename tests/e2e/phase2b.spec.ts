import { expect, test, type Page } from '@playwright/test';

async function assertNoOverflowOrClippedButtons(page: Page, width: number, label: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow, `Horizontal overflow on ${label}`).toBeLessThanOrEqual(1);

  const tabRects = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('[role="tab"]'));
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      return { text: el.textContent?.trim() ?? '', left: r.left, right: r.right, width: r.width };
    });
  });
  for (const r of tabRects) {
    expect(r.left, `Tab "${r.text}" left bound on ${label}`).toBeGreaterThanOrEqual(-1);
    expect(r.right, `Tab "${r.text}" right bound on ${label}`).toBeLessThanOrEqual(width + 1);
  }
}

test.describe('Phase 2B — Chapter 1 (Units 1.1–1.7) Phone-First Guided Flows', () => {
  for (const vp of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
  ]) {
    test(`1. Unit 1.1 full Steps 1 → 6 interactive click-through at ${vp.width}x${vp.height}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !msg.text().includes('ERR_NAME_NOT_RESOLVED')) {
          errors.push(`console.error: ${msg.text()}`);
        }
      });

      await page.setViewportSize(vp);
      await page.goto('/academy/module-1?unit=1.1');

      // Step 1: Situation — bench & instruction visible together above the fold
      const canvas = page.locator('canvas').first();
      await expect(canvas).toBeVisible();
      const step1 = page.getByText(/Step 1 of 6 · Situation/i);
      await expect(step1).toBeVisible();
      const cBox = await canvas.boundingBox();
      const sBox = await step1.boundingBox();
      expect(cBox).not.toBeNull();
      expect(sBox).not.toBeNull();
      expect(cBox!.y + cBox!.height).toBeLessThanOrEqual(vp.height);
      expect(sBox!.y + sBox!.height).toBeLessThanOrEqual(vp.height);
      await assertNoOverflowOrClippedButtons(page, vp.width, `1.1 step 1 (${vp.width}x${vp.height})`);

      // Step 2: Guess
      await page.getByRole('button', { name: /Next: Guess/i }).click();
      await expect(page.getByText(/Step 2 of 6 · Guess/i)).toBeVisible();
      await page.getByRole('button', { name: /30 km\/h scooter riding wrong-way/i }).click();
      await expect(page.getByText(/Spot on!/i)).toBeVisible();
      await assertNoOverflowOrClippedButtons(page, vp.width, `1.1 step 2 (${vp.width}x${vp.height})`);

      // Step 3: Try — adjust real slider synced to bench
      await page.getByRole('button', { name: /Next: Try/i }).click();
      await expect(page.getByText(/Step 3 of 6 · Try/i)).toBeVisible();
      const targetSlider = page.locator('input[data-control-id="targetSpeed"]');
      await expect(targetSlider).toBeVisible();
      await targetSlider.fill('-30');
      await targetSlider.dispatchEvent('input');
      await expect(page.getByText(/110 km\/h/i)).toBeVisible();
      await assertNoOverflowOrClippedButtons(page, vp.width, `1.1 step 3 (${vp.width}x${vp.height})`);

      // Step 4: See why — reflects live slider numbers
      await page.getByRole('button', { name: /Next: See why/i }).click();
      await expect(page.getByText(/Step 4 of 6 · See why/i)).toBeVisible();
      await expect(page.getByText(/80 − \(-30\) = 110 km\/h/i)).toBeVisible();
      await assertNoOverflowOrClippedButtons(page, vp.width, `1.1 step 4 (${vp.width}x${vp.height})`);

      // Step 5: Name it — KaTeX + expandable Go Deeper
      await page.getByRole('button', { name: /Next: Name it/i }).click();
      await expect(page.getByText(/Step 5 of 6 · Name it/i)).toBeVisible();
      const goDeeperBtn = page.getByRole('button', { name: /Go Deeper/i });
      await expect(goDeeperBtn).toBeVisible();
      await goDeeperBtn.click();
      await expect(page.getByText(/Example 1 · Same-Lane Highway Pass/i)).toBeVisible();
      await assertNoOverflowOrClippedButtons(page, vp.width, `1.1 step 5 (${vp.width}x${vp.height})`);

      // Step 6: Check — answer correctly & confirm Next: Unit 1.2 CTA
      await page.getByRole('button', { name: /Next: Check/i }).click();
      await expect(page.getByText(/Step 6 of 6 · Check/i)).toBeVisible();
      await page.getByRole('button', { name: /90 km\/h \(60 − \(−30\)\)/i }).click();
      await expect(page.getByRole('button', { name: /Next: Unit 1\.2/i })).toBeVisible();
      await assertNoOverflowOrClippedButtons(page, vp.width, `1.1 step 6 (${vp.width}x${vp.height})`);

      expect(errors, `Errors on Unit 1.1 (${vp.width}x${vp.height})`).toEqual([]);
    });

    test(`2. Units 1.2–1.7 render guided card + bench cleanly at ${vp.width}x${vp.height}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !msg.text().includes('ERR_NAME_NOT_RESOLVED')) {
          errors.push(`console.error: ${msg.text()}`);
        }
      });

      await page.setViewportSize(vp);
      for (const unitId of ['1.2', '1.3', '1.4', '1.5', '1.6', '1.7']) {
        await page.goto(`/academy/module-1?unit=${unitId}`);
        const canvas = page.locator('canvas').first();
        await expect(canvas, `Canvas for ${unitId}`).toBeVisible();
        const step1 = page.getByText(/Step 1 of 6 · Situation/i);
        await expect(step1, `Step 1 for ${unitId}`).toBeVisible();

        const cBox = await canvas.boundingBox();
        const sBox = await step1.boundingBox();
        expect(cBox, `Canvas box for ${unitId}`).not.toBeNull();
        expect(sBox, `Step 1 box for ${unitId}`).not.toBeNull();
        expect(cBox!.y + cBox!.height, `Canvas fits on ${unitId}`).toBeLessThanOrEqual(vp.height);
        expect(sBox!.y + sBox!.height, `Instruction fits on ${unitId}`).toBeLessThanOrEqual(vp.height);

        await assertNoOverflowOrClippedButtons(page, vp.width, `${unitId} (${vp.width}x${vp.height})`);

        // Jump to Try step and verify at least 1 real synced control is visible & reachable
        await page.getByRole('tab', { name: 'Try' }).click();
        const tryControl = page.locator('[data-control-id]').first();
        await expect(tryControl, `Try control for ${unitId}`).toBeVisible();
        await assertNoOverflowOrClippedButtons(page, vp.width, `${unitId} Try (${vp.width}x${vp.height})`);
      }

      expect(errors, `Errors on Units 1.2–1.7 (${vp.width}x${vp.height})`).toEqual([]);
    });
  }
});
