# DriverNotFound — Sprint 1 Upgrade Prompt (Antigravity)
**Scope:** Visual & Motion Polish · Beginner-First Deep Teaching System (KaTeX + Diagrams + Pilot Units 1.1 & 1.2) · Causal Crash/Finish Debrief Popup · Dynamic Traffic & Endless Mode (Fixing Fixed-Seed Repetition)

> **Important Operating Rule:** This is **Sprint 1 of 4**. Preserve every existing route, module (5 modules / 35 units), lab, worker, saved IndexedDB model/progress, and Vitest test. **STOP at the end of Sprint 1** after pasting exact `typecheck`, `test`, and `build` verification outputs so the founder can inspect `localhost` on desktop and mobile (`375px`) before Sprint 2 begins.

---

```markdown
You are a Principal Product Designer, Autonomous Simulation Engineer, and Interactive Robotics Educator upgrading the existing `rachit47/drivernotfound` repository (React + TypeScript + Vite + Tailwind + Zustand + Vitest).

This is a **surgical, production-grade upgrade — NOT a rewrite and NOT a downgrade.** Preserve all 5 modules, 35 units, Proving Ground, Clone Lab, Evolution Lab, 100-Road Exam, Web Workers, audio engine, and local storage compatibility.

Before editing code, inspect:
- `package.json`, `src/index.css`, `src/App.tsx`
- `src/pages/LandingPage.tsx`, `src/pages/ProvingGroundPage.tsx`, `src/pages/AcademyStudioPage.tsx`
- `src/core/simulation.ts`, `src/core/scenarios.ts`, `src/core/types.ts`
- `src/academy/curriculum.ts`, `src/academy/module12.ts`, `src/academy/BenchCanvas.tsx`
- `src/ui/termRegistry.ts`, `src/components/TermRefresherModal.tsx`

Then execute **all 4 workstreams of Sprint 1** below cleanly, keeping `src/core/` and `src/ai/` 100% pure TypeScript (zero React/DOM imports).

====================================================================
WORKSTREAM 1: DISTINCTIVE DARK ENGINEERING WORKSHOP & UI MOTION
====================================================================
1. **Remove Unused Bloat:**
   - Uninstall unused `pixi.js` from `package.json` (confirm zero active runtime imports; clean up any stale comment references).
   - Install `katex` and `@types/katex` (import `katex/dist/katex.min.css` cleanly in `src/main.tsx`).

2. **Upgrade the Dark Design System (`src/index.css`):**
   - Keep dark mode, but elevate it from a flat generic dark dashboard into a **tactile, warm-charcoal Automotive Research Workshop**:
     * `--bg-void: #07090d` (deep warm ink, not harsh blue-black)
     * `--bg-canvas: #0c1017`
     * `--bg-surface: #121822` (elevated workshop slate with subtle 1px top highlight `rgba(255,255,255,0.05)`)
     * `--bg-well: #090d13`
     * `--accent-warm: #d98a4a` (restrained machined copper for primary highlights, editorial callouts, and interactive step markers)
     * `--accent-sage: #4ade80` / `--accent-mineral: #34d399` (safe states)
     * Keep the 4 AI Policy colours strictly consistent and distinct from safety states:
       - Classical Math: `#38bdf8` (Sky Cyan)
       - Evolved NEAT: `#a78bfa` (Violet)
       - AI Twin / Manual: `#f4f7fb` (Pearl White)
       - RL Policy: `#2dd4bf` (Teal)
     * Keep Threat Severity strictly reserved: Safe `#34d399`, Caution `#f59e0b`, Critical `#f43f5e`.
   - **Typography & Readability:** Increase prose body text to `15px` (`line-height: 1.68`) in readable Inter/sans font; restrict monospace strictly to numeric telemetry, values, and code. Eliminate tiny cramped uppercase labels (`< 10px`). Aim for WCAG AA `>= 4.5:1` contrast.
   - **Purposeful UI Motion & Transitions (Outside the Simulator!):**
     * Add smooth, tasteful CSS/component animations respecting `prefers-reduced-motion`:
       - Staggered entrance transitions on hero, lesson beats, and mission cards (`fadeSlideUp`).
       - Animated progress bar fills, beat-indicator pill glide, and smooth expandable accordions (`grid-template-rows` transition).
       - Interactive tactile micro-feedback on controls, quiz selections, and discovery goal completions (subtle checkmark pop + highlight sweep).
       - Animated **SVG Concept Diagrams** inside the Landing Page and Lessons (so visuals outside the canvas feel alive, clear, and publication-grade like *Brilliant.org* / *Bartosz Ciechanowski*).

