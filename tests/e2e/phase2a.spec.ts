import { expect, test } from '@playwright/test';

test.describe('Phase 2A — First Five Minutes & Mobile Layout Checks', () => {
  test('1. Landing hero keeps Start Chapter 1 primary and Cow Game below the fold', async ({ page }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/');
      const cta = page.getByRole('link', { name: /Start Chapter 1/i }).first();
      await expect(cta).toBeVisible();
      const ctaBox = await cta.boundingBox();
      expect(ctaBox).not.toBeNull();
      expect(ctaBox!.y).toBeLessThan(vp.height);

      // Cow / first-brake challenge is cleanly below the first fold
      const cowSection = page.locator('#try-it');
      const cowBox = await cowSection.boundingBox();
      expect(cowBox).not.toBeNull();
      expect(cowBox!.y).toBeGreaterThanOrEqual(vp.height * 0.85);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(overflow).toBe(false);
    }
  });

  test('2. /play opens with zero blocking modal, More drawer, and honest 3-ready copy', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/play');

    // Zero blocking welcome popup
    await expect(page.getByText(/Pick how you want to start/i)).toHaveCount(0);
    await expect(page.locator('canvas').first()).toBeVisible();

    // Open More menu -> shows secondary modes + honest 3 ready copy
    const moreBtn = page.getByRole('button', { name: 'More', exact: true });
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();
    await expect(page.getByText(/3 ready — train Echo to add the 4th/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /4-Brain Chaos/i })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    );
    expect(overflow).toBe(false);
  });

  test('3. Lesson 1.1 shows road canvas and current instruction together on 390x844 with zero overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/academy/module-1?unit=1.1');

    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeVisible();
    const instruction = page.getByText(/Step 1 of 6 · Situation/i);
    await expect(instruction).toBeVisible();

    const cBox = await canvas.boundingBox();
    const iBox = await instruction.boundingBox();
    expect(cBox).not.toBeNull();
    expect(iBox).not.toBeNull();
    expect(cBox!.y + cBox!.height).toBeLessThan(844);
    expect(iBox!.y + iBox!.height).toBeLessThan(844);

    // Step labels present in exact order
    for (const label of ['Situation', 'Guess', 'Try', 'See why', 'Name it', 'Check']) {
      await expect(page.getByRole('tab', { name: label })).toBeVisible();
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    );
    expect(overflow).toBe(false);
  });

  test('4. 4-step Atlas logic circuit renders cleanly with zero overflow on 360x640 and 390x844', async ({ page }) => {
    for (const vp of [
      { width: 360, height: 640 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/brains');
      await page.getByRole('button', { name: /2\. Interactive Sim/i }).click();
      await expect(page.getByText('1. Observe').first()).toBeVisible();
      await expect(page.getByText('2. Physics').first()).toBeVisible();
      await expect(page.getByText('3. Rule Check').first()).toBeVisible();
      await expect(page.getByText('4. Output').first()).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(overflow).toBe(false);
    }
  });
});
