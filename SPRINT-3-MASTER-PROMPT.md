# DriverNotFound — Sprint 3 Upgrade Prompt (Antigravity)
**Scope:** Principal Architect Polish & Gap Closure · Non-Vibe-Coded Editorial Landing Page · Publication-Grade KaTeX Math Across All 35 Units (Zero Computer Syntax) · Modular `BenchCanvas` Architecture · Deep Beginner-to-Advanced Curriculum for Modules 1–3 (Units 1.3–3.7) · Navigation, Error Boundary & Minute UX Polish

> **Important Operating Rule:** This is **Sprint 3 of 4** (building directly on your Sprint 1 & Sprint 2 upgrades). Preserve every existing feature, route, saved IndexedDB model/progress, passport, lab, worker, and Vitest test. **STOP at the end of Sprint 3** after pasting exact `typecheck`, `test`, and `build` verification outputs so the founder can inspect `localhost` on desktop and mobile (`375px`) before Sprint 4 (upgrading Modules 4–5 to deep mastery + replacing the 4 simplified AI benches `4.2, 4.3, 4.7, 5.1` with live algorithms + final production polish).

---

```markdown
You are a Principal Frontend Architect, Technical Editorial Designer, and Autonomous Systems Educator executing **Sprint 3 of 4** on `rachit47/drivernotfound`.

Before editing code, inspect:
- `index.html`, `src/App.tsx`, `src/index.css`
- `src/components/TopBar.tsx`, `src/components/MathTex.tsx` (or Sprint 1 KaTeX wrapper)
- `src/pages/LandingPage.tsx`, `src/pages/AcademyStudioPage.tsx`
- `src/academy/curriculum.ts`, `src/academy/module12.ts`, `src/academy/module345.ts`, `src/academy/BenchCanvas.tsx`
- `src/utils/licenceCard.ts`

Keep `src/core/` and `src/ai/` 100% pure TypeScript (zero React/DOM imports) and deterministic via `Mulberry32`.

====================================================================
WORKSTREAM 1: ELEVATE THE LANDING PAGE — COOL, ARCHITECTURAL, ZERO "VIBE CODE"
====================================================================
Eliminate every generic AI-generated SaaS cliché (crowded pill stacks, repetitive 3-column icon cards, neon glow borders, marketing buzzwords). Redesign `src/pages/LandingPage.tsx` to feel like **Stripe Press × Bartosz Ciechanowski × a real Autonomous Research Studio**:

1. **Editorial Architectural Hero (Above the Fold):**
   - Asymmetric two-column layout with crisp `1px` architectural hairline dividers, generous negative space, warm charcoal canvas (`#07090d` → `#121822`), restrained machined copper (`#d98a4a`) + crisp porcelain (`#f1f5f9`) highlights, and an ultra-subtle GPU-composited **drifting highway spline / contour backdrop** (CSS `transform`/`opacity` only, cleanly disabled under `prefers-reduced-motion: reduce`).
   - **Smart Returning-Learner Continuity:** Read `completedUnits` from `useAppStore()`. If the visitor has already completed ≥ 1 unit, display a sleek compact bar right in the hero: **`Continue Where You Left Off · Unit X.Y (N/35 completed) →`** alongside the primary CTA.
   - **Interactive Proof-of-Craft Hero Viewport (Not a Passive Teaser):**
     * Upgrade the live 60 FPS Hyderabad ORR canvas into a crisp **Interactive Mini-Proving Strip** with 3 tactile switches right beneath the road:
       1. **`Drop Cone`** (triggers live evasion + sonar cue)
       2. **`Monsoon Rain`** (shrinks road grip $\mu$ from `0.95` to `0.48` and slows Unit 404 automatically)
       3. **`Sensor X-Ray`** (toggles live TTC rays + planned curve ribbon)
     * Directly under the viewport, render a live **1-line KaTeX Formula Strip** (e.g., $\text{TTC} = \frac{d}{\Delta v}$) that substitutes the *actual live metres and closing speed* from the hero canvas in real time—instantly showing visitors that every graphic is backed by real physics and readable math.

2. **Interactive "Anatomy of Unit 404" 5-Module Blueprint (No Repetitive Box Grids):**
   - Build a clean, custom **interactive top-down SVG chassis schematic of Unit 404** with 5 clickable/hoverable architectural layers (`01 Chassis & Control` · `02 Optical Eyes & Kalman` · `03 Fast Algorithms & A*` · `04 Neural Minds` · `05 Safety & Forensics`).
   - Hovering or tapping any layer smoothly highlights that exact physical zone on Unit 404 (wheels, laser fan, path corridor, neural core, safety halo) and transitions the adjacent editorial panel showing what a beginner starts with, what advanced skill they reach, their live `X/7` progress bar, and a 1-click **`Open Module →`** link.