3. **Human-First, Zero-Jargon Landing Page (`src/pages/LandingPage.tsx`):**
   - Rewrite hero copy in clear, curious, welcoming English — **zero buzzword dump** ("Multi-Paradigm AI", "A*", "NEAT", "SOTIF" must NOT appear in the hero paragraph):
     * Lead with a relatable hook about **Unit 404** (e.g., *"Can you teach a car to understand the road?"*) explaining in 2 plain sentences that anyone — even without maths, coding, or robotics background — starts with everyday ideas and gradually builds real self-driving intelligence.
   - Preserve the interactive **Hyderabad Road Preview** (`Drop Surprise Cone`) and enhance it with a brief live caption explaining *what Unit 404 just noticed and why it steered*.
   - Present the 5-step learning arc visually with clean spacing (not repetitive identical card boxes) and animated road-line connectors.

====================================================================
WORKSTREAM 2: FIX FIXED-SEED REPETITION & BUILD CAUSAL CRASH/FINISH DEBRIEF
====================================================================
Solve the two biggest simulation frustrations directly in `src/core/` and `src/pages/ProvingGroundPage.tsx`:

1. **Dynamic Traffic vs. Fixed-Seed Mode + Endless Free-Drive (`src/core/scenarios.ts`, `src/core/simulation.ts`, `src/pages/ProvingGroundPage.tsx`):**
   - Right now, every city mission uses one hardcoded seed (`10401`, `10402`, ...) and ends at almost the exact same short distance (`500–580 m`, ~24 seconds), making Hyderabad, Bengaluru, Mumbai, etc. feel identical and always stop at the exact same moment.
   - **Upgrade:**
     * Keep deterministic `Mulberry32` inside `src/core/` (never use raw `Math.random()` inside `src/core/`), so replays and benchmarks stay 100% reproducible.
     * Add a clear **Traffic Variety toggle** in Proving Ground:
       - **`Dynamic Traffic` (default on Retry / Free Drive):** generates a fresh deterministic seed on each new run (`nextSeed`) and displays the active seed `#` so every drive creates genuinely different traffic patterns, gaps, cut-ins, and outcomes — while still letting you share or replay any exact run!
       - **`Fixed Challenge Seed`:** locks the canonical mission seed for fair apple-to-apple retries or Daily Corridor leaderboards.
     * Vary mission distances and city road personalities meaningfully (e.g. `550 m` quick sprint up to `1,100 m` endurance corridors, distinct actor mixes, lane widths, curve amplitudes, and weather visibility per city) **AND** add an **`Endless Corridor`** toggle where traffic continuously recycles ahead so Unit 404 never abruptly stops at 24 seconds unless a crash happens or the user stops it!

2. **Structured Causal Event Engine (`src/core/events.ts`):**
   - Create a reusable `SimulationEvent` type used across Proving Ground (and ready for Labs in Sprint 2):
     ```ts
     export type SimEventKind =
       | 'collision'
       | 'off-road'
       | 'mission-passed'
       | 'near-miss'
       | 'skid-warning'
       | 'safe-avoidance';

     export interface SimulationEvent {
       id: string;
       kind: SimEventKind;
       severity: 'info' | 'warning' | 'critical' | 'success';
       timeSec: number;
       tick: number;
       policy: PolicyId;
       title: string;
       whatHappened: string;
       whyItHappened: string;       // Derived strictly from REAL sim telemetry (speed, gap, TTC, grip mu, actor kind)
       keyMetricLabel: string;
       keyMetricValue: string;
       whatVehicleDid: string;
       tryNext: string;
       linkedUnitPath: string;      // e.g. '/academy/module-1?unit=1.3'
       linkedUnitTitle: string;
     }
     ```
   - Emit real `SimulationEvent` records directly from `HighwaySimulation.step()` whenever:
     * The focused vehicle **collides** (capture exact actor kind, impact speed km/h, pre-impact TTC, grip $\mu$, and whether braking started late or road was wet).
     * The focused vehicle goes **off-road** (capture lateral offset, speed, slipping status).
     * A mission **completes** (capture avg speed, RMS jerk, stars earned, and which star was missed if `< 3`).
     * Notable **safe avoidance** or **skid warning** occurs (subtle non-blocking inline banner, never spammy).

