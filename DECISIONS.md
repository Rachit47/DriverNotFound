# DriverNotFound: Design Decisions

This file records the core choices that shape DriverNotFound. It explains why they were made and what trade-offs they carry. It does not track every code change.

## 1. Run the Core Experience in the Browser

**Decision**

The Academy, driving simulations, AI labs, and 100-Road Exam run directly in the user's browser. The core experience does not require a login, hosted database, or paid API.

**Why**

The project should be easy to access. A learner should be able to open it and start experimenting without creating an account or depending on a backend service.

**Trade-off**

Progress lives on the user's device rather than syncing automatically through a cloud account.

## 2. Keep Lessons and Simulations Modular

**Decision**

Lessons, visual benches, pure simulation logic, and AI engines are kept in separate modules (`src/academy/`, `src/core/`, `src/ai/`, and `src/workers/`).

**Why**

DriverNotFound spans many subjects, from basic road physics to machine learning and safety. Separating them gives each part room to grow and keeps changes to one lesson or bench from breaking unrelated parts of the app.

**Trade-off**

A modular layout requires clear boundaries between parts. Shared logic should live in common helpers instead of being copied into every lesson.

## 3. Make Simulations Repeatable

**Decision**

Simulations, AI training splits, and evolution runs use seeded `Mulberry32` pseudo-random generators instead of `Math.random()` across `src/core/`, `src/ai/`, and `src/workers/`. Any run can be replayed or shared using its seed.

**Why**

Learners need to compare approaches under the same road conditions. Repeatable runs also make it much easier to test changes and track down bugs.

Traffic can still vary between runs — once the seed and settings are chosen, the run plays out identically.

**Trade-off**

Determinism requires ongoing discipline to keep unseeded randomness out of core, AI, and worker code, and a single repeatable seed is never a substitute for testing across many varied seeds.

## 4. Be Clear About What the AI and Benches Actually Do

**Decision**

DriverNotFound describes each AI approach and interactive bench honestly. A real algorithm, a simplified teaching model, and a conceptual illustration are labelled distinctly via `benchFidelity` (`real-algorithm`, `simplified-model`, `illustration`).

The same rule applies to the four driving approaches:

- **Math Rules:** A driver that follows explicit rules, scoring, and safety calculations.
- **NEAT Brain:** An acyclic neural network evolved over generations using speciation.
- **AI Twin:** A `Float32Array` MLP trained to imitate driving examples (plus optional rollout-based DAgger recovery examples).
- **Risk Heuristic vs. Trained PPO:** The default fourth slot is a hand-coded risk-based baseline and is always labelled **Risk Heuristic**. Real reinforcement learning lives separately in the browser PPO trainer (`src/ai/ppoTrainer.ts` and `src/workers/ppo.worker.ts`), and the fourth slot only uses PPO when a trained checkpoint has been saved and selected.

**Why**

Learners should be able to trust what they are seeing. A visual demo should never imply that it runs an algorithm it does not actually execute.

**Trade-off**

Some teaching benches deliberately use simplified models or illustrations to stay clear and approachable, so their limits must always be stated openly.

## 5. Keep Learning Progress on the User's Device

**Decision**

Academy progress, mission results, recorded manual drives, custom scenarios, Engineering Notebook entries, AI Twins, NEAT Champions, and PPO checkpoints are saved locally in IndexedDB (keeping heavy raw driving frames out of `localStorage` fallback). Learners can copy a lightweight `DNF1:` Progress Passport string or export a validated `.dnf` backup file (schema v2) with a merge or replace preview.

**Why**

Learners can return to their work without creating an account, and the core app stays free of a hosted database.

**Trade-off**

Local storage can be lost if browser data is cleared or a device is replaced. Learners need to keep a copy of their `.dnf` backup or Progress Passport when moving or backing up progress.

## 6. Render Maths as Maths

**Decision**

KaTeX is used to render equations, fractions, symbols, and piecewise formulas across lessons, with its required assets bundled locally and a safe plain-text fallback.

**Why**

Maths is central to self-driving systems. Equations should be readable and crisp rather than plain-text strings, and bundling KaTeX locally avoids relying on an external service.

**Trade-off**

Good formatting alone does not teach a concept — every formula still needs plain-English explanation and worked examples.

## 7. Separate Identity From Threat in Visual Colours

**Decision**

Visualizations keep two colour channels strictly distinct:

- **Policy identity:** Math Rules (`#38bdf8`), NEAT Brain (`#a78bfa`), AI Twin / Manual (`#f4f7fb`), Risk Heuristic (`#2dd4bf`).
- **Threat severity:** Safe > 2.4 s (`#34d399`), Caution 1.0–2.4 s (`#f59e0b`), Critical < 1.0 s (`#f43f5e`).

**Why**

When comparing four drivers at once, learners should never confuse which colour identifies a driver with which colour signals danger.

**Trade-off**

New UI elements and benches must stick to this palette instead of picking arbitrary accent colours for vehicles or warnings.

## 8. Separate Simulated Belief From Ground Truth

**Decision**

Perception is modelled as a separate pipeline (`src/core/perception/`) with selectable modes (`ground-truth`, `raw-noisy`, `fused-kalman`, and `degraded`). Simulated Camera, LiDAR, Radar, and IMU readings feed a `Kalman2D` fusion tracker, while a versioned `buildObservationV1` adapter keeps existing 9-input policies working cleanly. The Proving Ground exposes this through a draggable Belief Split Curtain.

**Why**

Real autonomous vehicles never see perfect positions. Letting learners peel back the curtain between the true road and what a car actually believes makes sensor noise, occlusion, and Kalman smoothing tangible.

**Trade-off**

Adding a full perception layer increases simulation work slightly per frame, so sensor models stay clean 2D geometric approximations rather than ray-traced 3D renders.

## 9. Make Failures Inspectable With One-Variable Replays

**Decision**

The Proving Ground keeps a bounded 300-tick Decision Recorder buffer alongside Same-Seed Counterfactual Replay (`src/core/counterfactual.ts`), which re-runs the exact same seed with one variable changed (such as speed, perception mode, or safety shield). Learners can pair those findings with shareable Scenario Forge URL tokens and Engineering Notebook entries.

**Why**

Knowing that a car crashed is less useful than isolating why it crashed. Changing one variable on a repeatable seed mirrors how real engineering debugging works.

**Trade-off**

Counterfactual comparisons run purely inside the simulation's tested model, so they explain simulated cause and effect rather than real-world physics.

## 10. Report Uncertainty and Guard Against Stalling Exploits

**Decision**

The 100-Road Exam reports 95% Wilson score confidence intervals alongside survival and completion rates, splits results by weather and corridor, flags timid stalling with **Excessive Stop %** (average speed below 12 km/h), and links worst-performing seeds back to replay. The printable Safety Case Report uses plain, honest phrasing and states that simulated results never certify real-world road safety.

**Why**

A single percentage without sample uncertainty hides how noisy small benchmarks can be, and a car that never moves avoids crashes without actually solving driving.

**Trade-off**

Confidence intervals and breakdown panels add more numbers to read, so every readout is paired with a short plain-English explanation.

---

These decisions guide future changes. They can be revised when the project's needs change, provided the change has a clear reason and does not weaken the learning experience.
