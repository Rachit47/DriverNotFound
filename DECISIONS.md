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
- **NEAT Brain:** An acyclic neural network evolved over generations.
- **AI Twin:** A `Float32Array` MLP trained to imitate driving examples (plus optional DAgger recovery examples).
- **Risk Heuristic:** A hand-coded risk-based baseline. It must not be described as a trained PPO model unless an ONNX model is loaded at `public/models/ppo_policy.onnx`.

**Why**

Learners should be able to trust what they are seeing. A visual demo should never imply that it runs an algorithm it does not actually execute.

**Trade-off**

Some teaching benches deliberately use simplified models or illustrations to stay clear and approachable, so their limits must always be stated openly.

## 5. Keep Learning Progress on the User's Device

**Decision**

Academy progress, mission results, AI Twins, and NEAT Champions are saved locally in IndexedDB. Learners can also export or import a copyable `DNF1:` Progress Passport string to move progress between browsers or devices.

**Why**

Learners can return to their work without creating an account, and the core app stays free of a hosted database.

**Trade-off**

Local storage can be lost if browser data is cleared or a device is replaced. Learners need to keep a copy of their Progress Passport when moving or backing up progress.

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

---

These decisions guide future changes. They can be revised when the project's needs change, provided the change has a clear reason and does not weaken the learning experience.
