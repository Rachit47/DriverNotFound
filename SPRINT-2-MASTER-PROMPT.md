# DriverNotFound — Sprint 2 Upgrade Prompt (Antigravity)
**Scope:** Guided Clone Lab (Real Train/Val Split + Live Test Track + DAgger) · Guided Evolution Lab (Live Gen-0 vs. Champion Track + Labeled Interactive Genome Graph) · Honest AI Labelling (`ppoPolicy.ts`) · Proving Ground Positive-Decision Callouts & Inspector Clarity · 100-Road Exam Visual Upgrade

> **Important Operating Rule:** This is **Sprint 2 of 4** (building directly on your Sprint 1 Dark Workshop design system, KaTeX renderer, `SimulationEvent` engine, and Dynamic Traffic upgrades). Preserve every existing route, module, saved IndexedDB model/progress, passport, and Vitest test. **STOP at the end of Sprint 2** after pasting exact `typecheck`, `test`, and `build` verification outputs so the founder can inspect `localhost` on desktop and mobile (`375px`) before Sprint 3 (modularizing `BenchCanvas.tsx` + deepening Units 1.3–3.7) begins.

---

```markdown
You are a Principal Product Designer, Autonomous Simulation Engineer, and Interactive ML Educator continuing the upgrade of `rachit47/drivernotfound` (Sprint 2 of 4).

Sprint 1 upgraded the dark workshop visual system, KaTeX math, Landing Page, causal `SimulationEvent` debriefs, Dynamic Traffic / Endless mode, and pilot Units 1.1 & 1.2.
In **Sprint 2**, upgrade **Clone Lab**, **Evolution Lab**, **Proving Ground Inspector & Positive Event Callouts**, **Honest AI Labelling (`ppoPolicy.ts`)**, and the **100-Road Exam Page** so an absolute beginner can genuinely understand, train, evolve, test, and trust every AI driver—with zero misleading labels and zero fake metrics.

Before editing code, inspect:
- `src/pages/CloneLabPage.tsx`, `src/ai/behavioralCloning.ts`, `src/workers/training.worker.ts`
- `src/pages/EvolveLabPage.tsx`, `src/ai/neatEngine.ts`, `src/ai/starterChampion.ts`, `src/workers/evolution.worker.ts`
- `src/ai/ppoPolicy.ts`, `src/core/types.ts`, `src/core/events.ts`, `src/core/simulation.ts`
- `src/pages/ProvingGroundPage.tsx`, `src/pages/ExamPage.tsx`, `src/workers/benchmark.worker.ts`

Keep `src/core/` and `src/ai/` 100% pure TypeScript (zero React/DOM imports) and deterministic via `Mulberry32`.

====================================================================
WORKSTREAM 1: GUIDED CLONE LAB OVERHAUL (`CloneLabPage.tsx` + `training.worker.ts`)
====================================================================
Preserve 100% of the real `Float32Mlp` 2-layer neural network, exact Backpropagation, Adam optimizer, L2 weight decay, Left↔Right mirroring, Web Worker execution, and IndexedDB saving. Do NOT replace real training with any fake animation.

1. **Real 80/20 Train vs. Validation Split (`src/workers/training.worker.ts`):**
   - Split the dataset deterministically (via `Mulberry32`) into **80% Training** and **20% Locked Validation** samples before applying mirroring strictly to the training split (never leak mirrored copies of validation samples into training!).
   - Compute and stream **both** real `trainLoss` (MSE on training split) and real `valLoss` (MSE on unseen validation split) back to the UI on every progress tick and final summary.
   - Add graceful `worker.onerror` handling so unexpected worker faults display a clear recovery banner instead of hanging.

2. **7-Step Guided First-Time Experiment (`src/pages/CloneLabPage.tsx`):**
   - Never drop a beginner straight into raw controls (`Hidden Size`, `Epochs`, `Learning Rate`). Wrap the workshop in a clean, collapsible **Guided Mode** (with a `Skip Guide / Expert Controls` toggle persisted locally) flowing visually across 7 clear steps with smooth CSS transitions:
     * **Step 1 — The Goal:** Plain-English explanation of teaching a small neural network from driving flashcards (`What sensors see → How to steer & brake`).
     * **Step 2 — Inspect One Flashcard (Interactive Sample Explorer):**
       - Clearly label the 64 starter records with an honest badge: **`Synthetic Teaching Examples (Not Real Human Driving Yet)`**.
       - Let the learner cycle through individual samples (`Sample #1 .. #N`), rendering a crisp **mini visual car-radar diagram** showing the 5 laser rays, speed, lane offset, heading, grip $\mu$, and the exact target steering wheel angle + gas/brake bar so the 9 numbers immediately make visual sense!
     * **Step 3 — See Inside the Brain:** Animated SVG neural diagram showing `9 Sensor Inputs → Hidden Layer (N) → 2 Outputs (Steer, Pedal)` with plain-English tooltips for *weights*, *biases*, and *activation (`tanh`)*—updating live when the user adjusts `Hidden Neurons`.
     * **Step 4 — Train With Plain-English Controls:** Every control (`Hidden Neurons`, `Training Rounds / Epochs`, `Step Size / Learning Rate`, `Left↔Right Mirroring`) includes a 1-line beginner explanation of *what turning it up or down does*.
     * **Step 5 — Read the Real Train vs. Validation Curve:**
       - Plot **both** real Training Loss and real Unseen Validation Loss with labelled axes (`Training Rounds` vs. `Prediction Error MSE`), legend, and a dynamic plain-English diagnosis (*e.g., "Error dropped 84% cleanly"* or *"Validation error is flattening—more diverse rescue data beats more epochs!"*) explicitly reminding learners that low training loss alone never guarantees safe road driving.
     * **Step 6 — Live In-Page Test Track:**
       - Embed a compact, live 60 FPS test corridor right inside Clone Lab using the real `HighwaySimulation` + `makeClonePolicy(trainedMlp)` so learners immediately watch their freshly trained AI Twin drive—with a fresh dynamic seed button (`New Traffic`) and Sprint 1's causal `SimulationEvent` debrief if it crashes!
     * **Step 7 — Interactive DAgger Rescue Loop:**
       - Explain **Compounding Drift (Covariate Shift)** in simple English first.
       - Allow learners to either **(a)** click **`+ Add Targeted Rescue Examples`** (generating/recording recovery flashcards specifically at high-offset / tight-TTC edge states, honestly labelled) OR **(b)** jump directly to Proving Ground Manual mode to record real human driving flashcards into the Clone dataset, then retrain and compare `Before vs. After` validation loss and test-track survival!