3. **Production-Grade Post-Crash / Mission Debrief Overlay + Guided First-Time Start (`src/pages/ProvingGroundPage.tsx`):**
   - **Never silently freeze on a crash!** Previously, when `focus.crashed === true`, `ProvingGroundPage.tsx` paused with zero explanation or next action.
   - Now, when a **Collision**, **Off-Road**, or **Mission Complete** occurs for the focused vehicle:
     * Smoothly pause and open a crisp, animated **Event Debrief Card** (positioned cleanly so the user can still see the road/crash scene behind or beside it) displaying:
       1. **What happened** & **Why it happened** (real numbers, plain English first).
       2. **Key measurements at the moment** (Speed, Min TTC, Grip $\mu$, Jerk — each with unit and plain meaning).
       3. **What to try next** (actionable guidance).
       4. **4 Clear Next-Direction Buttons:**
          - **`⟲ Rewind 5s (0.25× Slow-Mo)`** — jumps into the Ring Buffer to watch the exact 200ms before impact!
          - **`🎲 Retry With New Traffic`** — rolls a fresh dynamic seed immediately.
          - **`↻ Retry Exact Same Seed`** — re-tests the exact same scenario to see if your tweak worked.
          - **`📘 Learn the Concept →`** — jumps directly to the linked Academy unit (or Next Mission on pass!).
   - **Fix Cold Auto-Start for First-Time Visitors:** On first entry to `/play` (stored in local state / vault, skippable anytime), start **paused** with a clean 10-second **Welcome Mission Card** offering 3 clear choices: **`▶ Watch Unit 404 Drive`**, **`🎮 Take Control Yourself`**, or **`⚡ Compare 4 AI Brains`**, with a quick visual legend of what the green/amber/red rays and cyan path mean.

====================================================================
WORKSTREAM 3: DEEP TEACHING SCHEMA, KATEX FORMULAS & GOLD-STANDARD PILOT (UNITS 1.1 & 1.2)
====================================================================
1. **Upgrade Lesson Schema (`src/academy/types.ts` + backward-compatible `UnitSpec`):**
   - Extend `UnitSpec` with optional rich pedagogy fields (`deepLesson?: DeepLessonContent`) so all 35 existing units keep working with zero regressions while Sprint 1 delivers the gold standard on **Units 1.1 & 1.2** (and Sprints 3–4 populate Units 1.3–5.7):
     ```ts
     export interface FormulaSymbol {
       symbolLatex: string;      // e.g. 'v_{\\text{rel}}'
       name: string;             // Plain English name
       meaning: string;          // Beginner explanation
       unit: string;             // e.g. 'km/h or m/s'
       color: string;            // Matches visual highlight
     }

     export interface WorkedExampleStep {
       stepTitle: string;
       explanation: string;
       mathLatex?: string;
     }

     export interface WorkedExample {
       title: string;
       scenario: string;
       given: string[];
       find: string;
       steps: WorkedExampleStep[];
       result: string;
       sanityCheck: string;      // "Why this answer makes real-world sense"
     }

     export interface CheckActivity {
       type: 'mcq' | 'predict' | 'spot-mistake';
       prompt: string;
       options: {
         label: string;
         isCorrect: boolean;
         feedback: string;       // Specific, teaching feedback for EVERY wrong & right choice
       }[];
       hint: string;
     }

     export interface DeepLessonContent {
       whyItMatters: string;
       startFromWhatYouKnow: string[];  // 3-4 short, zero-jargon intuition steps
       animatedDiagramId: string;       // Renders live animated SVG concept visual
       stepByStepTerms: {
         simpleIdea: string;
         whyNeeded: string;
         everydayExample: string;
         formalName: string;
       }[];
       workedExamples: WorkedExample[]; // 2 contrasting real examples (e.g. same-lane vs wrong-way)
       formula: {
         problemSolved: string;
         latex: string;
         plainReading: string;          // How to read the equation aloud in English
         symbols: FormulaSymbol[];
         assumptions: string;
         liveLinkNote: string;          // Connects directly to the bench sliders
       };
       experimentGuide: {
         whatControlsDo: { controlId: string; effect: string }[];
         whatToWatch: string;
         takeaway: string;
       };
       commonMistakes: { myth: string; reality: string }[];
       checks: CheckActivity[];         // Multiple varied checks with rich feedback + retry
       nextLessonBridge: string;
     }
     ```
   - **Zero Underscore Leaks:** Eliminate raw `v_rel`, `v_ego`, `v_target`, `e_ct` plain text strings in UI! Build a reusable `<MathTex latex="..." displayMode={...} />` component backed by **`katex`** that renders crisp fractions, subscripts (`v_{\text{rel}}`), Greek letters, and vectors with graceful fallback — and NEVER exposes raw LaTeX syntax.

