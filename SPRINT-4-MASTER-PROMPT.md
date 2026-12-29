# DriverNotFound — Sprint 4 Final Release Prompt (Antigravity)
**Scope:** Replace All 4 Remaining Simplified/Hardcoded Benches (`4.2`, `4.3`, `4.7`, `5.1`) + Capstone (`5.7`) With Real Live Algorithms · Deepen All 14 Units of Modules 4 & 5 (`4.1`–`5.7`) to Gold-Standard Mastery · Unified Glossary & Progress Passport Drawer · Bundle/Performance/Mobile `360px` Release Audit · Updated `README.md` & `DECISIONS.md`

> **Important Operating Rule:** This is **Sprint 4 of 4 (Final Production Release Sprint)** building directly on Sprints 1, 2, and 3. Preserve every route, module, lab, worker, saved IndexedDB model/progress, passport compatibility, and Vitest test. Zero fabricated metrics, zero fake "live" animations, zero computer-syntax formulas, and zero regressions.

---

```markdown
You are a Principal Frontend Architect, Machine Learning Systems Engineer, and Interactive Robotics Educator executing **Sprint 4 of 4 (Final Release)** on `rachit47/drivernotfound`.

Sprints 1–3 established the Warm Charcoal & Copper Dark Workshop design system, editorial non-vibe-coded Landing Page, KaTeX math across all 35 units, causal `SimulationEvent` crash/finish debriefs, Dynamic Traffic & Endless mode, guided Clone/Evolution/Exam labs, honest `ppoPolicy.ts` labelling, modular `src/academy/benches/`, and deep beginner-to-advanced lessons across Modules 1–3 (`1.1`–`3.7`).

In **Sprint 4**, close every remaining accuracy, teaching, and production-readiness gap so **100% of DriverNotFound (all 35 units, all 4 labs, all benchmarks, and mobile/desktop UX)** is genuinely launch-ready and portfolio-grade.

Before editing code, inspect:
- `src/academy/module345.ts`, `src/academy/ConceptDiagrams.tsx`, `src/academy/BenchCanvas.tsx`
- `src/academy/benches/module4Bench.ts`, `src/academy/benches/module5Bench.ts`
- `src/ai/behavioralCloning.ts`, `src/ai/classicalController.ts`, `src/ai/neatEngine.ts`, `src/ai/ppoPolicy.ts`
- `src/core/simulation.ts`, `src/ui/termRegistry.ts`, `src/components/TopBar.tsx`
- `vite.config.ts`, `README.md`, `DECISIONS.md`, `tests/core.test.ts`

Keep `src/core/` and `src/ai/` 100% pure TypeScript (zero React/DOM imports) and deterministic via `Mulberry32`.

====================================================================
WORKSTREAM 1: REPLACE ALL 4 SIMPLIFIED/HARDCODED BENCHES WITH REAL ALGORITHMS
====================================================================
Eliminate every remaining fake/hardcoded visual inside Modules 4 & 5 so every bench is 100% truthful to its `benchFidelity` badge:

1. **Unit `4.2` (`module4Bench.ts`) — Real Bias-Corrected Adam vs. Plain Gradient Descent:**
   - Replace the old simplified momentum update with **true Adam** ($\beta_1 = 0.9$, $\beta_2 = 0.999$, $\epsilon = 10^{-8}$, bias corrections $\hat{m}_t = m_t / (1 - \beta_1^t)$ and $\hat{v}_t = v_t / (1 - \beta_2^t)$) racing side-by-side against **Plain Gradient Descent** on a real asymmetric/ravine loss surface $L(\theta)$ (where Adam's adaptive scaling visibly shines over plain GD!).
   - Display real live telemetry: `Step t`, `Adam Loss`, `Plain GD Loss`, `Corrected Momentum m̂`, and `Adaptive Scale √v̂`.
   - Classify honestly as **`benchFidelity: 'real-algorithm'`**.

2. **Unit `4.3` (`module4Bench.ts`) — Real Live Mini-MLP Training & Overfitting Curves:**
   - Replace the hardcoded `Math.exp` curves with an actual live **`Float32Mlp`** (imported directly from `src/ai/behavioralCloning.ts`) trained step-by-step across real epochs on a deterministic, slightly noisy 80/20 Train vs. Validation driving dataset (`Mulberry32` seeded).
   - Adjusting **Model Size (Hidden Neurons)**, **L2 Weight Decay ($\lambda$)**, and **Left↔Right Mirroring** re-runs the real MLP training and plots genuine `trainLoss` vs. `valLoss` curves—so learners physically watch overfitting happen when a wide unregularised network memorises noise, and watch L2 + Mirroring genuinely lower validation error!
   - Classify honestly as **`benchFidelity: 'real-algorithm'`**.

3. **Unit `4.7` (`module4Bench.ts`) — Real 4-Policy Synchronized Rollout & Inference Profiler:**
   - Replace the hardcoded looping speeds (`0.24, 0.22, 0.20, 0.23`) with a real compact **`HighwaySimulation`** instance running all 4 actual policies (`classicalMathPolicy`, `makeNeatPolicy`, `makeClonePolicy`, and `ppoActorPolicy` honestly labelled as *Risk-Aware Heuristic*) on the exact same seeded Indian corridor.
   - Measure real average per-tick policy inference time (`performance.now()`, smoothed via EMA in microseconds/ms) and let the learner toggle **Hybrid TTC Safety Shield** ON/OFF + **Drop Hazard** to see genuine policy differences in speed, lateral jerk, and survival!
   - Classify honestly as **`benchFidelity: 'real-algorithm'`**.

4. **Unit `5.1` (`module5Bench.ts`) — Real Live Input Perturbation Saliency & Counterfactuals:**
   - Replace the hardcoded saliency bar arrays with **true perturbation attribution**: run the real policy (`classicalMathPolicy` or `makeClonePolicy`) on the live sensor vector $x$ from the frozen road scene, then perturb each input feature $x_i$ toward neutral one by one and compute normalized $S_i = \frac{|\pi(x) - \pi(x^{(i)})|}{\sum_j |\pi(x) - \pi(x^{(j)})|}$ live!
   - Dragging the **Counterfactual Hazard Distance** slider re-evaluates the real policy at 60 FPS so the steering angle and saliency bars genuinely update.
   - Keep the `"Flawed Shortcut Bot"` toggle as a real deterministic test policy whose steering depends only on road curvature—so perturbation saliency genuinely reveals `~75%+` attribution on *Road Bend* instead of *Front Danger*, proving how XAI catches shortcut bugs!
   - Classify honestly as **`benchFidelity: 'real-algorithm'`**.

5. **Unit `5.7` (`module5Bench.ts` + `AcademyStudioPage.tsx`) — Live Chief Autonomy Capstone:**
   - Ensure Unit `5.7` renders its dedicated **Live 4-Subsystem Certification Stage** reading real progress directly from `useAppStore()` (Modules 1–5 mastery counts, Proving Ground mission stars, saved Clone Twin, saved NEAT Champion) with interactive subsystem checks, editable Pilot Name, 1-click **Copy Progress Passport**, and **Download Chief Autonomy Licence PNG** (using Sprint 3's updated Warm Charcoal & Copper workshop palette).

====================================================================
WORKSTREAM 2: DEEPEN ALL 14 UNITS OF MODULES 4 & 5 (`4.1`–`5.7`) TO GOLD STANDARD
====================================================================
Bring EVERY unit in **Module 4 (`4.1`–`4.7`)** and **Module 5 (`5.1`–`5.7`)** up to the exact beginner-to-advanced `DeepLessonContent` depth completed for Modules 1–3 in Sprints 1 & 3 (zero copy-pasted boilerplate, zero unexplained jargon, zero computer-format formulas):

1. **Module 4 — Teaching & Evolving Digital Minds (`4.1`–`4.7`):**
   - `4.1` **Artificial Neurons & Hidden Layers:** Plain-English "weighted vote + dimmer switch" from Class 10 linear equations, why one straight line fails on a double-lane squeeze, 2 worked arithmetic examples (single neuron vs. 2-neuron hidden fold), KaTeX $\mathbf{h} = \tanh(W_1 \mathbf{x} + \mathbf{b}_1)$.
   - `4.2` **Backpropagation, Loss Valleys & Adam:** Visual hill-slope intuition from Module 1.2 → Chain Rule "passing blame backward" → 2 worked numerical gradient/Adam updates showing why oversized learning rate explodes.
   - `4.3` **Generalisation, Splits & Regularisation:** Practice sheet vs. unseen exam analogy, why 80/20 splits must never leak mirrored samples, worked L2 penalty calculation showing large noisy weights getting shrunk.
   - `4.4` **Behavioral Cloning & DAgger:** Worked numerical illustration of compounding drift ($O(T^2 \epsilon)$ vs. $O(T\epsilon)$), why 100% perfect centre-lane demos fail on the shoulder, and how targeted DAgger rescues cure Covariate Shift.
   - `4.5` **Speciated DAG NEAT:** Plain-English evolution (Population, Fitness, Crossover, Mutation), worked proof of why splitting a wire into weights $1.0$ and $w$ prevents instant amnesia, Global Innovation IDs, Speciation niches, and DFS cycle prevention.
   - `4.6` **Reinforcement Learning, Reward Hacking & PPO:** Agent–Environment loop, Discount Factor $\gamma$, concrete Reward Hacking worked examples ("Timid Parker" at 0 km/h vs. reckless speeder), Actor–Critic Advantage, and why PPO clipping $[1-\epsilon, 1+\epsilon]$ stabilizes updates.
   - `4.7` **Edge AI, ONNX WebGPU & Hybrid Autonomy Stacks:** Training vs. Inference cost/memory gap, `< 300 KB` edge deployment pipeline, honest comparison of all 4 policies (noting the built-in heuristic vs. optional `.onnx` model honestly), and why production AVs pair neural planners with deterministic TTC Safety Shields.

2. **Module 5 — Trust, Forensics, Safety Engineering & Indian Road Frontier (`5.1`–`5.7`):**
   - `5.1` **Explainable AI (Saliency & Counterfactuals):** Step-by-step worked perturbation attribution arithmetic (showing exact normalization to 100%), counterfactual reasoning, and catching spurious shortcuts.
   - `5.2` **Crash Forensics, Ring Buffers & Latency Budgets:** O(1) circular ring-buffer modulo indexing (`tick mod 1800`), worked latency-budget arithmetic at 80 vs. 108 km/h (proving how 200 ms = 6.0 m of blind travel), and average vs. p99 tail latency.
   - `5.3` **Functional Safety (ISO 26262) vs. SOTIF (ISO 21448):** Concrete Indian road scenarios classifying hardware/code faults vs. healthy-system environmental triggering conditions across the 4-Quadrant SOTIF board.
   - `5.4` **SAE J3016 Autonomy Levels & ODD Envelopes:** Clear myth-busting of Level 2 vs. Level 3 vs. Level 4 vs. Level 5, formal ODD conjunction, and graceful shoulder Minimum Risk Manoeuvres when fog breaches visibility bounds.
   - `5.5` **100-Road Zero-Shot Benchmarks & Statistical Proof:** Why RAND's 11-billion-mile insight makes deterministic seeded simulation essential, worked Overfitting Drop & Minimum TTC CDF reading examples.
   - `5.6` **The Unstructured Indian Road Frontier:** The 5 structural traits of Indian mixed traffic, the **Freezing Robot Problem** on Bengaluru ORR, and how continuous lateral free-space corridors + class-specific buffers solve it across all 5 cities.
   - `5.7` **Chief Autonomy Capstone & System Synthesis:** Connects all 5 layers (`Physics → Perception → Planning → AI → Safety`) into one cohesive mental model with final practical review checks.

3. **Animated SVG Concept Diagrams for Modules 4 & 5 (`src/academy/ConceptDiagrams.tsx`):**
   - Add crisp, restrained, animated dark-workshop SVG diagrams for Modules 4 & 5 (Weighted Neuron & Decision Boundary Fold, Forward/Backward Blame Flow, U-Shaped Overfitting Split, DAgger Rescue Loop, NEAT Wire Split $1.0 \cdot w$, PPO Clipped Trust Band, 4-Quadrant SOTIF Migration, ODD Visibility Envelope) respecting `prefers-reduced-motion`.

====================================================================
WORKSTREAM 3: RETENTION POLISH, GLOSSARY DRAWER, PERFORMANCE & DOCS
====================================================================
1. **Searchable "Zero-Google Glossary & Progress Drawer":**
   - Add a sleek, lightweight **Glossary & Mastery** trigger in `TopBar.tsx` (or inside the `Academy ▾` menu) where learners can:
     * Search/filter every concept in `termRegistry.ts` by keyword or module, read its plain-English + KaTeX breakdown, and jump straight to its teaching unit.
     * View their unified **DriverNotFound Progress Overview** (`X/35 Units` · `Y/30 Mission Stars` · `Saved AI Twin` · `Saved NEAT Champion` · `Daily Best`), copy/import their **Progress Passport**, or download their **Licence PNG** from one central place.

2. **Production Bundle & Mobile `360px` Release Audit:**
   - Optimize `vite.config.ts` with clean `manualChunks` (separating `react`/`react-router`, `katex`, and `lucide-react`) so Landing Page initial load is crisp and fast with zero giant monolithic chunk warnings.
   - Audit every route (`/`, `/academy/module-1`..`5`, `/play`, `/clone`, `/evolve`, `/exam`) at `360px`, `375×812`, `768px`, and `1440px`:
     * Zero horizontal page overflow (`scrollWidth <= clientWidth`).
     * `>= 44px` touch targets on mobile controls.
     * Every interactive canvas pauses cleanly when `document.hidden === true`.
     * Zero console errors, zero React key/hydration warnings, zero dead buttons.

3. **Update `README.md` & `DECISIONS.md` Truthfully:**
   - Update `README.md` with:
     * Clear human overview of **DriverNotFound** (5-Module 35-Unit Academy + Proving Ground + Clone Lab + Evolution Lab + 100-Road Exam).
     * Clean Mermaid system architecture diagram showing `src/core/`, `src/ai/`, `src/academy/benches/`, `src/workers/`, `IndexedDB`, and `KaTeX`.
     * Honest AI Paradigm table (clearly distinguishing Classical Math A*, From-Scratch Backprop/Adam MLP, Speciated DAG NEAT, and Risk-Aware Heuristic / optional ONNX PPO drop-in).
     * Measured build/test stats from your actual Sprint 4 run (never invented numbers!).
   - Update `DECISIONS.md` documenting why `pixi.js` was removed in favour of high-DPI 2D Canvas, why `katex` was chosen over MathJax, why `BenchCanvas.tsx` was modularized, how Dynamic Traffic vs. Fixed Seeds coexist with deterministic `Mulberry32`, and how `BenchFidelity` enforces teaching honesty.

====================================================================
WORKSTREAM 4: FINAL COMPLETE TEST SUITE & RELEASE GATE
====================================================================
Expand `tests/core.test.ts` to lock **100% release invariants**:
1. **Complete 35/35 Curriculum Integrity Gate:** Every single unit from `1.1` through `5.7` has:
   - Non-empty valid LaTeX `mathFormula` containing ZERO raw computer/JS operators (`&&`, `? :`, `!=`, `<=`, `>=`).
   - Complete `deepLesson` content (`workedExamples.length >= 1`, `formula.symbols.length >= 2`, `checks.length >= 1`, and non-empty feedback on every right and wrong answer option).
   - Valid `benchFidelity` classification.
2. **Real Sprint 4 Algorithm Invariants:**
   - Unit `4.2` bias-corrected Adam optimizer strictly reduces loss on a non-trivial test objective with zero `NaN`.
   - Unit `4.3` real mini-MLP training runs cleanly with disjoint 80/20 Train/Val split and produces finite curves.
   - Unit `5.1` live perturbation saliency produces normalized finite weights summing to ~1.0 and catches the shortcut policy's curvature dependency.
   - Progress Passport encode/decode round-trips all 35 units and mission stars without data loss.
3. All Sprint 1, 2, and 3 invariants continue to pass 100%.

Run and paste EXACT terminal outputs of:
1. `npm run typecheck`
2. `npm test`
3. `npm run build` (including the Vite chunk size table!)
4. `git status --short`

Summarize every change cleanly and confirm **DriverNotFound v2.0** is ready to commit and deploy to `https://drivernotfound.vercel.app/`.
```