====================================================================
WORKSTREAM 2: GUIDED EVOLUTION LAB OVERHAUL (`EvolveLabPage.tsx` + `evolution.worker.ts`)
====================================================================
Preserve 100% of the real `neatEngine.ts` DAG NEAT engine, global innovation counter, crossover, structural mutations (add node / add connection with DFS acyclicity guard), and champion saving.

1. **Rich Generation Telemetry From `evolution.worker.ts`:**
   - Stream per-generation real metrics back to the UI:
     * `generation`, `bestFitness`, `meanFitness`, `speciesCount` (computed honestly by topological/weight compatibility grouping or explicit structural groups), `championHiddenNodes`, `championEnabledConns`, and `gen0SampleGenome` (saved from Generation 0 so the user can compare Gen 0 vs. Final Champion directly!).
   - Allow choosing **Training Corridor & Weather** + a **Dynamic Seed vs. Fixed Seed** toggle so evolution isn't locked to one static layout.

2. **Beginner-Friendly Evolution Studio (`src/pages/EvolveLabPage.tsx`):**
   - Add a collapsible **Guided Walkthrough** explaining *Population*, *Generation*, *Genome*, *Mutation*, *Species*, and *Fitness* in plain English before equations or raw settings appear, with animated step transitions matching Sprint 1's Dark Workshop aesthetic.
   - **Real Fitness & Complexity Chart:** Plot `Generation` (x-axis) vs. `Best Fitness & Average Fitness` (y-axis, with clear units and a live plain-English explanation of what the fitness formula rewards: `Distance + Clean Driving − Crash Penalty`).
   - **Interactive, Annotated `GenomeSvg`:**
     * Label every input node cleanly (`Far L`, `Near L`, `Centre`, `Near R`, `Far R`, `Speed`, `Offset`, `Yaw`, `Grip`) and both outputs (`Steer`, `Pedal`).
     * Colour-code connections clearly (`Emerald = Positive Push`, `Crimson = Negative Pull`, thickness = weight strength) with hover/tap inspection showing the exact connection weight, innovation ID, and plain-English meaning, plus subtle animated signal pulses flowing left-to-right.
   - **Live Gen-0 vs. Evolved Champion Mini-Track:**
     * Right inside Evolution Lab, let learners switch between **`Watch Gen 0 (Untrained)`** and **`Watch Evolved Champion`** running live on real `HighwaySimulation` traffic (with `New Traffic` seed roll + `SimulationEvent` crash explanation!).
     * Include an explicit honesty callout: *"Surviving one corridor shows progress, not full mastery—test your Champion on 100 unseen roads in the Exam!"* with a 1-click **`Test Champion in 100-Road Exam →`** button.

