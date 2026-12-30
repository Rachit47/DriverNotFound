# DriverNotFound

### Can you teach a car to understand the road?

**DriverNotFound** is an interactive learning platform that helps people understand how self-driving cars work. It takes learners from basic ideas in physics and maths to the science behind sensors, vehicle control, robotics, and artificial intelligence.

At the heart of the experience are **Professor Easimov**, the guide, and **Unit 404**, a car learning how to drive.

Learn the ideas, experiment with them, build AI drivers, and test their decisions in simulated road conditions.

---

## The Problem

Self-driving technology brings together several fields, including physics, mathematics, robotics, computer science, and artificial intelligence.

Learning how these fields work together can be difficult. Most learning resources focus on theory, while many driving simulations offer little help in understanding the science behind what happens on the road.

This creates a gap between learning a concept and seeing how it works in practice.

## The Solution

DriverNotFound brings learning and experimentation together in one place.

It gives learners a guided path through the ideas behind autonomous driving. Concepts are explained through simple examples, interactive experiments, visual demonstrations, and driving simulations.

Learners can also build and compare different AI drivers, study their decisions, and understand why they succeed or fail.

The aim is not just to show a car driving on its own. It is to help people understand the thinking and engineering behind it.

---

## What You Can Explore

### 1. Interactive Learning Academy

<sub>Learn the science behind self-driving cars, one concept at a time.</sub>

The Academy contains five learning modules with 35 interactive units.

Topics range from basic physics and vehicle movement to sensors, path planning, neural networks, AI training, and safety.

Each unit combines explanations, worked examples, visual diagrams, interactive experiments, formulas, and knowledge checks. A mastery drawer groups all 35 units into nine core skills and offers calm, two-minute revision prompts without streaks or penalties.

The learning path starts with simple ideas and builds towards advanced engineering concepts.

### 2. Proving Ground

<sub>Put autonomous drivers to the test.</sub>

The Proving Ground is an interactive road simulation where learners can watch AI drivers, take control, and compare their driving behaviour.

It includes a mission-based campaign, Indian Left-Hand Traffic (LHT) lane changes powered by MOBIL, changing road conditions, selectable perception modes (with a draggable **Belief Split Curtain** comparing truth against sensor belief), and tools to review driving decisions.

Learners can record manual drives, inspect what an AI saw and decided via the **Decision Recorder**, test one change at a time with **Same-Seed Counterfactual Replay**, build shareable road tests in **Scenario Forge**, and log findings in the **Engineering Notebook**.

### 3. Clone Lab

<sub>Teach an AI to learn from driving examples.</sub>

The Clone Lab introduces behavioural cloning.

Learners can record their own manual driving sessions, manage their dataset, train a neural model directly in the browser, and watch how its predictions improve on unseen validation splits.

It also runs rollout-based DAgger so learners can gather recovery examples when a model drifts into tricky situations.

### 4. Evolution Lab

<sub>Watch AI drivers improve through evolution and trial-and-error.</sub>

The Evolution Lab lets learners explore two different ways to shape driving behaviour from scratch.

In **Speciated NEAT**, groups of neural networks evolve over generations across protected species, making ideas such as mutation, speciation, fitness, and network topology easier to understand.

In **Browser PPO RL Lab**, learners can train a real Proximal Policy Optimization agent directly inside a background Web Worker, tune its reward weights, and see first-hand why poorly shaped rewards can lead to timid stalling exploits.

### 5. 100-Road Exam

<sub>Test driving ability across different road conditions.</sub>

The exam runs AI drivers through a set of unseen road scenarios.

It compares their results with 95% Wilson confidence intervals, weather and corridor breakdowns, an **Excessive Stop %** indicator to flag stalling exploits, and clickable worst-performing seeds that jump straight into replay.

Results are based on actual simulation runs rather than pre-filled scores, and learners can export a printable **Safety Case Report** summarising their models, test runs, and known limits.

---

## High-Level Design

DriverNotFound runs in the browser. Its main parts work together to provide lessons, experiments, AI training, and driving simulations.

```mermaid
flowchart TD
    User["Learner"]
    App["DriverNotFound Interface"]

    User --> App

    App --> Academy["Learning Academy"]
    App --> Ground["Proving Ground"]
    App --> Labs["AI Learning Labs"]
    App --> Exam["100-Road Exam"]

    Academy --> Lessons["Lessons, Diagrams and Experiments"]
    Ground --> Simulation["Road Simulation"]
    Labs --> Training["AI Training and Evolution"]
    Exam --> Benchmark["Driving Tests and Results"]

    Simulation --> AI["AI Driving Systems"]
    Training --> AI
    Benchmark --> AI

    App --> Storage["Browser Storage"]
    Storage --> Progress["Learning Progress and Saved Work"]
```

### How It Works

- **Learning interface:** Presents lessons, experiments, simulations, mastery views, and results.
- **Academy:** Connects theory with practical demonstrations and printable safety reports.
- **Simulation engine:** Models road conditions, vehicle movement, simulated Camera/LiDAR/Radar/IMU perception with Kalman2D fusion, and MOBIL traffic.
- **AI systems:** Provide different approaches to autonomous driving, from hand-crafted rules to evolved and trained neural models.
- **AI learning labs:** Let learners record drives, train models, run DAgger rollouts, evolve speciated networks, and train a browser PPO agent inside Web Workers.
- **Browser storage:** Keeps learning progress, recorded sessions, custom scenarios, notebook entries, and trained models on the user's device, with validated `.dnf` backup export and restore.

The application does not require a separate backend server or a user account to use its core features.

---

## Different Approaches to AI Driving

DriverNotFound lets learners compare four driving approaches.

| Driving Approach | What It Teaches |
|---|---|
| **Math Rules** | How carefully designed rules can guide a vehicle's decisions. |
| **NEAT Brain** | How neural networks can improve through speciated evolution. |
| **AI Twin** | How an AI can learn driving behaviour from recorded examples and DAgger. |
| **Risk Heuristic / Trained PPO** | Compares a hand-coded risk baseline against an optional real PPO model trained in the browser. |

Each approach has a different way of making driving decisions. Comparing them helps learners understand that there is no single way to build an autonomous driving system.

---

## Key Design Principles

DriverNotFound is built around a few core ideas:

- **Learn by doing:** Concepts should be tested, not just read.
- **Start simple:** No prior knowledge of robotics or AI is required.
- **Build real understanding:** Explain what happens, why it happens, and what can be learned from it.
- **Show the limits:** Make it clear when a result is an illustration or a real simulation outcome.
- **Study failures:** Treat mistakes and unsafe decisions as useful learning moments.
- **Keep learning connected:** Link lessons, experiments, and road tests so each part supports the next.

---

## Technology

DriverNotFound is built with modern web technologies.

- React and TypeScript
- Vite
- Tailwind CSS
- Zustand
- IndexedDB
- KaTeX

The application uses browser-based processing for its core learning and simulation features. It does not depend on paid AI APIs or a separate backend for its main experience.

---

*DriverNotFound is a learning and simulation project. Its simulated driving results are for education and experimentation, not proof of real-world autonomous driving safety.*
