# DriverNotFound (`Driver Not Found`)

> **Can you teach a car to understand the road?** A 100% browser-native, zero-backend **Interactive Self-Driving Academy, Multi-Paradigm Proving Ground & Safety Engineering Studio** guided by **Professor Easimov** and test vehicle **Unit 404**.

Built in React, TypeScript, Vite, Tailwind CSS, Zustand, KaTeX, and Vitest — zero login wall, zero paid APIs, zero fabricated metrics.

## Architecture

```mermaid
flowchart LR
  UI["React + Vite + Tailwind\n(Landing / M1–M5 / Play / Labs / Exam)"] --> Store["Zustand + IndexedDB Vault\n+ Copyable DNF1 Passport"]
  UI --> Math["KaTeX Typesetting\n(MathTex + FormulaBreakdown)"]
  UI --> Audio["0 KB Web Audio DSP Engine\n(EV Hum / Scrub / Stereo Sonar)"]
  UI --> Benches["Modular Benches (src/academy/benches/)\nmodule1..5Bench + realLabEngines"]
  UI --> Core["Pure-TS Core (src/core/)\nMulberry32 · Quadtree · Events · Sim"]
  Core --> AI["Pure-TS AI (src/ai/)\nClassical · NEAT DAG · Float32 MLP · Saliency"]
  AI --> W1["training.worker.ts\n(80/20 Split + Adam + DAgger)"]
  AI --> W2["evolution.worker.ts\n(Speciated DAG NEAT + Gen-0)"]
  AI --> W3["benchmark.worker.ts\n(100 Unseen Seeds + Min TTC CDF)"]
```

## Inside DriverNotFound

- **Architectural Landing Page (`/`):** Interactive **Hyderabad ORR** 60 Hz strip with `Drop Cone`, `Monsoon`, and `X-Ray` toggles + live KaTeX $\text{TTC} = \frac{d}{\Delta v}$, interactive **Anatomy of Unit 404** 5-layer chassis schematic, **From Static Equation to Living Physics** interactive stopping-distance explorer, and returning-learner continuity bar.
- **5-Module Interactive Academy (`/academy/module-1` … `module-5`):** **All 35 units** feature progressive 5-step deep lessons (Story & Intuition → Worked Examples → Live Lab Bench → Publication-Grade KaTeX Formula & Symbol Legend → Multi-Check with Feedback & Hints), animated SVG concept diagrams, honest `benchFidelity` badges, **Module Mastery** transition cards, searchable **Glossary & Progress Passport Drawer**, and downloadable **PNG Licence Certificate** (Unit 5.7).
- **Proving Ground (`/play`):** 10-Mission Campaign (varied `550–1,100 m` Indian corridors), **Dynamic Traffic** vs. **Fixed Seed** toggle, **Endless Corridor** mode, guided first-time welcome card, causal **Crash / Off-Road / Mission Complete Debrief Overlay**, `0.25×` 5-second Ring-Buffer slow-motion rewind, positive Co-Pilot decision callouts, XAI inspector with live perturbation saliency, mobile touch driving pedals, shareable replay URLs, and CSV export.
- **Clone Lab (`/clone`):** Collapsible 7-step guided workflow with **real deterministic 80/20 Train/Validation split** (mirroring strictly on training split), interactive flashcard radar viewer, `9 → N → 2` brain diagram, live embedded test track, and DAgger recovery loop.
- **Evolution Lab (`/evolve`):** Guided plain-English walkthrough, live corridor/weather/seed controls, species count & fitness chart, annotated interactive DAG genome SVG with signal pulses, and live **Gen-0 vs. Evolved Champion** test track.
- **100-Road Exam (`/exam`):** Zero fabricated scores — runs all four policies live across unseen deterministic seeds inside `benchmark.worker.ts` with labelled **Minimum TTC CDF**, failure breakdown chips, and dynamic winner takeaway.

## Honest AI Paradigm Table

| Driver Cast | Colour | What Actually Runs |
| --- | --- | --- |
| **Math Rules** | `#38bdf8` | Pure-TS multi-lane scorer + IDM car-following + Pure Pursuit + TTC shield (`src/ai/classicalController.ts`) |
| **NEAT Brain** | `#a78bfa` | Acyclic neural DAG evolved via crossover, wire-splitting & DFS cycle guard (`src/ai/neatEngine.ts`) |
| **AI Twin** | `#f4f7fb` | From-scratch `Float32Array` 2-layer MLP trained via exact Backprop + Adam + L2 + DAgger (`src/ai/behavioralCloning.ts`) |
| **Risk Heuristic** | `#2dd4bf` | Hand-written risk-aware baseline (**no ONNX model loaded**). Drop a trained model at `public/models/ppo_policy.onnx` to upgrade (`src/ai/ppoPolicy.ts`) |

## Keyboard Shortcuts

- `Space` — Pause / resume live simulation
- `WASD` / `Arrow Keys` — Manual steering & throttle/brake
- `R` — Rewind 5 seconds in `0.25×` slow motion
- `X` — Toggle XAI Inspector drawer
- `E` — Switch Plain English / Engineer lens
- `?` — Open Shortcuts & Controls Cheat Sheet
- `Esc` — Close any open modal or drawer

## Local Development & Verification

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## Deployment

Configured for Vercel via [vercel.json](vercel.json) with clean SPA rewrites and immutable cache headers for `/scenarios/` and `/models/`.
