# DriverNotFound — Extreme Multi-Device & Canvas Responsiveness Audit & Upgrade Prompt
*(Audited Against Commit `66914c11` · Covers `320px` Small Phones, `375–430px` Portrait & Landscape Phones, `600–1024px` Foldables/Tablets, `1280–1440px` Laptops, and `2560px+` Ultrawide Monitors)*

> **How to Use This Prompt:**
> Paste this prompt into Antigravity as a dedicated **Responsiveness & Mobile-First Craft Pass** (you can run it immediately on your current repo, or after any DriverNotFound 3.0 phase). It is strictly scoped to **layout, viewport architecture, responsive HTML5 Canvas rendering, multi-touch ergonomics, and cross-device QA**—preserving 100% of your physics, AI engines, lessons, and saved data with zero regressions.

---

```markdown
You are a Staff Frontend Architect, Responsive Design Systems Engineer, and HTML5 Canvas/Mobile Ergonomics Specialist performing an **Extreme Multi-Device Responsiveness Audit & Upgrade** across every screen, modal, SVG, and interactive `<canvas>` in **DriverNotFound** (`Rachit47/DriverNotFound`).

Your mandate: make DriverNotFound feel **native-app crisp** across EVERY viewport—from `320×568` / `360×800` budget Android phones and `844×390` landscape phones to `768×1024` tablets, `1440×900` laptops, and `2560×1440` ultrawide displays—with **special focus on Simulator & Academy Canvas screens**, which currently crowd, clip, or fight touch gestures on mobile.

Preserve ALL existing features, routes, physics, AI engines, Web Workers, KaTeX lessons, IndexedDB storage, and Vitest tests. Never downgrade desktop polish to fix mobile, and never hide essential learning or simulation capabilities on phones.

====================================================================
0. FIRST: AUDIT EVERY FILE ON DISK BEFORE EDITING
====================================================================
Inspect these exact files and verify every responsive bottleneck before writing code:
- `index.html`, `src/index.css`, `src/components/TopBar.tsx`
- `src/game/HighwayCanvas.tsx`, `src/pages/ProvingGroundPage.tsx`, `src/components/MiniTestTrack.tsx`
- `src/academy/BenchCanvas.tsx`, `src/pages/AcademyStudioPage.tsx`
- `src/academy/benches/drawHelpers.ts`, `module1Bench.ts` … `module5Bench.ts`
- `src/academy/ConceptDiagrams.tsx`, `src/components/FormulaBreakdown.tsx`, `src/components/TermRefresherModal.tsx`, `src/components/GlossaryPassportDrawer.tsx`
- `src/pages/LandingPage.tsx`, `src/pages/CloneLabPage.tsx`, `src/pages/EvolveLabPage.tsx`, `src/pages/ExamPage.tsx`

====================================================================
WORKSTREAM 1: EXTREME CANVAS & SIMULATOR RESPONSIVENESS (HIGHEST PRIORITY)
====================================================================
Canvas screens cannot rely on CSS `w-full` alone—internal camera projection, font sizes, panel splits, and touch physics MUST adapt dynamically to container width `w`, container height `h`, and orientation.

1. **Dynamic Multi-Device Camera & DPR Scaling (`src/game/HighwayCanvas.tsx`):**
   - **Fix Narrow-Screen Road Clipping & Ultrawide Over-Zoom:**
     * Currently `const scale = Math.min(13.5, Math.max(8.2, w / 68))` forces `8.2 px/m` even on `360px` phones, cramping 4-lane roads + curves + shoulders.
     * Replace with an aspect-aware camera solver:
       - Compute `corridorSpanMeters = halfW * 2 + 10` (full road + shoulders + curve margin).
       - Compute `widthBasedScale = (w * 0.86) / corridorSpanMeters` and `heightBasedScale = h / 46`.
       - Clamp cleanly: `const scale = clamp(Math.min(widthBasedScale, heightBasedScale * 1.35), 4.8, 14.5)`.
       - Adapt `egoScreenY`: `h < 420 ? h * 0.72 : w < 520 ? h * 0.70 : h * 0.74` (and push up slightly when on-screen touch pedals are visible so pedals NEVER cover Unit 404!).
     * Scale canvas typography & car badges cleanly by `const uiScale = clamp(w / 520, 0.78, 1.15)` so labels stay legible without colliding on `360px` screens.
     * Support **Tap-to-Drop Chaos** via `onPointerUp` (ignoring drags/scrolls) with a brief expanding ripple ring so mobile touch placement feels instant and accurate.
     * Cap DPR intelligently (`Math.min(window.devicePixelRatio || 1, w < 500 ? 2 : 2.5)`) and keep `ResizeObserver` + `orientationchange` listener synced with zero stretched frames.

2. **Responsive Dual-Layout Engine for All 35 Academy Benches (`src/academy/benches/drawHelpers.ts`, `BenchCanvas.tsx`, `module1Bench.ts` … `module5Bench.ts`):**
   - **Root Problem Today:** Benches like `1.1` (Drone vs. Ego), `1.5` (Skid Pad + Friction Circle), `2.2` (Fog + Bell Curve), `3.5` (A* Grid + Heap), `3.6` (Dual Frenet), `4.1` (Road + Neuron), `4.5` (Ghosts + NEAT), `5.1` (Saliency Bars), and `5.2` (Latency Waterfall text) hardcode horizontal `w * 0.5` splits, fixed `36–40px` margins, and long single-line canvas labels that clip off on `< 480px` phones.
   - **Upgrade:**
     * Add a shared helper `getBenchLayout(w: number, h: number)` in `drawHelpers.ts` returning:
       - `isTiny` (`w < 380`), `isCompact` (`w < 540`), `pad` (`isTiny ? 10 : isCompact ? 14 : 24`), `fontScale` (`isTiny ? 0.85 : 1`), `stackVertically` (`w < 480` for dual-panel benches!), and `drawClampedText(ctx, text, x, y, maxWidth)` (truncating or wrapping cleanly so ZERO canvas text ever clips outside bounds!).
     * Refactor every dual-panel bench across `module1Bench.ts`–`module5Bench.ts` so when `layout.stackVertically === true`, Panel A renders cleanly in the top half and Panel B in the bottom half (with dynamically taller mobile container height `h-[350px]` on dual-panel units vs. `h-[280px]` on single-panel units in `AcademyStudioPage.tsx`).
     * Fix **Unit `5.2` & `5.1` text truncation** on `360px` width (split single-line telemetry captions into 2 compact lines when `isCompact`).
     * **Smart Touch-Scroll Discipline (`BenchCanvas.tsx`):**
       - Do NOT force `touch-action: none` on all 35 benches! That traps vertical page scrolling when a user's thumb lands on a read-only bench.
       - Apply `touch-action: none` ONLY on interactive canvas-drag/paint units (`2.3`, `2.4`, `3.1`, `3.5`, plus any drag handle), and use `touch-action: pan-y` on all other benches so mobile vertical scrolling stays effortless!
       - Add a crisp **`⛶ Expand / Fullscreen`** button in the top-right corner of the Bench Canvas container (and Proving Ground stage) so mobile users can expand any simulation cleanly to `100dvh` with a floating close button.

3. **Proving Ground Mobile Cockpit Overhaul (`src/pages/ProvingGroundPage.tsx`):**
   - **Fix Breakpoint Mismatch:** Align `.dnf-cockpit-grid` (`src/index.css`) and `drawerOpen` / `aside` breakpoints identically at `1024px` (`lg:`) so there is ZERO `960px–1023px` tablet dead zone! Add a smooth dimmed backdrop behind the mobile slide-over Inspector Drawer (`onClick={() => setDrawerOpen(false)}`, `Escape` closes, body scroll locked while open).
   - **Fix Clipped Welcome & Crash Debrief Overlays:**
     * Currently both overlays use `absolute inset-0` inside the canvas box, which clips tall debrief cards on `360×640` or landscape `844×390` phones!
     * Upgrade both **Welcome Overlay** and **Crash/Finish Debrief Overlay** to a **`fixed inset-0 z-[110]` responsive sheet** (`items-end sm:items-center`, `max-h-[88dvh] overflow-y-auto`, `pb-safe`) with a subtle translucent backdrop so you still glimpse the paused road behind it while EVERY metric and action button remains 100% scrollable and reachable on every phone!
   - **Declutter Mobile Top Bar & Floating HUD Overlays:**
     * On `< 640px`, collapse secondary Proving Ground toolbar buttons (`Share`, `CSV`, `Endless`, `Seed`) into a clean single-row scrollable chip bar or `"Tools ▾"` popover instead of wrapping into 3 tall rows that steal road space.
     * Remove `!min-h-[32px]` overrides on mobile (`< 720px`)—enforce a real **`44×44px` minimum touch target** on primary mobile buttons (`Play/Pause`, `Reset`, `Inspector`, `Manual`).
     * Keep the top-canvas telemetry HUD ultra-compact on phones (`Speed` + `TTC` + `Grip μ` in one slim pill) and constrain the inline Co-Pilot toast cleanly (`left-2.5 right-2.5 sm:right-auto sm:max-w-[340px]`) so it never clips off-screen.
   - **True Multi-Touch Ergonomic Driving Pedals (Portrait + Landscape Phones):**
     * Upgrade touch pedals (`◀`, `▶` on bottom-left; `BRK`, `GAS` on bottom-right) with:
       - `e.preventDefault()`, `e.currentTarget.setPointerCapture(e.pointerId)` on `onPointerDown`, and clean release on `onPointerUp` / `onPointerCancel` / `window.blur` so **simultaneous steering + gas/brake multi-touch** works reliably on iOS Safari & Android Chrome with zero stuck pedals and zero accidental text selection!
       - Respect `env(safe-area-inset-bottom)` and `env(safe-area-inset-left/right)` on notched phones in both portrait and landscape.
       - Add a subtle tactile active glow + press scale on each pedal.
   - **Fix Landscape Phone Viewport (`max-height: 500px`):**
     * Replace fixed `min-h-[390px]` on the highway stage with `min-h-[240px] sm:min-h-[360px]` so landscape phones (`667×375`, `844×390`) keep TopBar + Road + Chaos/Scrubber bar cleanly visible in one viewport without trapping the user!

4. **MiniTestTrack Mobile Polish (`src/components/MiniTestTrack.tsx`):**
   - Make embedded Clone Lab & Evolution Lab test tracks use `h-[240px] sm:h-[290px]` with scrollable debrief cards (`overflow-y-auto max-h-full`) so the crash explanation overlay never clips inside the mini-track box on small screens.

====================================================================
WORKSTREAM 2: ALL OTHER SCREENS, TABLES, FORMULAS & TOUCH INTERACTIONS
====================================================================
Audit and elevate every single remaining screen and shared component:

1. **Global Typography, Safe Areas & Breakpoint Consistency (`src/index.css`, `src/components/TopBar.tsx`):**
   - Enforce `overflow-x: clip` on `html, body` and verify zero child element forces horizontal document scroll at `320px`, `360px`, `375px`, `414px`, `768px`, `1024px`, `1440px`, and `2560px`.
   - Upgrade `TopBar.tsx` mobile icon buttons (`Mute`, `Menu`, `Glossary`) from `32–34px` to comfortable **`40–44px`** touch targets on `< 768px`, and clamp the desktop `Academy ▾` popover width (`w-[min(320px,calc(100vw-24px))]`) so it never clips on narrow tablets.
   - Respect `env(safe-area-inset-left/right/top/bottom)` on sticky bars, drawers, and bottom bars.

2. **Academy Studio (`src/pages/AcademyStudioPage.tsx`, `FormulaBreakdown.tsx`, `ConceptDiagrams.tsx`):**
   - **Auto-Center Active Unit Pill:** On unit change, smoothly scroll the active tab inside the horizontal 7-unit strip into view (`scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })`), and add subtle left/right gradient edge masks so mobile users clearly see the strip is horizontally scrollable.
   - **KaTeX Mobile Overflow Containment:** Wrap display KaTeX blocks in `overflow-x-auto max-w-full` with slightly scaled mobile math font size (`@media (max-width: 480px) { .katex-display { font-size: 0.92em; } }`) so long formulas like IDM or Gaussian density stay crisp and readable without breaking card layout.
   - **Sticky Mobile Beat Navigation:** Keep the bottom `← Back | Beat X/5 | Continue →` bar pinned cleanly with `pb-safe`, generous `44px` buttons, and enough bottom padding on the page so content is never hidden behind it.
   - **Sliders & Range Controls:** Enlarge `.dnf-dial` thumb hit areas cleanly on coarse pointers (`@media (pointer: coarse)`) so dragging sliders on phones feels effortless and never accidentally triggers browser back-swipe gestures.

3. **Landing Page (`src/pages/LandingPage.tsx`):**
   - Audit hero spacing, headline fluid scaling (`clamp(28px, 6vw, 54px)` so `320px–360px` phones never awkwardly wrap single words), hero 3-button strip (`min-h-[44px]` on mobile, stacking cleanly if `< 360px`), and Unit 404 Anatomy SVG (`grid-cols-2 sm:grid-cols-5` layer buttons with clean 5th-item span on 2-col mobile so there is no awkward orphan button!).
   - Ensure the Hero Hyderabad preview canvas scales road width & fonts gracefully at `320px`–`420px`.

4. **Clone Lab, Evolution Lab & 100-Road Exam (`CloneLabPage.tsx`, `EvolveLabPage.tsx`, `ExamPage.tsx`):**
   - **Tap-to-Inspect on Touchscreens (Never Hover-Only!):** Any interactive tooltip on `GenomeSvg` nodes/connections, Neural Network layers, or Exam charts MUST work on **tap/click** as well as hover, with a clean mobile detail strip right beneath the SVG!
   - **Responsive Policy Comparison Cards in `ExamPage.tsx`:** Keep the full comparison `<table>` on `md:` (`>= 768px`) and render crisp **stacked Policy Scorecard Cards** on mobile (`< 768px`) so learners NEVER have to awkwardly pan a `min-w-[520px]` table sideways on a phone to compare Math vs. NEAT vs. Clone vs. Heuristic!
   - **Responsive Chart SVGs:** Ensure Loss curves, Fitness curves, and the Minimum TTC CDF curve maintain legible axis labels and readable font proportions at `340px` width without overlapping tick labels.

5. **Modals & Drawers (`TermRefresherModal.tsx`, `GlossaryPassportDrawer.tsx`, `ShortcutsModal.tsx`):**
   - Convert mobile modals to ergonomic bottom-sheet/centered sheets (`max-h-[90dvh]`, sticky header with `44px` close `✕`, smooth inner scroll, `pb-safe`, `overscroll-contain`).

====================================================================
WORKSTREAM 3: AUTOMATED RESPONSIVE & CANVAS VERIFICATION GATE
====================================================================
1. **Add Pure-TS Canvas Layout Unit Tests (`tests/core.test.ts`):**
   - Test `getBenchLayout(w, h)` and `HighwayCanvas` camera scale solver across `320×568`, `375×812`, `844×390` (landscape phone), `768×1024`, `1440×900`, and `2560×1440`:
     * Road width + shoulders strictly fit inside `w` at every breakpoint.
     * Dual-panel benches automatically switch to `stackVertically = true` below `480px`.
     * Zero `NaN`, zero negative dimensions, zero infinite scales.
2. **Run Full Verification Suite & Paste Exact Output:**
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
   - `git status --short`
3. **Device Matrix Manual/Browser Audit Checklist (Report Actual Verified Status Per Viewport):**
   Verify every route (`/`, `/academy/module-1`..`5`, `/play`, `/clone`, `/evolve`, `/exam`) at:
   - `320×568` & `360×800` (small Android portrait)
   - `390×844` (modern iPhone portrait)
   - `844×390` (landscape phone — especially Proving Ground + Touch Pedals + Debrief!)
   - `768×1024` & `990×768` (iPad / tablet — verifying zero `960px–1023px` drawer dead zone!)
   - `1440×900` & `2560×1440` (desktop & ultrawide)

Confirm zero horizontal page overflow (`document.documentElement.scrollWidth <= window.innerWidth`), zero clipped canvas text, smooth multi-touch pedals, and zero regressions to existing features.
```