====================================================================
WORKSTREAM 3: HONEST AI LABELLING (`ppoPolicy.ts`) & PROVING GROUND INSPECTOR POLISH
====================================================================
1. **Fix Misleading `ppoPolicy.ts` Labelling Honestly:**
   - Audit `src/ai/ppoPolicy.ts`: it is currently a 59-line hand-written risk-aware steering/speed controller, NOT a trained PPO neural network.
   - **Do NOT delete this useful controller**, and do NOT fake PPO training. Instead:
     * Update `POLICY_META.rl` in `src/core/types.ts` and all UI labels/tooltips across Proving Ground, Exam, and Academy to state honestly:
       - Plain English label: **`Risk-Aware Heuristic`** (or **`Smart Risk Driver`**)
       - Engineer label: **`PPO-Style Heuristic (No ONNX Loaded)`** — with a clean badge noting that if an actual `.onnx` PPO model is placed in `public/models/ppo_policy.onnx`, it upgrades to **`ONNX PPO Neural Policy`**.
     * Update any code comments and Inspector descriptions so the product NEVER claims the built-in 59-line heuristic was trained via PPO!

2. **Upgrade Proving Ground Inspector & Positive Decision Feedback (`src/pages/ProvingGroundPage.tsx`):**
   - **Explain Good Decisions Too (Not Just Crashes):**
     * Hook Sprint 1's `SimulationEvent` engine so notable **Safe Avoidance**, **Early Braking**, and **Wet-Curve Grip Recovery** events appear as a calm, non-blocking inline Co-Pilot toast/card (throttled cleanly so it never spams or interrupts driving), explaining *what the AI noticed, what action it took, and why it kept Unit 404 safe*.
   - **Make Every Inspector Gauge & Saliency Bar Beginner-Proof:**
     * Above the Saliency bars, add a 1-line plain-English subtitle (*"Shows which sensor mattered most for the car's current turn or brake"*).
     * Verify that saliency values for `math`, `neat`, and `clone` come from real input perturbation (`|policy(x) - policy(x_perturbed)|`) rather than static placeholder constants; clearly show units and "higher/lower is better" cues on every telemetry readout.
     * Add a compact **"Compare Brains Honestly"** info popover explaining how each of the 4 active drivers actually works (`Rules + Math` vs. `Evolved DAG` vs. `Trained MLP Twin` vs. `Risk Heuristic`).

====================================================================
WORKSTREAM 4: 100-ROAD EXAM CLARITY (`ExamPage.tsx`) & VERIFICATION GATE
====================================================================
1. **Upgrade `ExamPage.tsx` Into a True Engineering Performance Review:**
   - Preserve the real `benchmark.worker.ts` 100-seed headless sweep and real CSV/summary data (zero hardcoded scores!).
   - Make every chart and metric self-explanatory:
     * **Each Metric Column** (`Survival %`, `Completion %`, `Avg Speed`, `Ride Comfort / RMS Jerk`, `Median Min TTC`) includes a plain-English hover/tap subtitle + "Higher is better" / "Lower is better" cue.
     * **Minimum TTC CDF Curve:** Render crisp labelled X-axis (`Closest Margin Before Collision, seconds`) and Y-axis (`% of Unseen Roads`), a clear vertical crimson **`1.0s Danger Line`**, consistent 4-policy colours, and a **dynamically computed plain-English takeaway** summarizing the actual winning policy and failure breakdown from that live run!
     * Keep all 4 policy labels 100% consistent with Workstream 3's honest naming.

2. **Mobile Responsiveness (`375×812`) & Automated Tests (`tests/core.test.ts`):**
   - Verify zero horizontal overflow (`scrollWidth <= clientWidth`) and `>= 44px` mobile touch targets across `/clone`, `/evolve`, `/exam`, and `/play`.
   - Add / update Vitest tests in `tests/core.test.ts` confirming:
     1. Clone Lab's 80/20 Train/Validation split produces disjoint splits with finite `trainLoss` and `valLoss`, and training strictly lowers loss on the deterministic starter dataset.
     2. NEAT evolution runs multiple generations cleanly, produces valid acyclic DAG genomes (DFS cycle check), and returns finite fitness values.
     3. Honest policy metadata & live perturbation saliency return normalized finite arrays (`sum > 0`, no `NaN`).
     4. All Sprint 1 and core invariants still pass.

Run and paste EXACT terminal outputs of:
1. `npm run typecheck`
2. `npm test`
3. `npm run build`
4. `git status --short`

**STOP HERE after Sprint 2.** Summarize every change concisely and wait for my visual review of `localhost` (`/clone`, `/evolve`, `/exam`, and `/play`) before we move to Sprint 3 (refactoring `BenchCanvas.tsx` + deepening Modules 1–3).
```