2. **Upgrade `AcademyStudioPage.tsx` With Progressive Depth & Interactive Concept Diagrams:**
   - Replace cramped thin text beats with a spacious, scannable **Progressive Disclosure Studio**:
     * **1. Story & Intuition** (Why it matters + Start From What You Know + **Animated SVG Concept Diagram** + Simple-English-first term cards).
     * **2. Worked Example** (Step-by-step interactive reveal through 1–2 concrete numerical examples with real Indian highway speeds and sanity checks).
     * **3. Live Lab Bench** (Clear "What each dial changes & what to watch" instructions + auto-checked Discovery Goals + **Honesty Fidelity Badge**: `Real Physics Engine` / `Simplified Teaching Model` / `Illustration`).
     * **4. Formula & Engineering Math** (Rendered via KaTeX + colour-coded Symbol & Unit table + live values pulled straight from the learner's current bench sliders!).
     * **5. Check & Connect** (Multi-question interactive checks where every wrong answer explains the exact misconception + offers a hint + lets you retry, followed by a clear bridge to the next unit).

3. **Author True Beginner-to-Advanced Gold-Standard Content for Units 1.1 & 1.2:**
   - **Unit 1.1 (`Coordinate Frames & Relative Vectors`):**
     * Teaches speed vs. direction (vectors) from absolute scratch, animated SVG showing Drone Map rotating into Unit 404's Windshield/Ego View, 2 full worked examples (same-lane highway pass vs. wrong-way scooter head-on addition), live KaTeX calculation updating as sliders move, common mistakes ("speed = velocity", "wrong-way speeds subtract"), and 2 interactive checks with rich feedback.
   - **Unit 1.2 (`Visual Calculus: Position, Speed, Acceleration & Jerk`):**
     * Teaches rate-of-change ("steepness of a hill") with zero calculus prerequisites, animated SVG showing Position → Speed → Acceleration → Jerk curves alongside a tilting Dashboard Chai Cup, 2 worked examples (gentle 4-second stop vs. panic 0.4-second slam brake), live KaTeX slope readout, common mistakes ("high steady speed spills chai", "constant braking has high jerk"), and 2 interactive checks.
   - Also upgrade `src/ui/termRegistry.ts` and `TermRefresherModal.tsx` so terms show **Simple Meaning → Real Example → Common Confusion → Formal Engineering Definition** (progressive toggle, zero jargon wall on open).

====================================================================
WORKSTREAM 4: MOBILE RESPONSIVENESS & VERIFICATION GATE
====================================================================
Verify on both Desktop (`1440px`) and Mobile (`375×812`):
- Zero horizontal overflow (`scrollWidth <= clientWidth`) across Landing, Module 1 Studio (all 5 beats + KaTeX blocks), and Proving Ground (including the new Crash/Finish Debrief Overlay and Touch Pedals).
- Minimum `44px` tap targets on mobile controls.
- Update / add Vitest tests in `tests/core.test.ts` verifying:
  1. `SimulationEvent` triggers accurately on collision and off-road with real non-NaN telemetry fields.
  2. Dynamic traffic mode produces genuinely different actor layouts across different seeds while identical seeds remain bit-identical.
  3. Endless corridor mode recycles traffic cleanly past `durationMeters` without premature stop.
  4. Existing determinism, Quadtree parity, NEAT acyclicity, Kalman MSE, Backprop convergence, and CSV/URL tests all still pass.

Run and paste EXACT terminal outputs of:
1. `npm run typecheck`
2. `npm test`
3. `npm run build`
4. `git status --short`

**STOP HERE after Sprint 1.** Summarize what changed and wait for my visual review of `localhost` (Landing, Unit 1.1, Unit 1.2, and Proving Ground Crash Debrief + Dynamic Traffic) before we proceed to Sprint 2 (Clone Lab, Evolution Lab, and honest PPO/Bench upgrades).
```
