# DriverNotFound Architecture & Engineering Decisions

## Key Architectural Decisions

1. **100% Browser-Native, Zero-Backend Execution**
   - Every simulation step, Kalman filter, Quadtree query, `Float32Array` MLP training epoch, NEAT evolution rollout, and 100-seed zero-shot benchmark runs client-side with zero database, zero login wall, and zero paid APIs.
   - Progress across all 35 Academy units, mission stars, AI Twins, and NEAT Champions persists locally in **IndexedDB** (`src/storage/localVault.ts`) with a copyable `DNF1:` **Progress Passport** string.

2. **Removed `pixi.js` in Favour of High-DPI 2D Canvas**
   - `pixi.js` had zero active runtime imports in `src/`. Uninstalling it eliminated dead dependency bloat while high-DPI 2D `<canvas>` handles all 60 FPS curved-corridor visuals, sensor rays, occlusion shadows, and interactive benches cleanly on desktop and mobile.

3. **Chose KaTeX Over MathJax for Publication-Grade Math**
   - `katex` renders crisp stacked fractions, upright subscripts, Greek letters, and piecewise systems synchronously at ~0 layout shift with full offline bundled fonts and a safe plain fallback (`src/components/MathTex.tsx`).

4. **Modularized `BenchCanvas.tsx` Into Per-Module Benches**
   - Split the original 1,660-line monolith into `src/academy/benches/drawHelpers.ts`, `module1Bench.ts` … `module5Bench.ts`, and pure algorithm helpers in `realLabEngines.ts`. Every unit declares an explicit `benchFidelity` (`real-algorithm` | `simplified-model` | `illustration`) so learners always know whether a visual executes real math or a simplified teaching model.

5. **Dynamic Traffic vs. Fixed Challenge Seeds (`Mulberry32`)**
   - `Math.random()` stays strictly banned across `src/core/`, `src/ai/`, and `src/workers/`.
   - Dynamic Traffic uses deterministic `nextDynamicSeed()` so every new run generates genuinely different traffic while remaining 100% replayable and shareable via `?seed=`. Endless Corridor mode continuously recycles traffic ahead and recenters the `Quadtree`.

6. **Honest AI Paradigm Labelling**
   - The built-in 4th driver slot (`src/ai/ppoPolicy.ts`) is honestly labelled **`Risk Heuristic`** / **`PPO-Style Heuristic (No ONNX Loaded)`** rather than claiming it was trained with PPO. It upgrades to an ONNX PPO Neural Policy when a trained model is placed at `public/models/ppo_policy.onnx`.

7. **Strict Two-Channel Colour Grammar & Warm Charcoal Workshop**
   - **Channel 1 — Policy Identity:** Math Rules (`#38bdf8`), NEAT Brain (`#a78bfa`), AI Twin / Manual (`#f4f7fb`), Risk Heuristic (`#2dd4bf`).
   - **Channel 2 — Threat Severity:** Safe > 2.4 s (`#34d399`), Caution 1.0–2.4 s (`#f59e0b`), Critical < 1.0 s (`#f43f5e`).
   - Workshop editorial accents use Warm Charcoal (`#07090d` / `#121822`) and restrained Machined Copper (`#d98a4a`).

8. **Real Sprint 4 Upgrades Inside Modules 4 & 5**
   - Replaced simplified/hardcoded visuals in Units `4.2` (true bias-corrected Adam vs. Plain GD), `4.3` (live `Float32Mlp` 80/20 Train/Val overfitting), `4.7` (live 4-policy `HighwaySimulation` rollout & EMA inference profiler), and `5.1` (live perturbation saliency exposing a real curvature-only shortcut bot).

9. **0 KB Procedural Web Audio DSP**
   - `src/audio/audioEngine.ts` synthesizes EV hum, tyre roll, wet splash, friction-circle scrub, stereo-panned TTC sonar, relay clicks, and chimes via Web Audio API.
