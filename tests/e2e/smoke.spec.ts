import { expect, test } from '@playwright/test';

test.describe('DriverNotFound Sprint 4A Smoke Suite', () => {
  test('1. Landing -> Unit 1.1 -> interact with dial -> answer check -> reload persists progress', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('DriverNotFound').first()).toBeVisible();

    await page.goto('/academy/module-1?unit=1.1');
    await expect(page.getByText('UNIT 1.1')).toBeVisible();

    // Interact with Unit 1.1 Try slider (6-step guided loop replaced legacy 5-beat dials on Ch. 1)
    await page.getByRole('tab', { name: 'Try' }).click();
    const dial = page.locator('input[data-control-id="egoSpeed"]').first();
    await dial.fill('95');
    await dial.dispatchEvent('input');

    // Open Step 6 (Check) and answer the correct option
    await page.getByRole('tab', { name: 'Check' }).click();
    await page.getByRole('button', { name: /90 km\/h \(60 − \(−30\)\)/i }).click();
    await expect(page.getByText(/Unit 1\.1 Complete/i)).toBeVisible();

    await page.reload();
    await expect(page.getByText('UNIT 1.1')).toBeVisible();
    await page.getByRole('tab', { name: 'Check' }).click();
    await expect(page.getByText(/Unit 1\.1 Complete/i)).toBeVisible();
  });

  test('2. Proving Ground -> welcome -> manual mode -> zero horizontal overflow on 375x812', async ({ page }) => {
    await page.goto('/play');
    const takeControl = page.getByRole('button', { name: /Take Control Yourself/i });
    const modeBtn = page.getByRole('button', { name: /Auto AI|Manual: ON/i }).first();
    await expect(takeControl.or(modeBtn).first()).toBeVisible();
    if (await takeControl.isVisible().catch(() => false)) {
      await takeControl.click();
    } else {
      await modeBtn.click();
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
    // Open Glossary & Passport drawer (works on both desktop and mobile now that Glossary is always visible)
    const glossaryBtn = page.getByRole('button', { name: 'Open Glossary' });
    await expect(glossaryBtn).toBeVisible();
    await glossaryBtn.click();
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

      // Unit 1.1: no TGT jargon, crisp Step 1 instruction visible & Simple reading mode inside mobile menu
      await page.goto('/academy/module-1?unit=1.1');
      await expect(page.getByText('UNIT 1.1')).toBeVisible();
      await expect(page.getByText(/\bTGT\b/)).toHaveCount(0);
      await expect(page.getByText(/^ENG$/)).toHaveCount(0);
      await expect(page.getByText(/Step 1 of 6 · Situation/i)).toBeVisible();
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
      const symbolsBtn = page.getByRole('button', { name: /Symbols/i });
      await expect(skipWelcome.or(symbolsBtn).first()).toBeVisible();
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
    await expect(page.getByText(/Train Echo/i)).toBeVisible();
    await page.goto('/evolve');
    await expect(page.getByText(/Evolve a Driving Brain/i)).toBeVisible();

    // Open Scenario Library inside Proving Ground (tucked behind "More" in Phase 2A), filter by Hard, launch one
    await page.goto('/play');
    const moreMenu = page.getByRole('button', { name: 'More', exact: true });
    await expect(moreMenu).toBeVisible();
    await moreMenu.click();
    const scenBtn = page.getByRole('button', { name: /^Scenarios$/i });
    await expect(scenBtn).toBeVisible();
    await scenBtn.click();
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
      await expect(page.getByRole('link', { name: /Start Chapter 1|Continue:/i }).first()).toBeVisible();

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

  test('10. Phase 1 Truth & Trust: manual mode hides AI panels, Ghost label, 5.7 honest copy, all 35 goals start unmet', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });

    // Manual mode hides AI ray hint & saliency panel
    await page.goto('/play');
    const takeCtrl = page.getByRole('button', { name: /Take Control Yourself/i });
    const modeBtn = page.getByRole('button', { name: /Auto AI|Manual: ON/i }).first();
    await expect(takeCtrl.or(modeBtn).first()).toBeVisible();
    if (await takeCtrl.isVisible().catch(() => false)) {
      await takeCtrl.click();
    } else {
      await modeBtn.click();
    }
    await expect(page.getByText(/Watch the blue car/i)).toHaveCount(0);
    await expect(page.getByText(/What mattered most/i)).toHaveCount(0);

    // 4-Brain mode (tucked behind "More" in Phase 2A) shows honest Ghost label
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: /4-Brain Chaos/i }).click();
    await expect(page.getByText(/Ghost: cars cannot touch each other/i)).toBeVisible();

    // Unit 5.7 with 0/35 does not claim mastery or show Done!
    await page.goto('/academy/module-5?unit=5.7');
    await expect(page.getByText('✓ Done!')).toHaveCount(0);
    await expect(page.getByText(/now you.ve mastered/i)).toHaveCount(0);

    // Spot-check previously broken units (1.2, 1.4, 1.5 now use guided 6-step cards; Ch. 2–5 retain 5-beat Bench goals)
    const unitIds = ['1.2', '1.4', '1.5', '2.1', '2.4', '3.5', '3.6', '4.2', '4.4', '4.7', '5.4', '5.5', '5.7'];
    for (const uid of unitIds) {
      const m = uid.split('.')[0];
      await page.goto(`/academy/module-${m}?unit=${uid}`);
      await page.waitForTimeout(180);
      await expect(page.getByText('✓ Done!'), `Unit ${uid} banner should start unmet`).toHaveCount(0);
      if (m !== '1') {
        await page.getByRole('button', { name: /3\. Bench/i }).click();
        await expect(page.getByText(/Discovery Goals \(0\//), `Unit ${uid} Discovery Goals should start 0/N`).toBeVisible();
      }
    }
  });

  test('11. Phase 2 Phone & Speed: A5 Continue scroll, A9 resume step, A8 landscape 844x390, and §18 7-viewport check', async ({ page }) => {
    // A5: 390x844 lesson Continue scrolls new step heading into view (tested on Unit 2.1 which uses the 5-beat flow)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/academy/module-2?unit=2.1');
    await page.waitForTimeout(250);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: /^Continue$/i }).click();
    await page.waitForTimeout(600);
    const headingBox = await page.getByText('Worked Example 1').first().boundingBox();
    expect(headingBox).not.toBeNull();
    expect(headingBox!.y, 'Step 2 heading should be in viewport after Continue').toBeGreaterThanOrEqual(0);
    expect(headingBox!.y, 'Step 2 heading should be above bottom of screen').toBeLessThan(800);

    // A9: reopening lesson resumes last visited step
    await page.getByRole('button', { name: /3\. Bench/i }).click();
    await expect(page.getByText('Step 3 of 5')).toBeVisible();
    await page.goto('/home');
    await page.goto('/academy/module-2?unit=2.1');
    await expect(page.getByText('Step 3 of 5')).toBeVisible();

    // A8: 844x390 landscape /play shows road canvas AND pedals inside viewport height
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/play');
    const takeCtrlLand = page.getByRole('button', { name: /Take Control Yourself/i });
    const modeBtnLand = page.getByRole('button', { name: /Auto AI|Manual: ON/i }).first();
    await expect(takeCtrlLand.or(modeBtnLand).first()).toBeVisible();
    if (await takeCtrlLand.isVisible().catch(() => false)) await takeCtrlLand.click();
    await page.waitForTimeout(250);
    const canvasBox = await page.locator('canvas').first().boundingBox();
    expect(canvasBox).not.toBeNull();
    expect(canvasBox!.y, 'Canvas should start high enough in 844x390').toBeLessThan(120);
    expect(canvasBox!.height, 'Canvas should have usable height in 844x390').toBeGreaterThanOrEqual(190);
    const gasBtn = page.getByRole('button', { name: /Throttle/i });
    if (await gasBtn.isVisible().catch(() => false)) {
      const gasBox = await gasBtn.boundingBox();
      expect(gasBox).not.toBeNull();
      expect(gasBox!.y + gasBox!.height, 'GAS pedal bottom must fit in 390px').toBeLessThanOrEqual(392);
    }

    // §18: 7-viewport overflow sweep on / and /play (including Large text mode at 390x844)
    const viewports = [
      { width: 360, height: 640 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of ['/', '/play']) {
        await page.goto(route);
        await page.waitForTimeout(120);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Overflow on ${route} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.documentElement.setAttribute('data-text-size', 'large'));
    await page.goto('/academy/module-1?unit=1.1');
    await page.waitForTimeout(200);
    const largeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(largeOverflow, 'Large text overflow on 390x844').toBeLessThanOrEqual(1);
  });

  test('12. Phase 3 Chapter 1 slice: FirstBrakeChallenge, rain toggle, Unit 1.1 chalk panel, Unit 1.5 Rule Driver card', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    // Zero popup: Cow challenge & BRAKE NOW visible immediately
    await expect(page.getByText(/A cow is ahead/i)).toBeVisible();
    const brakeBtn = page.getByRole('button', { name: /BRAKE NOW/i });
    await expect(brakeBtn).toBeVisible();
    await brakeBtn.click();
    await expect(page.getByText(/You needed/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/You had/i)).toBeVisible();
    await expect(page.getByText(/SAFE — Stopped in time|DANGER — Hit the cow/i)).toBeVisible();
    // Regression: top "Had" readout box must match the outcome card's "You had X m."
    const outcomeText = await page.getByRole('status').innerText();
    const hadMatch = outcomeText.match(/You had\s+([\d.]+ m)/);
    expect(hadMatch, 'Outcome card should show You had X m').not.toBeNull();
    await expect(page.locator('section[aria-label="First braking challenge"]').getByText(hadMatch![1]).first()).toBeVisible();

    // Rain mode switch uses monsoon road state label
    await page.getByRole('button', { name: /Try it in rain/i }).click();
    await expect(page.getByText(/RAIN ROAD \(LOW GRIP\)/i)).toBeVisible();

    // Unit 1.1 light chalk panel + plain-question title + Step 1 of 6 guided loop
    await page.goto('/academy/module-1?unit=1.1');
    await expect(page.getByText(/How fast is the gap closing\?/i).first()).toBeVisible();
    await expect(page.locator('.dnf-chalk-panel')).toBeVisible();
    await expect(page.getByText(/Step 1 of 6 · Situation/i)).toBeVisible();

    // Unit 1.5 also has the light chalk panel and Check tab shows Atlas · Rule-Based Unlocked
    await page.goto('/academy/module-1?unit=1.5');
    await expect(page.locator('.dnf-chalk-panel')).toBeVisible();
    await page.getByRole('tab', { name: 'Check' }).click();
    await expect(page.getByText(/Atlas · Rule-Based Unlocked/i)).toBeVisible();
  });

  test('13. Phase 4 Drivers, Chalk Rollout, Thinking View & Shared Road toggle', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });

    // Light chalk rollout across other chapters
    for (const r of ['/academy/module-2?unit=2.3', '/academy/module-4?unit=4.2', '/academy/module-5?unit=5.7']) {
      await page.goto(r);
      await expect(page.locator('.dnf-chalk-panel')).toBeVisible();
    }

    // Exam shows all 4 honest driver cards using canonical 200-road shippedEval200.json stats
    await page.goto('/exam');
    await expect(page.getByText(/The Four Drivers/i)).toBeVisible();
    await expect(page.getByText(/Nova · PPO: Ready/i)).toBeVisible();
    await expect(page.getByText(/46% on 200 roads/i)).toBeVisible();
    await expect(page.getByText(/200 unseen roads/i).first()).toBeVisible();

    // Proving Ground: Thinking View hidden in manual mode, drawerPerception/Debugger hidden in manual mode
    await page.goto('/play');
    const takeCtrl = page.getByRole('button', { name: /Take Control Yourself/i });
    const modeBtn = page.getByRole('button', { name: /Auto AI|Manual: ON/i }).first();
    await expect(takeCtrl.or(modeBtn).first()).toBeVisible();
    if (await takeCtrl.isVisible().catch(() => false)) await takeCtrl.click();
    else await modeBtn.click();
    await expect(page.getByText(/Thinking View/i)).toHaveCount(0);
    await expect(page.getByText(/Simulated Perception & Belief/i)).toHaveCount(0);

    // Switch back to Auto AI & 4-Brain Chaos (tucked behind "More" in Phase 2A) -> Ghost / Shared road toggle & Thinking View
    await page.getByRole('button', { name: /Manual: ON/i }).click();
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: /4-Brain Chaos/i }).click();
    await expect(page.getByText(/Ghost: cars cannot touch each other/i)).toBeVisible();
    await page.getByRole('button', { name: /Switch to Shared/i }).click();
    await expect(page.getByText(/Shared road: sandbox only \(not scored\)/i)).toBeVisible();

    await page.getByRole('button', { name: /Thinking View/i }).click();
    await expect(page.getByText(/Same Road, 4 Brains/i)).toBeVisible();
    await expect(page.getByText(/One Shared Road Observation/i)).toBeVisible();
  });

  test('14. Phase 5 Step 5A Chapter 2: plain-question titles & real §14 telemetry', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const checks = [
      { uid: '2.1', title: /What hides behind a stopped bus\?/i },
      { uid: '2.2', title: /Why do sensors jitter in fog\?/i },
      { uid: '2.3', title: /How do you map unknown road debris\?/i },
      { uid: '2.4', title: /How do you smooth a noisy radar dot\?/i },
      { uid: '2.5', title: /Why trust two sensors over one\?/i },
      { uid: '2.6', title: /Where is the car inside a dark tunnel\?/i },
      { uid: '2.7', title: /Which radar blip belongs to which scooter\?/i },
    ];
    for (const c of checks) {
      await page.goto(`/academy/module-2?unit=${c.uid}`);
      await expect(page.getByRole('heading', { name: c.title })).toBeVisible();
      await expect(page.locator('.dnf-chalk-panel')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Overflow on Unit ${c.uid} at 390x844`).toBeLessThanOrEqual(1);
    }
  });

  test('15. Phase 5 Step 5B Chapter 3: plain-question titles & chalk contrast', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const checks = [
      { uid: '3.1', title: /Why does checking every car get slow\?/i },
      { uid: '3.2', title: /Why do traffic jams appear with no crash\?/i },
      { uid: '3.3', title: /When should a car change lanes on the left\?/i },
      { uid: '3.4', title: /How does a car decide to merge or abort\?/i },
      { uid: '3.5', title: /How do you find the shortest safe path\?/i },
      { uid: '3.6', title: /How do you pick the smoothest curve around a truck\?/i },
      { uid: '3.7', title: /How does Atlas · Rule-Based react in time\?/i },
    ];
    for (const c of checks) {
      await page.goto(`/academy/module-3?unit=${c.uid}`);
      await expect(page.getByRole('heading', { name: c.title })).toBeVisible();
      await expect(page.locator('.dnf-chalk-panel')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Overflow on Unit ${c.uid} at 390x844`).toBeLessThanOrEqual(1);
    }
  });

  test('16. Phase 5 Step 5C Chapter 4: plain-question titles & honest locked Copy/Reward in Unit 4.7', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const checks = [
      { uid: '4.1', title: /Why isn’t one neuron enough to steer\?/i },
      { uid: '4.2', title: /How does a network know which weight to fix\?/i },
      { uid: '4.3', title: /Why does memorizing practice roads fail in real life\?/i },
      { uid: '4.4', title: /How does copying your drive create Echo · Behaviour Cloning\?/i },
      { uid: '4.5', title: /How does evolution grow a driving brain\?/i },
      { uid: '4.6', title: /How does trial-and-error reward learning work\?/i },
      { uid: '4.7', title: /How do all four drivers compare fairly\?/i },
    ];
    for (const c of checks) {
      await page.goto(`/academy/module-4?unit=${c.uid}`);
      await expect(page.getByRole('heading', { name: c.title })).toBeVisible();
      await expect(page.locator('.dnf-chalk-panel')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Overflow on Unit ${c.uid} at 390x844`).toBeLessThanOrEqual(1);
    }
    await expect(page.getByText(/Echo · Cloning/i).first()).toBeVisible();
    await expect(page.getByText(/Nova · PPO/i).first()).toBeVisible();
  });

  test('17. Phase 5 Step 5D Chapter 5: plain-question titles, honest 5.3 Illustration & 5.7 0/35 Locked', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const checks = [
      { uid: '5.1', title: /Which inputs changed the neural driver’s output most\?/i },
      { uid: '5.2', title: /What happened half a second before the crash\?/i },
      { uid: '5.3', title: /How do you catch dangers nobody predicted\?/i },
      { uid: '5.4', title: /When should the car pull over and hand back control\?/i },
      { uid: '5.5', title: /How do you test a car fairly across 100 roads\?/i },
      { uid: '5.6', title: /Why do careful cars freeze in Indian traffic\?/i },
      { uid: '5.7', title: /Are you ready to certify your car\?/i },
    ];
    for (const c of checks) {
      await page.goto(`/academy/module-5?unit=${c.uid}`);
      await expect(page.getByRole('heading', { name: c.title })).toBeVisible();
      await expect(page.locator('.dnf-chalk-panel')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Overflow on Unit ${c.uid} at 390x844`).toBeLessThanOrEqual(1);
    }
    await expect(page.getByText(/0\/35/).first()).toBeVisible();
  });

  test('18. Phase 6 Share & Return: og:image 1200x630, local analytics panel, first_brake counter', async ({ page, request }) => {
    // og:image meta tag points to real absolute Vercel URL and /og-image.png loads cleanly
    await page.goto('/');
    const ogUrl = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(ogUrl).toBe('https://drivernotfound.vercel.app/og-image.png');
    const imgRes = await request.get('/og-image.png');
    expect(imgRes.status()).toBe(200);
    expect(imgRes.headers()['content-type']).toContain('image/png');

    // Clicking BRAKE NOW increments on-device first_brake counter
    await page.getByRole('button', { name: /BRAKE NOW/i }).click();
    await expect(page.getByText(/You needed/i)).toBeVisible({ timeout: 10_000 });

    // /settings shows plain-English anonymous counts panel + 4 events + accessible opt-out switch
    await page.goto('/settings');
    await expect(page.getByText('Anonymous usage counts', { exact: true })).toBeVisible();
    await expect(page.getByText('first_brake')).toBeVisible();
    await expect(page.getByText('chapter1_done')).toBeVisible();
    await expect(page.getByText('daily_played')).toBeVisible();
    await expect(page.getByText('share_clicked')).toBeVisible();
    const toggle = page.getByRole('switch', { name: /Anonymous usage counts: ON/i });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.getByRole('switch', { name: /Anonymous usage counts: OFF/i })).toBeVisible();
  });

  test('19. Final Polish: exact landing h1, persistent Glossary label, signal contrast & 7-viewport overflow check', async ({ page }) => {
    const viewports = [
      { width: 360, height: 640 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Can you teach a car to understand the road?' })
      ).toBeVisible();

      // Persistent visible Glossary text label on every viewport (including 360px phones)
      const glossaryBtn = page.getByRole('button', { name: 'Open Glossary' });
      await expect(glossaryBtn).toBeVisible();
      await expect(glossaryBtn).toContainText('Glossary');

      // Ensure Glossary button is not clipped past right edge of header
      const box = await glossaryBtn.boundingBox();
      expect(box, `Glossary bounding box at ${vp.width}x${vp.height}`).not.toBeNull();
      expect(box!.x + box!.width, `Glossary right edge at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(vp.width + 1);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Landing overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
    }

    // Confirm Section 5 color-coded interactive equation chips update live on slider + monsoon toggle
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');
    // NH-44 preview: both yellow kerb lines and white lane lines share synced right-to-left scroll class
    await expect(page.locator('svg .anim-road-flow')).toHaveCount(4);
    await expect(page.getByText(/From Static Equation to Living Physics/i)).toBeVisible();
    await expect(page.getByText(/Car delay \(0\.15 s\)/i)).toBeVisible();
    await page.getByRole('button', { name: /Monsoon/i }).click();
    await expect(page.getByText(/Grip \(0\.44\)/i)).toBeVisible();

    // Confirm clicking Glossary opens drawer with clear 1-line subtitle
    await page.getByRole('button', { name: 'Open Glossary' }).click();
    await expect(page.getByText(/Plain-English road & AI terms/i)).toBeVisible();
  });
});
