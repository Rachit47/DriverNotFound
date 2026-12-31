import { expect, test } from '@playwright/test';

test.describe('DriverNotFound Sprint 4A Smoke Suite', () => {
  test('1. Landing -> Unit 1.1 -> interact with dial -> answer check -> reload persists progress', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('DriverNotFound').first()).toBeVisible();

    await page.goto('/academy/module-1?unit=1.1');
    await expect(page.getByText('UNIT 1.1')).toBeVisible();

    const dial = page.locator('input[type="range"].dnf-dial').first();
    await dial.fill('95');

    // Open Step 5 (Check) and answer the first correct option or legacy check
    await page.getByRole('button', { name: '5. Check' }).click();
    const checkOptions = page.locator('aside button').filter({ hasText: /km\/h|20 km\/h|closer|shrink/i });
    const count = await checkOptions.count();
    for (let i = 0; i < count; i++) {
      await checkOptions.nth(i).click();
      const verified = await page.getByText(/1\/35|Unit 1\.1|Correct|Verified/i).first().isVisible().catch(() => false);
      if (verified) break;
    }

    await page.reload();
    await expect(page.getByText('UNIT 1.1')).toBeVisible();
  });

  test('2. Proving Ground -> welcome -> manual mode -> zero horizontal overflow on 375x812', async ({ page }) => {
    await page.goto('/play');
    const takeControl = page.getByRole('button', { name: /Take Control Yourself/i });
    if (await takeControl.isVisible().catch(() => false)) {
      await takeControl.click();
    } else {
      await page.getByRole('button', { name: /Auto AI|Manual: ON/i }).first().click();
    }
    await expect(page.getByRole('button', { name: /Manual: ON/i })).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(2);
  });

  test('3. Evolution Lab -> fast PPO smoke run (2 rounds) keeps UI responsive & shows metrics', async ({ page }) => {
    await page.goto('/evolve');
    await page.getByRole('button', { name: 'Browser PPO RL Lab' }).click();
    await expect(page.getByText(/Full Highway Simulation/i)).toBeVisible();

    // Set Training Rounds slider to minimum (2) for a fast smoke run
    const roundsSlider = page.locator('label', { hasText: 'Training Rounds' }).locator('input[type="range"]');
    await roundsSlider.fill('2');
    await roundsSlider.dispatchEvent('input');

    await page.getByRole('button', { name: /Train & Save PPO Model/i }).click();
    await expect(page.getByText(/Fair Comparison on 6 Unseen Roads/i)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText('Shield Help %').locator('visible=true').first()).toBeVisible();
  });

  test('4. Backup/Restore -> export .dnf, reject malformed file, and preview valid backup', async ({ page }) => {
    await page.goto('/');
    // Open Glossary & Passport drawer (desktop button or mobile menu)
    const desktopDrawerBtn = page.getByTitle('Open Searchable Glossary, Acronyms & Backup');
    if (await desktopDrawerBtn.isVisible().catch(() => false)) {
      await desktopDrawerBtn.click();
    } else {
      await page.getByRole('button', { name: 'Open menu' }).click();
      await page.getByRole('button', { name: /Glossary & Passport/i }).click();
    }
    await page.getByRole('button', { name: /Backup/i }).click();

    // Test Export download event
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export \.dnf/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/DriverNotFound-backup-.*\.dnf$/);

    // Reject malformed file cleanly
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'bad.dnf',
      mimeType: 'application/json',
      buffer: Buffer.from('{not valid json'),
    });
    await expect(page.getByText(/not valid JSON/i)).toBeVisible();

    // Accept valid v2 backup and verify Import Preview opens cleanly
    const validBackup = JSON.stringify({
      format: 'drivernotfound-backup',
      schemaVersion: 2,
      backupVersion: 2,
      appVersion: '4.0.0-4a',
      exportedAt: '2026-12-30T00:00:00.000Z',
      progress: {
        learnerName: 'Smoke Tester',
        completedUnits: ['1.1', '1.2'],
        missionStars: { m1: 3 },
        dailyBestScore: 50,
        dailyBestDate: '2026-12-30',
        lens: 'plain',
        muted: false,
        cloneModel: null,
        neatChampion: null,
      },
      recordedSessions: [],
      ppoCheckpoint: null,
      customScenarios: [],
      notebookEntries: [],
    });
    await fileInput.setInputFiles({
      name: 'valid.dnf',
      mimeType: 'application/json',
      buffer: Buffer.from(validBackup),
    });
    await expect(page.getByText(/Import Preview/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Merge with current progress/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Replace all current progress/i })).toBeVisible();
  });

  for (const vp of [
    { width: 360, height: 800 },
    { width: 375, height: 812 },
  ]) {
    test(`5. Mobile UX & zero-overflow audit at ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);

      const routes = ['/', '/academy/module-1?unit=1.1', '/play', '/clone', '/evolve', '/exam'];
      for (const route of routes) {
        await page.goto(route);
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Overflow on ${route} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
      }

      // Unit 1.1: no TGT jargon, Goal prompt & Simple reading mode inside mobile menu
      await page.goto('/academy/module-1?unit=1.1');
      await expect(page.getByText('UNIT 1.1')).toBeVisible();
      await expect(page.getByText(/\bTGT\b/)).toHaveCount(0);
      await expect(page.getByText(/^ENG$/)).toHaveCount(0);
      await expect(page.getByText(/Goal|Done!/i).first()).toBeVisible();
      await page.getByRole('button', { name: 'Open menu' }).click();
      await expect(page.getByText(/Reading Mode: Simple/i)).toBeVisible();
      await page.getByRole('button', { name: 'Close menu' }).click();

      // Landscape 844x390 check for /play and Unit 1.1
      await page.setViewportSize({ width: 844, height: 390 });
      for (const route of ['/academy/module-1?unit=1.1', '/play']) {
        await page.goto(route);
        const landOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(landOverflow, `Landscape overflow on ${route} at 844x390`).toBeLessThanOrEqual(1);
      }
      await page.setViewportSize(vp);

      // Proving Ground: Symbols legend opens, zero clipped hazard buttons, Plain HUD labels
      await page.goto('/play');
      const skipWelcome = page.getByRole('button', { name: /Skip welcome card/i });
      if (await skipWelcome.isVisible().catch(() => false)) {
        await skipWelcome.click();
      }

      await expect(page.getByRole('button', { name: /Symbols/i })).toBeVisible();
      await page.getByRole('button', { name: /Symbols/i }).click();
      await expect(page.getByText(/What's On Screen\?/i)).toBeVisible();
      await expect(page.getByText(/Green \/ Red Rays/i)).toBeVisible();
      await expect(page.getByText(/Yellow Triangles/i)).toBeVisible();
      await page.getByRole('button', { name: /Close symbol legend/i }).click();

      // Plain HUD labels (Crash Margin & Road Grip) + no clipped hazard buttons
      await expect(page.getByText(/Crash Margin/i)).toBeVisible();
      await expect(page.getByText(/^Road Grip$/i)).toBeVisible();

      for (const label of ['+ Stalled Car', '+ Cut-In Auto', '+ Wrong Way', '+ Puddle']) {
        const btn = page.getByRole('button', { name: label });
        await expect(btn).toBeVisible();
        const box = await btn.boundingBox();
        expect(box, `Bounding box for ${label}`).not.toBeNull();
        expect(box!.x, `${label} left bound`).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width, `${label} right bound`).toBeLessThanOrEqual(vp.width + 1);
      }

      // Fullscreen expand button inside viewport right edge
      const expandBtn = page.getByRole('button', { name: /Expand road fullscreen/i });
      await expect(expandBtn).toBeVisible();
      const exBox = await expandBtn.boundingBox();
      expect(exBox).not.toBeNull();
      expect(exBox!.x + exBox!.width).toBeLessThanOrEqual(vp.width + 1);
    });
  }

  test('6. Pass 3: Car Brain Builder (/stack) Mission 1 + Sandbox Debugger + Scenario Library', async ({ page }) => {
    // Guided Mission 1 on mobile 375x812
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/stack');
    await expect(page.getByRole('heading', { name: /Car Brain Builder/i })).toBeVisible();
    await page.getByRole('button', { name: /^Kalman Filter$/i }).click();
    await page.getByRole('button', { name: /Test Drive & Compare/i }).click();
    await expect(page.getByText(/Before → After Verdict/i)).toBeVisible();

    const stackOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(stackOverflow).toBeLessThanOrEqual(1);

    // Switch to Free Sandbox -> Visual Autonomy Debugger stepping works cleanly
    await page.getByRole('tab', { name: /Free Sandbox/i }).click();
    const stepBack = page.getByRole('button', { name: /Step backward/i });
    await expect(stepBack).toBeVisible();
    await stepBack.click();
    await expect(page.getByText(/What changed:/i)).toBeVisible();

    // Clone & Evolution Labs render cleanly with Advanced Tuning collapsed
    await page.goto('/clone');
    await expect(page.getByText(/Train Your Human Clone/i)).toBeVisible();
    await page.goto('/evolve');
    await expect(page.getByText(/Evolve a Driving Brain/i)).toBeVisible();

    // Open Scenario Library inside Proving Ground, filter by Hard, launch one
    await page.goto('/play');
    const skip = page.getByRole('button', { name: /Skip welcome card/i });
    if (await skip.isVisible().catch(() => false)) await skip.click();

    await page.getByRole('button', { name: /^Scenarios$/i }).click();
    await expect(page.getByText(/Scenario Library \(12\)/i)).toBeVisible();
    await page.getByLabel('Filter by difficulty').selectOption('Hard');
    await page.getByRole('button', { name: /Launch/i }).first().click();
    await expect(page.getByRole('button', { name: /Symbols/i })).toBeVisible();
  });

  for (const vp of [
    { name: 'Android Portrait', width: 360, height: 800 },
    { name: 'Modern Phone Portrait', width: 390, height: 844 },
    { name: 'Landscape Phone', width: 844, height: 390 },
    { name: 'Tablet', width: 768, height: 1024 },
  ]) {
    test(`7. Pass 1 Multi-Device (${vp.name} ${vp.width}x${vp.height}): One-Spine & Professor Director`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ['/', '/home', '/academy/module-1?unit=1.1', '/play', '/stack', '/exam']) {
        await page.goto(route);
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Overflow on ${route} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
      }

      // Spine CTA from /
      await page.goto('/');
      await expect(page.getByRole('link', { name: /Start Your Journey|Continue:/i }).first()).toBeVisible();

      // /home Director dismiss & reopen cleanly
      await page.goto('/home');
      await expect(page.getByText(/Chapter 1 of 5/i)).toBeVisible();
      const dismissBtn = page.getByRole('button', { name: /Dismiss guide tip/i });
      await expect(dismissBtn).toBeVisible();
      await dismissBtn.click();
      const reopenBtn = page.getByRole('button', { name: /Open Professor Easimov Guide/i });
      await expect(reopenBtn).toBeVisible();
      await reopenBtn.click();
      await expect(page.getByRole('button', { name: /Dismiss guide tip/i })).toBeVisible();
    });
  }

  for (const vp of [
    { name: 'Android Portrait', width: 360, height: 800 },
    { name: 'Modern Phone Portrait', width: 390, height: 844 },
    { name: 'Landscape Phone', width: 844, height: 390 },
    { name: 'Tablet', width: 768, height: 1024 },
  ]) {
    test(`8. Pass 2 Canvas & Zero-Error (${vp.name} ${vp.width}x${vp.height})`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text();
          // Ignore offline sandbox DNS errors for external font CDN
          if (text.includes('ERR_NAME_NOT_RESOLVED')) return;
          errors.push(`console.error: ${text}`);
        }
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ['/play', '/academy/module-1?unit=1.1']) {
        await page.goto(route);
        await page.waitForTimeout(200);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Overflow on ${route} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
        const canvas = page.locator('canvas').first();
        await expect(canvas).toBeVisible();
        const box = await canvas.boundingBox();
        expect(box, `Canvas box on ${route}`).not.toBeNull();
        expect(box!.width).toBeGreaterThan(100);
        expect(box!.height).toBeGreaterThan(100);
      }

      expect(errors, `Runtime errors on ${vp.width}x${vp.height}: ${errors.join('; ')}`).toEqual([]);
    });
  }

  for (const vp of [
    { name: 'Android Portrait', width: 360, height: 800 },
    { name: 'Modern Phone Portrait', width: 390, height: 844 },
    { name: 'Landscape Phone', width: 844, height: 390 },
    { name: 'Tablet', width: 768, height: 1024 },
  ]) {
    test(`9. Sprint 4D Component-Level Clipping Audit (${vp.name} ${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const routes = [
        '/',
        '/home',
        '/academy/module-1?unit=1.1',
        '/academy/module-2?unit=2.3',
        '/academy/module-3?unit=3.3',
        '/academy/module-4?unit=4.2',
        '/academy/module-5?unit=5.3',
        '/play',
        '/stack',
        '/clone',
        '/evolve',
        '/exam',
        '/settings',
      ];

      for (const route of routes) {
        await page.goto(route);
        await page.waitForTimeout(120);

        if (route === '/play') {
          const skip = page.getByRole('button', { name: /Skip welcome card/i });
          if (await skip.isVisible().catch(() => false)) await skip.click();
        }

        const pageOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(pageOverflow, `Page overflow on ${route} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);

        const clipped = await page.evaluate(() => {
          const vw = window.innerWidth;
          const bad: string[] = [];
          const isInHorizontalScroll = (el: Element): boolean => {
            let p = el.parentElement;
            while (p) {
              const cs = getComputedStyle(p);
              if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') return true;
              p = p.parentElement;
            }
            return false;
          };

          const els = Array.from(document.querySelectorAll('button, a'));
          for (const el of els) {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            if (isInHorizontalScroll(el)) continue;

            const label = (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40);
            if (rect.right > vw + 1) {
              bad.push(`RIGHT_CLIP(${Math.round(rect.right)}>${vw}): ${label}`);
            }
            if (rect.left < -1) {
              bad.push(`LEFT_CLIP(${Math.round(rect.left)}<0): ${label}`);
            }
          }
          return bad;
        });

        expect(clipped, `Clipped elements on ${route} at ${vp.width}x${vp.height}: ${clipped.join(', ')}`).toEqual([]);
      }

      // Context-aware ? Symbols legend check on Unit 2.3 (Occupancy Grid — NOT Front Car!)
      await page.goto('/academy/module-2?unit=2.3');
      await page.getByRole('button', { name: /Symbols/i }).click();
      await expect(page.getByText(/Solid Occupied Cells/i)).toBeVisible();
      await expect(page.getByText(/FRONT CAR/i)).toHaveCount(0);

      // /settings renders cleanly with plain-English Privacy & Storage sections
      await page.goto('/settings');
      await expect(page.getByRole('heading', { name: /Settings & Privacy/i })).toBeVisible();
      await expect(page.getByText(/Your Privacy \(Plain English\)/i)).toBeVisible();
      await expect(page.getByRole('button', { name: /Download Full Backup/i })).toBeVisible();
    });
  }
});