3. **"How We Teach" Visual Transformation Section:**
   - Replace generic feature bullet cards with an animated side-by-side **Before vs. After Teaching Card**:
     * *Left (How Textbooks Intimidate You):* Raw computer-style string `d_total = v*t_lat + v^2/(2*mu*g)` with zero context.
     * *Right (How DriverNotFound Teaches It):* Real KaTeX typesetting $d_{\text{stop}} = v \cdot t_{\text{delay}} + \frac{v^2}{2 \mu g}$ with colour-coded interactive symbol chips (`Speed`, `Reaction Delay`, `Tyre Grip`) and a mini interactive speed slider proving visually why doubling speed quadruples stopping distance.

4. **SEO, Brand Favicon & Metadata Polish (`index.html` + Dynamic Page Titles):**
   - Add a crisp inline/public **SVG Favicon** (`public/favicon.svg` — machined `404` / autonomous reticle mark in copper & charcoal) and wire it in `index.html`.
   - Update `index.html` with human-written `<meta name="description">`, Open Graph (`og:title`, `og:description`, `og:type`), Twitter Card meta tags, and valid JSON-LD (`WebApplication` + `Course`).
   - Add a lightweight `useDocumentTitle(title)` hook across all routes so browser tabs update accurately (`Unit 1.3: Stopping Physics — DriverNotFound`, `Proving Ground — DriverNotFound`, etc.).

====================================================================
WORKSTREAM 2: 100% PUBLICATION-GRADE KATEX MATH ACROSS ALL 35 UNITS
====================================================================
Inspect `src/academy/module12.ts` and `src/academy/module345.ts`: almost all formulas from Unit 1.3 through 5.7 are STILL written in ugly computer format (`v_rel = v_ego − v_target`, `a = a_max · [1 − (v/v0)^δ − (s*/s)²]`, `u_final = (TTC < 1.2s && boxedIn) ? −a_max : u_planner`, `IF side_gap < d_abort THEN state ← ABORT_RETURN`, `d_M = √((z − x̂)ᵀ · S⁻¹ · (z − x̂))`).

**Mandatory Global Formula Audit & Upgrade (ALL 35 Units + Term Registry):**
1. **Convert EVERY `mathFormula` across all 35 units (`1.1` through `5.7`) into valid, publication-grade LaTeX** rendered strictly through `<MathTex displayMode />` (KaTeX):
   - Use proper stacked fractions (`\frac{v^2}{2\mu g}` — NEVER `v^2 / (2*mu*g)`).
   - Use proper upright text subscripts (`v_{\text{ego}}`, `d_{\text{blind}}`, `a_{\text{lat}}`, `\Delta a_{\text{self}}`, `e_{\text{ct}}` — NEVER raw underscores rendered as plain text).
   - Replace pseudocode / JavaScript ternaries in Units `3.4`, `3.7`, `5.4`, `5.5` with clean mathematical piecewise notation:
     * Example Unit 3.7: $$u_{\text{final}} = \begin{cases} -a_{\max} & \text{if } \text{TTC} < 1.2\text{ s and all escape lanes blocked} \\ u_{\text{planner}} & \text{otherwise} \end{cases}$$
     * Example Unit 2.2: $$p(x) = \frac{1}{\sigma\sqrt{2\pi}} \exp\!\left(-\frac{(x - \mu)^2}{2\sigma^2}\right)$$
     * Example Unit 3.2: $$a = a_{\max}\left[1 - \left(\frac{v}{v_0}\right)^{\delta} - \left(\frac{s^*(v, \Delta v)}{s}\right)^2\right]$$
   - Also audit all `flowNodes`, `mathExplanation`, and `termRegistry.ts` entries so **zero raw `snake_case` or computer operators (`&&`, `? :`, `<=`, `!=`, `*`)** leak into prose!
