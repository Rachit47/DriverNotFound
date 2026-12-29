# DriverNotFound Architecture & Engineering Decisions

## Key Architectural Decisions

1. **100% Browser-Native, Zero-Backend Execution**
   - Every simulation step, Kalman filter, Quadtree query, Float32Array MLP training epoch, NEAT evolution rollout, and 100-seed zero-shot benchmark runs client-side with zero database, zero login wall, and zero paid APIs.
   - Progress across all 35 Academy units, mission stars, AI Twins, and NEAT Champions persists locally in **IndexedDB** (`src/storage/localVault.ts`) with a copyable `DNF1:` **Progress Passport** string.

2. **Strict Pure-TypeScript Core Separation**
   - `src/core/` and `src/ai/` contain zero React, DOM, PixiJS, or Zustand imports.
   - The identical physics (`dt = 1/60` s Kinematic Bicycle Model + Friction Circle) and AI code executes on the main thread, inside ES-module Web Workers (`evolution.worker.ts`, `training.worker.ts`, `benchmark.worker.ts`), and inside Vitest.

3. **Deterministic Seeded PRNG (`Mulberry32`)**
   - `Math.random()` is banned across `src/core/`, `src/ai/`, and `src/workers/`.
   - Shareable replays encode `?seed=&mode=&preset=&weather=&focus=&lens=` deterministically in URL query parameters (`src/utils/urlCodec.ts`).

4. **Strict Two-Channel Colour Grammar**
   - **Channel 1 — Policy Identity:** Classical Math A* (`#38bdf8`), Evolved NEAT DAG (`#a78bfa`), AI Twin / Manual (`#f4f7fb`), PPO RL (`#2dd4bf`).
   - **Channel 2 — Threat Severity:** Safe TTC > 2.4 s (`#34d399`), Caution 1.0–2.4 s (`#f59e0b`), Critical < 1.0 s (`#f43f5e`).

5. **0 KB Procedural Web Audio DSP**
   - `src/audio/audioEngine.ts` synthesizes dual-harmonic EV hum, pink-noise tyre roll, wet splash, friction-circle scrub screech, stereo-panned TTC sonar, relay lock clicks, marimba chimes, and major-9th certification chords purely via Web Audio API.

6. **Legacy `Traffic Run` Cleanup**
   - Removed legacy duplicated `ANN/` and `MANUAL/` folders, `front.html`, `front_style.css`, `preview.png`, and `12433529_1280_720_25fps.mp4` (47.41 MB).
   - Replaced `vercel.json` with clean Vite SPA rewrites (`/(.*)` → `/index.html`) plus long-lived cache headers for `/scenarios/` and `/models/`.

7. **Measured Verification Notes**
   - Exact build, typecheck, and Vitest test timings are recorded directly from terminal output at the end of verification (zero fabricated numbers).
