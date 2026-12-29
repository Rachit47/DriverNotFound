# DriverNotFound (`Driver Not Found`)

> **Error 404: Human Driver Missing.** A 100% browser-native, zero-backend **Autonomous Driving Interactive Academy & Multi-Paradigm AI Proving Ground** guided by **Professor Easimov** and test vehicle **Unit 404**.

Replacing the legacy `Traffic Run` prototype on branch `feat/drivernotfound`, **DriverNotFound** upgrades a single-file demo into a full-stack client-side robotics studio covering **5 Modules (35 interactive benches)**, a **10-Mission Campaign**, **4-Brain AI Racing**, a **from-scratch Float32Array Clone + DAgger Lab**, a **Speciated DAG NEAT Evolution Worker**, and a **live 100-Seed Zero-Shot Benchmark Worker**.

## Architecture

```mermaid
flowchart LR
  UI["React + Vite + Tailwind\n(Landing / M1–M5 / Play / Labs)"] --> Store["Zustand + IndexedDB Vault\n+ Copyable Progress Passport"]
  UI --> Audio["0 KB Web Audio DSP Engine\n(EV Hum / Scrub / Stereo Sonar)"]
  UI --> Terms["Universal Term Registry\n(Plain ↔ Engineer Refresher)"]
  UI --> Core["Pure-TS Core (src/core/)\nMulberry32 · Quadtree · Bicycle · IDM · Kalman"]
  Core --> AI["Pure-TS AI (src/ai/)\nClassical A* · NEAT DAG · Float32 MLP · PPO"]
  AI --> W1["evolution.worker.ts\n(100× Fast-Forward NEAT)"]
  AI --> W2["training.worker.ts\n(Backprop + Adam + DAgger)"]
  AI --> W3["benchmark.worker.ts\n(100 Unseen Seeds + TTC CDF)"]
```

## What's Inside

- **Stage 1 — Calm Landing Page (`/`):** Introduces Error 404, Professor Easimov, Unit 404, and an interactive curved **Hyderabad ORR** 60 FPS preview with `Drop Surprise Cone`.
- **Stage 2 — 5-Module Interactive Academy (`/academy/module-1` … `module-5`):** 35 live interactive High-DPI canvas benches across **Hyderabad, Bengaluru, Mumbai, Indore, Agra–Lucknow, Sector-09, and NH-909** inside a 5-Beat Guided Studio (Incident → Flowchart → Discovery Bench → Exact Math → Clearance Check) + downloadable **PNG Licence Certificate** (Unit 5.7) + copyable **Progress Passport**.
- **Stage 3 — Proving Ground Game Cockpit (`/play`):** 10-Mission Certification Campaign (3-Star grading), 4-Brain Chaos Battle, Daily UTC Seeded Corridor, Red-Team road-tap chaos injection, 1,800-frame Ring-Buffer slow-mo scrubber, mobile touch driving pedals, XAI saliency & counterfactual drawer, shareable replay URLs, and CSV export.
- **Clone Lab (`/clone`):** From-scratch `Float32Array` 2-layer MLP trained via exact Backpropagation + Adam + L2 decay + Left↔Right mirroring + DAgger rescue demonstrations inside a Web Worker.
- **Evolution Lab (`/evolve`):** Speciated DAG NEAT neuroevolution with DFS acyclicity guard inside a Web Worker.
- **100-Road Live Exam (`/exam`):** Zero fabricated numbers — computes every survival rate, speed, RMS jerk, and Min TTC CDF curve live inside `benchmark.worker.ts`.

## Strict Two-Channel Colour Grammar

- **Policy Identity:** Math A* (`#38bdf8`) · NEAT DAG (`#a78bfa`) · AI Twin / Manual (`#f4f7fb`) · PPO RL (`#2dd4bf`)
- **Threat Severity:** Safe TTC > 2.4 s (`#34d399`) · Caution 1.0–2.4 s (`#f59e0b`) · Critical < 1.0 s (`#f43f5e`)

## Keyboard Shortcuts

- `Space` — Play / Pause
- `X` — Toggle XAI Inspector Drawer
- `E` — Flip Plain English ↔ Engineer Lens
- `R` — Rewind 5s into Ring Buffer
- `WASD` / `Arrow Keys` — Manual Driving (plus on-screen touch pedals in Manual Mode)

*(Bare `Tab` is intentionally unbound to preserve PixiJS v8 accessibility.)*

## Local Development & Verification

```bash
npm install
npm run dev
npx tsc --noEmit
npx vitest run
npm run build
```

## Deployment (Vercel)

Configured via [vercel.json](vercel.json) with clean Vite SPA rewrites (`/(.*)` → `/index.html`) and immutable cache headers for `/scenarios/` and `/models/`.