2. **Interactive Symbol Explorer + Live Numerical Substitution (`<FormulaBreakdown />`):**
   - For every unit's math section, render:
     1. **Plain-English Reading:** *"In words: braking distance grows with speed squared, divided by twice your tyre grip."*
     2. **Crisp KaTeX Display Equation** with smooth horizontal scroll only if needed on `360px` phones (never overflows page!).
     3. **Tappable Colour-Coded Symbol Legend:** Each symbol rendered in KaTeX (`\mu`, `v`, `L`, `K`, `s^*`) + plain name + unit + everyday meaning.
     4. **Live Value Substitution Strip** (whenever bench sliders map to formula inputs): shows the exact numbers from the learner's current sliders plugged into KaTeX right beneath the symbolic equation!

====================================================================
WORKSTREAM 3: ARCHITECTURAL REFACTOR OF `BenchCanvas.tsx` + DEEPENING MODULES 1–3 (UNITS 1.3–3.7)
====================================================================
1. **Refactor Monolithic `src/academy/BenchCanvas.tsx` (1,660 lines) Into Clean Per-Module Benches:**
   - Split cleanly into:
     * `src/academy/benches/drawHelpers.ts` (shared car silhouettes, road grid, vector arrows, graph axes, label badges)
     * `src/academy/benches/module1Bench.ts` (`1.1`–`1.7`)
     * `src/academy/benches/module2Bench.ts` (`2.1`–`2.7`)
     * `src/academy/benches/module3Bench.ts` (`3.1`–`3.7`)
     * `src/academy/benches/module4Bench.ts` (`4.1`–`4.7`)
     * `src/academy/benches/module5Bench.ts` (`5.1`–`5.7` — ensure Unit `5.7` renders its dedicated Capstone Readiness Visual explicitly rather than falling into a default branch!)
     * Keep `src/academy/BenchCanvas.tsx` as a slim `< 200`-line shell handling HiDPI `ResizeObserver`, `document.hidden` pause, pointer/touch events, and dispatching cleanly to the right module renderer.
   - Attach an explicit **`benchFidelity`** classification to every unit (`'real-algorithm' | 'simplified-model' | 'illustration'`) rendered as a crisp, honest badge above the bench canvas with a 1-line tooltip explaining what is computed live vs. simplified for teaching.

2. **Expand Units `1.3` through `3.7` (All 19 Remaining Units of Modules 1, 2 & 3) to Full `DeepLessonContent` Standard:**
   - Bring EVERY unit in **Module 1 (`1.3–1.7`)**, **Module 2 (`2.1–2.7`)**, and **Module 3 (`3.1–3.7`)** up to the exact beginner-to-advanced depth established in Sprint 1's Units `1.1` & `1.2` (NEVER generic copy-pasted filler—every unit must authentically teach its own concept from Class 10 intuition up to real robotics):
     * **Module 1 (`1.3` Stopping & TTC · `1.4` Bicycle Geometry & Ackermann/ICR · `1.5` Forces & Friction Circle · `1.6` Feedback & PID Control · `1.7` Pure Pursuit & Stanley):** include real arithmetic worked examples (e.g., 50 vs. 100 km/h quadratic $4\times$ braking proof, bus vs. auto turning radius $R = L/\tan\delta$, dry vs. monsoon $\mu g$ grip budget, PID uphill droop vs. overshoot, lookahead vs. speed-scaled Stanley), common mistakes, and 2 varied checks with specific wrong-answer feedback.
     * **Module 2 (`2.1` Sensors & Bus Occlusion · `2.2` Gaussian Bell Curves & Latency · `2.3` Log-Odds Occupancy Grids · `2.4` 2D Kalman Filter · `2.5` Multi-Sensor Fusion & Curved EKF · `2.6` Tunnel Particle Filter · `2.7` Crowd Data Association & Cut-In Ghosts):** build probability, bell curves, log-odds, and Jacobian tangent slopes visually from everyday intuition before showing KaTeX equations, with 2 contrasting worked examples each.
     * **Module 3 (`3.1` Big-O & Spatial Quadtrees · `3.2` IDM & Phantom Traffic Jams · `3.3` MOBIL Politeness · `3.4` Behavioral State Machines & Hysteresis · `3.5` BFS / Dijkstra / A* & Binary Min-Heap · `3.6` Frenet Coordinates & Lattice Curves · `3.7` TTC Safety Shield & Full Classical Stack):** demystify $O(N^2)$ vs. $O(N\log N)$, string instability, politeness trade-offs, min-heap pops, and Frenet $(s, d)$ unrolling with concrete numerical examples and zero assumed CS degree.
   - Add **reusable animated SVG concept diagrams** (`src/academy/ConceptDiagrams.tsx`) mapped cleanly across Modules 1–3 (e.g., braking-carpet quadratic bar, friction-circle vector diagram, bus shadow cone, two-bell-curve Kalman merge, Quadtree 4-split, Frenet unroll animation) so every lesson has visual appeal *outside* the canvas too!

====================================================================
WORKSTREAM 4: ARCHITECTURAL & MINUTE POLISH GAPS (THE DETAILS THAT MAKE IT FEEL PRODUCTION-GRADE)
====================================================================
Fix these subtle engineering and UX gaps discovered across the repository:

1. **Declutter the 9-Item `TopBar.tsx`:**
   - Replace the cramped 9-item nav (`M1 | M2 | M3 | M4 | M5 | Play | Clone | Evolve | Exam`) with **5 clean primary destinations**:
     * **`Academy ▾`** (interactive popover/drawer listing all 5 Modules with titles, completion counts `X/7`, and instant jump—plus direct mobile drawer support)
     * **`Proving Ground`**
     * **`Clone Lab`**
     * **`Evolution Lab`**
     * **`100-Road Exam`**
   - Keep `Plain / Engineer` lens switch, Mute toggle, global progress pill (`N/35`), and the **`← Return to Mission`** breadcrumb crisp with zero wrapping from `360px` to `1440px`.
2. **Add `<ScrollToTop />` & `<AppErrorBoundary />` in `src/App.tsx`:**
   - Auto-scroll cleanly to top on route/unit transitions so visitors never land mid-page when navigating from Landing → Academy.
   - Wrap the app (and each heavy Canvas/Lab view) in a sleek Dark-Workshop **Error Boundary** with a `"Reload View / Reset Lab"` recovery button so no unexpected error ever leaves a dead blank screen.
3. **Module Mastery Transition Card (`AcademyStudioPage.tsx`):**
   - When a learner completes the 7th unit of Module 1, 2, or 3, display a refined animated **Subsystem Powered Up** card showing what physical layer on Unit 404 just came online + 2 direct actions: **`Test It in Proving Ground (Linked Mission) →`** and **`Start Next Module →`**.
4. **Update `licenceCard.ts` Palette:**
   - Align the downloadable PNG Certificate (`src/utils/licenceCard.ts`) with the new Warm Charcoal + Machined Copper (`#07090d`, `#121822`, `#d98a4a`, `#34d399`) workshop identity so even the exported PNG feels unified.
5. **Global Keyboard Shortcuts Help (`?` Key) & Modal Escape Discipline:**
   - Pressing `?` (outside text inputs) opens a sleek 1-screen **Shortcuts & Controls Cheat Sheet** (`Space`, `X`, `E`, `R`, `WASD`, `Esc`). Confirm every modal closes cleanly on `Escape` and backdrop click.

====================================================================
WORKSTREAM 5: AUTOMATED VERIFICATION & QUALITY GATE
====================================================================
Add / update Vitest tests in `tests/core.test.ts` verifying:
1. **Curriculum Integrity & Zero Computer-Formula Leaks:** All 35 units have non-empty valid KaTeX `mathFormula` strings containing zero raw JS operators (`&&`, `? :`, `!=`), and all 21 units in Modules 1–3 (`1.1`–`3.7`) have complete `deepLesson` content (`workedExamples.length >= 1`, `formula.symbols.length >= 2`, `checks.length >= 1`, and non-empty wrong-answer feedback on every option).
2. **Bench Fidelity Coverage:** Every single one of the 35 units declares an explicit valid `benchFidelity` classification.
3. All existing Sprint 1 & Sprint 2 tests (determinism, dynamic seeds, endless recycling, causal events, Quadtree parity, NEAT acyclicity, Kalman MSE, Backprop + Train/Val split, live saliency, CSV/URL codecs) continue to pass 100%.

Verify zero horizontal overflow (`scrollWidth <= clientWidth`) and `>= 44px` touch targets at `375×812` mobile across `/`, `/academy/module-1`, `/academy/module-2`, and `/academy/module-3`.

Run and paste EXACT terminal outputs of:
1. `npm run typecheck`
2. `npm test`
3. `npm run build`
4. `git status --short`

**STOP HERE after Sprint 3.** Summarize what changed and wait for my visual inspection of `localhost` (redesigned Landing Page, decluttered TopBar, KaTeX formulas + symbol tables, and deepened Modules 1–3) before we execute the final **Sprint 4** (deepening Modules 4–5 + replacing the 4 simplified benches `4.2, 4.3, 4.7, 5.1` with true live algorithms + final release audit).
```
