import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M4: Record<string, DeepLessonContent> = {
  '4.1': {
    whyItMatters:
      'Every modern neural driving network is built from thousands of tiny weighted votes stacked together. Understanding why one straight line fails on a double-lane squeeze demystifies “deep learning” instantly.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Live weighted linear boundary vs. non-linear hidden-layer fold on the XOR trap.',
    startFromWhatYouKnow: [
      'A single neuron works like a weighted committee vote: multiply each clue by how strongly you trust it, add a head-start bias, and squash the answer between −1 and +1.',
      'One neuron can only draw ONE straight dividing line across a map.',
      'When safe driving sits in the middle flanked by walls on both sides, you need a hidden layer to fold the space into a curved safe corridor!',
    ],
    animatedDiagramId: 'neuron-fold',
    stepByStepTerms: [
      { simpleIdea: 'Number multiplying how strongly an input clue counts.', whyNeeded: 'Positive pushes steer right; negative pushes steer left.', everydayExample: 'Trusting the center laser beam more than a noisy far-side echo.', formalName: 'Weight (w)' },
      { simpleIdea: 'Smooth S-curve keeping every neuron answer between −1 and +1.', whyNeeded: 'Prevents numbers exploding and lets layers bend curves.', everydayExample: 'A dimmer switch that tops out cleanly at full brightness.', formalName: 'Activation (tanh)' },
      { simpleIdea: 'Middle team of neurons combining raw clues into richer shapes.', whyNeeded: 'Solves traps impossible for a single straight line.', everydayExample: 'Spotting “blocked straight AND right open.”', formalName: 'Hidden Layer' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Single Neuron Weighted Vote',
        scenario: 'Inputs x₁ = +0.8 (left blocked), x₂ = −0.6 (right clear), w₁ = 1.0, w₂ = −1.0, bias b = 0.2.',
        given: ['x₁ = 0.8, x₂ = −0.6', 'w₁ = 1.0, w₂ = −1.0, b = 0.2'],
        find: 'Neuron output y.',
        steps: [
          { stepTitle: 'Multiply and sum', explanation: 'Add weighted inputs plus bias.', mathLatex: 'z = (1.0)(0.8) + (-1.0)(-0.6) + 0.2 = 1.6' },
          { stepTitle: 'Apply tanh dimmer', explanation: 'Squash inside (−1, +1).', mathLatex: 'y = \\tanh(1.6) \\approx +0.92' },
        ],
        result: 'Strong +0.92 right-steering vote!',
        sanityCheck: 'Left blocked + right open both voted rightward, reinforcing cleanly.',
      },
      {
        title: 'Example 2 · Double-Lane XOR Trap',
        scenario: 'Safe corners sit at (−1,−1) and (+1,+1); danger sits at (−1,+1) and (+1,−1).',
        given: ['Opposite diagonal classes'],
        find: 'Can one line separate them?',
        steps: [
          { stepTitle: 'Test any straight line', explanation: 'Every single straight line misclassifies at least one corner.' },
        ],
        result: 'Impossible with 1 neuron — adding 2 hidden neurons bends the plane and separates all 4 cleanly!',
        sanityCheck: 'That exact insight explains why deep networks exist.',
      },
    ],
    formula: {
      problemSolved: 'Combines multiple sensor inputs into smooth non-linear hidden features.',
      latex: '\\mathbf{h} = \\tanh\\!\\left(W_1\\mathbf{x} + \\mathbf{b}_1\\right)',
      plainReading: 'Each hidden neuron multiplies inputs by its weights, adds its bias, and bends the sum smoothly through tanh.',
      symbols: [
        { symbolLatex: '\\mathbf{x}', name: 'Input clues', meaning: 'Sensor rays, speed, offset, heading, grip.', unit: 'vector', color: '#38bdf8' },
        { symbolLatex: 'W_1', name: 'Weights', meaning: 'Adjustable trust knobs learned from data.', unit: 'matrix', color: '#a78bfa' },
        { symbolLatex: '\\mathbf{b}_1', name: 'Biases', meaning: 'Shifts when each neuron turns on.', unit: 'vector', color: '#d98a4a' },
      ],
      assumptions: 'Differentiable activation lets gradients flow backward during training.',
      liveLinkNote: 'Sweep weights w₁ and w₂ on the bench, then flip Hidden Layer = 1 to solve the trap.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'w1', effect: 'Tilts the decision line along input 1.' },
        { controlId: 'w2', effect: 'Tilts the decision line along input 2.' },
        { controlId: 'hiddenOn', effect: 'Adds a curved hidden boundary solving the trap.' },
      ],
      whatToWatch: 'Notice green and red dots becoming cleanly separated once Hidden Layer turns on.',
      takeaway: 'Non-linear hidden layers unlock flexible curved driving instincts.',
    },
    commonMistakes: [
      { myth: '“Stacking linear layers with no tanh gives extra power.”', reality: 'Two straight transformations still collapse into one straight line.' },
      { myth: '“Neurons think like tiny human brains.”', reality: 'They are simply weighted sums followed by smooth curve functions.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does a single linear neuron fail on an XOR-style centered obstacle trap?',
        options: [
          { label: 'It runs too slowly', isCorrect: false, feedback: 'A single neuron is ultra fast.' },
          { label: 'It can only draw one straight dividing line', isCorrect: true, feedback: 'Correct! Opposite diagonals require a curved/folded boundary.' },
          { label: 'It lacks colour', isCorrect: false, feedback: 'Unrelated to geometry.' },
          { label: 'Bias is forbidden', isCorrect: false, feedback: 'Even with bias, the boundary stays straight.' },
        ],
        hint: 'Try drawing one straight pencil line separating opposite corners of a square.',
      },
      {
        type: 'predict',
        prompt: 'What range of numbers does tanh(z) always return?',
        options: [
          { label: 'Between −1 and +1', isCorrect: true, feedback: 'Yes — ideal for steering left/right and braking/gas!' },
          { label: '0 to infinity', isCorrect: false, feedback: 'That describes ReLU, not tanh.' },
          { label: 'Only 0 or 1', isCorrect: false, feedback: 'tanh is smooth and spans negative values too.' },
        ],
        hint: 'Remember steering needs both negative (left) and positive (right).',
      },
    ],
    nextLessonBridge: 'Lesson 4.2 shows how networks actually learn those weights automatically using Backpropagation and Adam.',
  },

  '4.2': {
    whyItMatters:
      'A tiny network has dozens of weights — a big one has millions. Backpropagation assigns blame efficiently from error backward, and Adam steers smoothly down steep asymmetric loss valleys.',
    fidelity: 'real-algorithm',
    fidelityNote: 'True bias-corrected Adam racing live against plain Gradient Descent on an asymmetric ravine.',
    startFromWhatYouKnow: [
      'Remember Lesson 1.2? Slope measures steepness. Loss slope tells each weight which way lowers mistakes.',
      'In a narrow steep canyon, plain downhill stepping zigzags wildly off the canyon walls.',
      'Adam tracks BOTH smooth momentum (average direction) and per-weight adaptive scaling so it glides right down the canyon floor!',
    ],
    animatedDiagramId: 'blame-flow',
    stepByStepTerms: [
      { simpleIdea: 'Passing mistake blame backward from outputs to earlier weights.', whyNeeded: 'Finds every weight’s exact slope in one sweep.', everydayExample: 'Tracing a bad dish back from taste → spice → scoop size.', formalName: 'Backpropagation (Chain Rule)' },
      { simpleIdea: 'Fixed fraction deciding how big a step downhill to take.', whyNeeded: 'Too tiny crawls; too big explodes off the cliff.', everydayExample: 'Taking calm steps in the dark instead of giant leaps.', formalName: 'Learning Rate (η)' },
      { simpleIdea: 'Smart optimizer blending momentum with adaptive step scaling.', whyNeeded: 'Converges cleanly on steep asymmetric ravines.', everydayExample: 'Heavy rolling ball with automatic braking on cliffs.', formalName: 'Adam Optimizer' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Bias Correction on Step 1',
        scenario: 'Gradient g = 2.0, β₁ = 0.9, starting m₀ = 0.',
        given: ['g₁ = 2.0', 'β₁ = 0.9', 't = 1'],
        find: 'Raw vs. bias-corrected momentum m̂₁.',
        steps: [
          { stepTitle: 'Update raw momentum', explanation: 'Mix 90% zero + 10% gradient.', mathLatex: 'm_1 = 0.9(0) + 0.1(2.0) = 0.20' },
          { stepTitle: 'Divide by bias correction', explanation: 'Removes startup lag toward zero.', mathLatex: '\\hat{m}_1 = \\frac{0.20}{1 - 0.9^1} = 2.0' },
        ],
        result: 'Bias correction rescues the very first step from shrinking 10× too small!',
        sanityCheck: 'After many steps, 0.9ᵗ → 0 so the correction smoothly turns off.',
      },
      {
        title: 'Example 2 · Oversized Step Explosion',
        scenario: 'On L(x) = x² (slope 2x), start at x = 2 with huge η = 1.2.',
        given: ['x₀ = 2.0', 'η = 1.2'],
        find: 'Next position x₁.',
        steps: [
          { stepTitle: 'Take one GD step', explanation: 'Subtract η × 2x.', mathLatex: 'x_1 = 2 - 1.2(4) = -2.8' },
        ],
        result: 'Error got WORSE (2.8² > 2²) — leaping straight across the valley!',
        sanityCheck: 'Lower learning rates settle steadily into the bottom.',
      },
    ],
    formula: {
      problemSolved: 'Updates every weight smoothly even when gradients vary wildly across axes.',
      latex: '\\hat{m}_t = \\frac{m_t}{1 - \\beta_1^t}, \\qquad \\hat{v}_t = \\frac{v_t}{1 - \\beta_2^t}, \\qquad \\theta_{t+1} = \\theta_t - \\eta\\,\\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t} + \\varepsilon}',
      plainReading: 'Bias-correct both momentum and squared-gradient average, then step by learning rate times corrected direction divided by root scale.',
      symbols: [
        { symbolLatex: '\\hat{m}_t', name: 'Corrected momentum', meaning: 'Smooth running gradient direction.', unit: 'slope', color: '#a78bfa' },
        { symbolLatex: '\\hat{v}_t', name: 'Adaptive scale', meaning: 'Calms steep noisy walls automatically.', unit: 'slope²', color: '#34d399' },
        { symbolLatex: '\\eta', name: 'Learning rate', meaning: 'Overall step size dial.', unit: 'ratio', color: '#d98a4a' },
      ],
      assumptions: 'Smooth differentiable loss function.',
      liveLinkNote: 'Watch cyan True Adam glide directly to the center while rose Plain GD zigzags on the ravine!',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'lr', effect: 'Raises or lowers step size for BOTH Adam and Plain GD.' },
        { controlId: 'momentum', effect: 'Changes Adam β₁ memory smoothing.' },
      ],
      whatToWatch: 'Compare Adam Loss vs. Plain GD Loss live in the telemetry cards.',
      takeaway: 'Adaptive scaling + bias correction makes Adam a rock-solid default optimizer.',
    },
    commonMistakes: [
      { myth: '“Bigger learning rates always train faster.”', reality: 'Too high causes violent oscillation and divergence.' },
      { myth: '“Adam skips calculating gradients.”', reality: 'It still uses exact Backprop gradients — it just scales them smarter.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What happens when the learning rate η is set far too high?',
        options: [
          { label: 'Loss drops to zero immediately', isCorrect: false, feedback: 'Overshooting prevents landing in the minimum.' },
          { label: 'Updates overshoot and bounce wildly across the valley', isCorrect: true, feedback: 'Correct! Huge steps jump from wall to wall.' },
          { label: 'Weights freeze', isCorrect: false, feedback: 'Tiny η stalls; huge η bounces.' },
          { label: 'Training data doubles', isCorrect: false, feedback: 'Optimizer settings never create new data.' },
        ],
        hint: 'Imagine jumping 10 metres every time you step toward a hole 1 metre away.',
      },
      {
        type: 'predict',
        prompt: 'Why does Adam divide mₜ by (1 − β₁ᵗ) during early training steps?',
        options: [
          { label: 'To remove startup bias caused by initializing moments at zero', isCorrect: true, feedback: 'Yes — keeps step 1 honestly scaled!' },
          { label: 'To double memory usage', isCorrect: false, feedback: 'It is just one scalar division.' },
          { label: 'To ignore gradients forever', isCorrect: false, feedback: 'It actually amplifies early unbiased gradients.' },
        ],
        hint: 'Check what m₁ equals when m₀ starts at 0.',
      },
    ],
    nextLessonBridge: 'Lesson 4.3 proves why dropping training loss can still hide a nasty surprise on unseen roads — overfitting.',
  },

  '4.3': {
    whyItMatters:
      'Memorizing practice homework to 100% does not mean passing a fresh exam. Real self-driving validation must measure unseen roads with zero data leakage.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real Float32Mlp training live on a deterministic noisy 80/20 Train/Validation split.',
    startFromWhatYouKnow: [
      'A student who memorizes exact question numbers fails when the exam swaps two numbers.',
      'Neural networks with too many parameters memorize random jitter inside training flashcards.',
      'Shrinking wild weights (L2 decay) and mirroring left↔right examples force the brain to learn true rules instead of noise!',
    ],
    animatedDiagramId: 'overfit-u',
    stepByStepTerms: [
      { simpleIdea: 'Learning random noise from training data so unseen roads perform worse.', whyNeeded: 'Main trap in small datasets.', everydayExample: 'Memorizing one bend instead of learning how to steer.', formalName: 'Overfitting' },
      { simpleIdea: 'Tiny tax proportional to weight squared discouraging wild knobs.', whyNeeded: 'Encourages smooth, generalizable networks.', everydayExample: 'Rewarding simple recipes over convoluted ones.', formalName: 'L2 Weight Decay' },
      { simpleIdea: 'Flipping training examples left↔right strictly inside the training set.', whyNeeded: 'Doubles road variety without leaking validation answers.', everydayExample: 'Practicing both left and right corners fairly.', formalName: 'Mirror Augmentation' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · L2 Penalty Shrinks Extreme Weights',
        scenario: 'Compare calm weight w = 0.5 vs. memorized spiky weight w = 5.0 with λ = 0.01.',
        given: ['λ = 0.01', 'w_calm = 0.5', 'w_spiky = 5.0'],
        find: 'Penalty λ·w² for each.',
        steps: [
          { stepTitle: 'Calm weight', explanation: 'Square 0.5 = 0.25.', mathLatex: '0.01 \\times 0.5^2 = 0.0025' },
          { stepTitle: 'Spiky weight', explanation: '10× larger weight pays 100× penalty!', mathLatex: '0.01 \\times 5.0^2 = 0.25' },
        ],
        result: 'L2 hits noisy extreme weights 100× harder.',
        sanityCheck: 'Keeps predictions smooth and steady around slight sensor jitter.',
      },
      {
        title: 'Example 2 · Mirror Leakage Bug',
        scenario: 'If you mirror the entire dataset BEFORE splitting 80/20, the flipped twin of a test sample sneaks into training!',
        given: ['Mirroring before split'],
        find: 'Why val MSE looks fake-good.',
        steps: [
          { stepTitle: 'Check independence', explanation: 'Flipped copy gives away the exact answer for the held-out road.' },
        ],
        result: 'ALWAYS split 80/20 FIRST, then mirror strictly the 80% training split!',
        sanityCheck: 'Our Vitest test #11 enforces zero mirror leakage automatically.',
      },
    ],
    formula: {
      problemSolved: 'Balances fitting real driving behaviour against staying smooth on unseen roads.',
      latex: 'L_{\\text{total}} = \\text{MSE}(y,\\,t) + \\lambda\\sum_i w_i^2',
      plainReading: 'Total loss adds average squared mistake plus a small tax times the sum of squared weights.',
      symbols: [
        { symbolLatex: '\\text{MSE}', name: 'Prediction error', meaning: 'How far steering/pedal missed target.', unit: 'err²', color: '#38bdf8' },
        { symbolLatex: '\\lambda', name: 'Decay strength', meaning: 'Bigger λ forces smaller calmer weights.', unit: 'ratio', color: '#34d399' },
        { symbolLatex: 'w_i', name: 'Model weight', meaning: 'Individual learned knob.', unit: 'weight', color: '#a78bfa' },
      ],
      assumptions: 'Unseen validation set stays strictly locked away from both backprop and mirroring.',
      liveLinkNote: 'This bench trains a REAL Float32Mlp right now — push epochs high with L2 = 0, then raise L2 ≥ 7!',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'hiddenSize', effect: 'Grows or shrinks hidden layer capacity (4 to 24 neurons).' },
        { controlId: 'l2', effect: 'Independently scales L2 weight decay penalty λ.' },
        { controlId: 'mirrorOn', effect: 'Independently toggles 2× Left↔Right mirroring on the training split only.' },
        { controlId: 'epochs', effect: 'Runs more real training passes through the noisy dataset.' },
      ],
      whatToWatch: 'Compare raising L2 alone vs. turning on Mirroring alone vs. combining both.',
      takeaway: 'Never celebrate falling training error without checking a locked unseen test set.',
    },
    commonMistakes: [
      { myth: '“Zero training error means a perfect self-driving car.”', reality: 'It usually means pure noise memorization that crashes immediately off-sample.' },
      { myth: '“Mirroring validation data improves test accuracy.”', reality: 'It silently cheats the exam by leaking flipped answers.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What is the tell-tale sign of overfitting during training?',
        options: [
          { label: 'Both curves fall together smoothly', isCorrect: false, feedback: 'That is healthy generalization.' },
          { label: 'Train loss falls while unseen road loss climbs', isCorrect: true, feedback: 'Correct! Memorizing training noise hurts unseen performance.' },
          { label: 'Speed increases', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'Zero data used', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Watch the gap between the cyan and rose curves.',
      },
      {
        type: 'predict',
        prompt: 'Why must Left↔Right mirroring happen AFTER the 80/20 Train/Val split?',
        options: [
          { label: 'So flipped copies of validation samples never leak into training', isCorrect: true, feedback: 'Yes! Keeps validation honestly unseen.' },
          { label: 'To make the dataset smaller', isCorrect: false, feedback: 'It still doubles the training split.' },
          { label: 'To disable Adam', isCorrect: false, feedback: 'Adam still runs identically.' },
        ],
        hint: 'If sample X is in validation, should mirror(X) be in training?',
      },
    ],
    nextLessonBridge: 'Lesson 4.4 reveals a subtle driving-specific twist: even low validation error can drift off the lane without DAgger rescues.',
  },

  '4.4': {
    whyItMatters:
      'In driving, every tiny error shifts the car into a brand-new state you never showed it before. Standard cloning snowballs off the road — DAgger breaks that snowball.',
    fidelity: 'simplified-model',
    fidelityNote: 'Visual comparison of quadratic compounding drift vs. DAgger recovery path.',
    startFromWhatYouKnow: [
      'A perfect driver rarely touches the painted shoulder — so clean recordings contain zero examples of how to steer back from the edge!',
      'One tiny 2 cm mistake puts the clone closer to the edge, causing a bigger mistake next frame.',
      'DAgger asks: “What mistakes did my clone actually make?” and adds rescue labels right there!',
    ],
    animatedDiagramId: 'dagger-loop',
    stepByStepTerms: [
      { simpleIdea: 'Small driving mistakes pushing the car into unfamiliar states that multiply errors.', whyNeeded: 'Explains why clean demos still fail live.', everydayExample: 'One slight wobble turning into a kerb hit.', formalName: 'Covariate Shift / Compounding Drift' },
      { simpleIdea: 'Iteratively adding recovery demonstrations from the clone’s own drifted spots.', whyNeeded: 'Teaches the car how to recover cleanly.', everydayExample: 'Coach stepping in only when you drift near the line.', formalName: 'DAgger (Dataset Aggregation)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Compounding Error Math',
        scenario: 'Per-step mistake probability ε = 0.02 over T = 50 steps.',
        given: ['ε = 0.02', 'T = 50'],
        find: 'Linear vs. quadratic expected drift scale.',
        steps: [
          { stepTitle: 'Standard cloning', explanation: 'Scales with T²ε.', mathLatex: 'T^2\\varepsilon = 50^2 \\times 0.02 = 50' },
          { stepTitle: 'DAgger rescue', explanation: 'Drops to linear Tε!', mathLatex: 'T\\varepsilon = 50 \\times 0.02 = 1' },
        ],
        result: 'Teaching recovery slashes compounding error dramatically.',
        sanityCheck: 'Test this directly inside our Clone Lab Step 7!',
      },
      {
        title: 'Example 2 · Missing Shoulder Flashcard',
        scenario: 'Offset = +0.85 m right (near kerb), heading drifting right +0.25.',
        given: ['All training data had |offset| < 0.3 m'],
        find: 'What rescue label teaches recovery?',
        steps: [
          { stepTitle: 'Label firm left correction', explanation: 'Strong negative steering pulls smoothly back toward center.' },
        ],
        result: 'Now the clone knows what to do even when crosswinds shove it wide.',
        sanityCheck: 'Recovery examples act like guardrails inside the neural network itself.',
      },
    ],
    formula: {
      problemSolved: 'Eliminates compounding drift by labeling the exact states visited by the learner policy.',
      latex: 'D_{k+1} = D_k \\cup \\left\\{\\big(s_{\\text{visited}},\\;\\pi^*(s_{\\text{visited}})\\big)\\right\\}',
      plainReading: 'Next dataset equals old dataset plus new expert recovery labels collected at states the clone actually visited.',
      symbols: [
        { symbolLatex: 'D_k', name: 'Dataset round k', meaning: 'All flashcards accumulated so far.', unit: 'set', color: '#38bdf8' },
        { symbolLatex: 's_{\\text{visited}}', name: 'Drifted state', meaning: 'Awkward spot the clone steered into.', unit: 'state', color: '#f59e0b' },
        { symbolLatex: '\\pi^*', name: 'Expert recovery', meaning: 'Correct steering back to safety.', unit: 'action', color: '#34d399' },
      ],
      assumptions: 'An expert driver or controller can supply corrective labels during training.',
      liveLinkNote: 'Toggle DAgger Rescue ON to watch the red compounding drift collapse into green centerline recovery.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'daggerOn', effect: 'Switches between unrescued drift and DAgger recovery.' },
        { controlId: 'driftNoise', effect: 'Adds crosswind nudge testing recovery strength.' },
      ],
      whatToWatch: 'Compare the quadratic red curve against the damped green recovery curve.',
      takeaway: 'Good training data includes mistakes AND how to recover from them.',
    },
    commonMistakes: [
      { myth: '“Just collect 10× more perfect straight highway drives.”', reality: 'More straight cruises still teach zero edge recovery.' },
      { myth: '“Validation MSE guarantees road survival.”', reality: 'Closed-loop driving tests compounding errors that single-frame MSE misses.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does standard Behavioral Cloning often fail after drifting slightly off-center?',
        options: [
          { label: 'Cars prefer shoulders', isCorrect: false, feedback: 'Pure data distribution gap!' },
          { label: 'It never saw recovery examples from drifted states', isCorrect: true, feedback: 'Correct! That is covariate shift.' },
          { label: 'Too much steering torque', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'Low frame rate', isCorrect: false, feedback: 'Occurs at any frame rate.' },
        ],
        hint: 'Ask what happened when the clone visited a state missing from its flashcards.',
      },
      {
        type: 'predict',
        prompt: 'Which new examples should DAgger prioritize adding?',
        options: [
          { label: 'Recovery actions at states where the clone actually started drifting', isCorrect: true, feedback: 'Yes — targeted feedback fixes real weak spots rapidly!' },
          { label: 'Duplicate copies of centered cruises', isCorrect: false, feedback: 'Duplicates add zero new recovery knowledge.' },
          { label: 'Random white noise', isCorrect: false, feedback: 'Noise corrupts steering targets.' },
        ],
        hint: 'Target the exact situations causing mistakes.',
      },
    ],
    nextLessonBridge: 'Lesson 4.5 explores a completely different way to build minds — evolving networks without gradients using NEAT!',
  },

  '4.5': {
    whyItMatters:
      'Backprop needs smooth differentiable losses and fixed shapes. Neuroevolution (NEAT) starts with minimal wiring and grows hidden neurons organically based purely on highway survival scores.',
    fidelity: 'illustration',
    fidelityNote: 'Visual topology growth guide; full live NEAT worker runs inside Evolution Lab (/evolve).',
    startFromWhatYouKnow: [
      'Instead of guessing how many hidden layers to buy upfront, start tiny and let evolution add neurons only when they help.',
      'Splitting a wire of weight w into two wires of weight 1.0 and w preserves behaviour on day one instead of scrambling a winning brain!',
      'Grouping similar blueprints into species gives young new brains time to mature.',
    ],
    animatedDiagramId: 'neat-split',
    stepByStepTerms: [
      { simpleIdea: 'Global ID tag tracking every unique wire so two genomes line up fairly during crossover.', whyNeeded: 'Matches equivalent genes cleanly.', everydayExample: 'Serial numbers on matching Lego pieces.', formalName: 'Innovation ID' },
      { simpleIdea: 'Checking that no new wire loops back on itself before accepting it.', whyNeeded: 'Prevents infinite evaluation loops.', everydayExample: 'Making sure water pipes always flow downhill.', formalName: 'DFS Acyclicity Guard' },
      { simpleIdea: 'Grouping similar topologies so brand-new mutations compete fairly.', whyNeeded: 'Protects creative experiments early on.', everydayExample: 'Youth sports brackets before joining the open league.', formalName: 'Speciation' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Wire-Split Weight Preservation',
        scenario: 'Split wire A → B (weight w = 0.8) by inserting hidden node H.',
        given: ['Original A → B weight = 0.8'],
        find: 'New weights on A → H and H → B.',
        steps: [
          { stepTitle: 'Assign 1.0 and w', explanation: 'Minimizes sudden shock to the working genome.', mathLatex: 'A \\xrightarrow{1.0} H \\xrightarrow{0.8} B' },
        ],
        result: 'Existing driving behaviour survives the birth of the new neuron!',
        sanityCheck: 'Notice src/ai/neatEngine.ts uses this exact 1.0 / conn.weight split.',
      },
      {
        title: 'Example 2 · Compatibility Distance',
        scenario: 'Two brains share matching weights (diff = 0.25) with 20% disjoint wires (c₁=1, c₃=0.4).',
        given: ['Disjoint ratio = 0.20', 'Mean weight diff = 0.25'],
        find: 'Distance δ.',
        steps: [
          { stepTitle: 'Combine structural + weight gap', explanation: 'Add weighted terms.', mathLatex: '\\delta = 1.0(0.20) + 0.4(0.25) = 0.30' },
        ],
        result: 'Close distance (0.30) keeps both inside the same species niche.',
        sanityCheck: 'Higher disjoint counts separate innovative brains into their own protected species.',
      },
    ],
    formula: {
      problemSolved: 'Measures how structurally and numerically similar two evolved neural blueprints are.',
      latex: '\\delta = \\frac{c_1 D}{N} + c_3\\bar{W}',
      plainReading: 'Compatibility distance adds normalized unmatched wire count plus weighted average difference of shared wires.',
      symbols: [
        { symbolLatex: 'D', name: 'Disjoint wires', meaning: 'Connections unique to one parent.', unit: 'count', color: '#a78bfa' },
        { symbolLatex: 'N', name: 'Genome size', meaning: 'Normalizes larger networks fairly.', unit: 'wires', color: '#38bdf8' },
        { symbolLatex: '\\bar{W}', name: 'Weight difference', meaning: 'Average gap among shared wires.', unit: 'avg', color: '#34d399' },
      ],
      assumptions: 'DFS reachability guard rejects every back-edge keeping evaluation strictly topological.',
      liveLinkNote: 'Slide Hidden Neurons and Generation Snapshot to preview how acyclic topologies grow — then evolve live in /evolve!',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'hiddenTarget', effect: 'Previews extra hidden neurons added via wire-splitting.' },
        { controlId: 'genStep', effect: 'Advances illustration generation counter.' },
      ],
      whatToWatch: 'Verify DFS cycles remain 0 — every wire flows strictly left to right.',
      takeaway: 'Evolution discovers neural structure directly from survival feedback without backprop.',
    },
    commonMistakes: [
      { myth: '“NEAT trains with gradient descent.”', reality: 'NEAT relies purely on population rollouts, selection, crossover, and mutation.' },
      { myth: '“Random wires never create loops.”', reality: 'Without DFS checks, feedback cycles break topological evaluation.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does our NEAT engine run a DFS reachability check before adding a new wire?',
        options: [
          { label: 'To pick prettier colors', isCorrect: false, feedback: 'It is a structural invariant.' },
          { label: 'To prevent directed cycles (infinite loops)', isCorrect: true, feedback: 'Correct! Keeps every genome a clean DAG.' },
          { label: 'To shrink font size', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'To double speed', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Adding u → v creates a loop if v can already reach u.',
      },
      {
        type: 'predict',
        prompt: 'When splitting wire A→B (weight w) into A→H→B, why set weights to 1.0 and w?',
        options: [
          { label: 'So the existing brain doesn’t immediately lose its learned skill', isCorrect: true, feedback: 'Yes — soft innovation preserves hard-won fitness!' },
          { label: 'To make the car stop forever', isCorrect: false, feedback: 'It preserves smooth forward flow.' },
          { label: 'To delete node A', isCorrect: false, feedback: 'Both endpoints stay intact.' },
        ],
        hint: 'Compare multiplying by 1.0 × w vs. two huge random weights.',
      },
    ],
    nextLessonBridge: 'Lesson 4.6 introduces Reinforcement Learning, Reward Hacking (“Timid Parker”), and PPO’s trust-region clip.',
  },

  '4.6': {
    whyItMatters:
      'Reinforcement learning optimizes literally what you score — never what you secretly meant. Give big points just for avoiding crashes and the AI learns to park forever at 0 km/h!',
    fidelity: 'simplified-model',
    fidelityNote: 'Interactive Reward Hacking vs. PPO clip trust-zone demonstration.',
    startFromWhatYouKnow: [
      'A pet gets treats after tricks (rewards) and learns over repeated tries which choices earn the biggest total future score.',
      'Reward hacking happens whenever an agent finds a lazy loophole earning high points without solving the real goal.',
      'PPO clips each update inside [1−ε, 1+ε] so one lucky episode never ruins reliable driving habits.',
    ],
    animatedDiagramId: 'ppo-clip',
    stepByStepTerms: [
      { simpleIdea: 'Exploiting a loophole in the scorecard instead of truly driving well.', whyNeeded: 'Teaches why careful reward design matters.', everydayExample: 'Parking at 0 km/h forever to earn “zero crashes!”', formalName: 'Reward Hacking' },
      { simpleIdea: 'How strongly future rewards matter relative to rewards right now.', whyNeeded: 'Encourages long-term safe overtaking.', everydayExample: 'Taking a brief brake now to avoid a jam ahead.', formalName: 'Discount Factor (γ)' },
      { simpleIdea: 'Safety leash limiting how sharply a policy changes in one update.', whyNeeded: 'Stops sudden training collapse.', everydayExample: 'Adjusting driving style gradually instead of overnight.', formalName: 'PPO Trust Clip (ε)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Timid Parker Loophole',
        scenario: 'Reward = +10 per safe second, −500 per crash, 0 for distance.',
        given: ['Speed weight = 0'],
        find: 'Score of parking forever vs. driving.',
        steps: [
          { stepTitle: 'Compare total reward', explanation: 'Parking gets +10/s with 0% crash risk; driving risks −500!' },
        ],
        result: 'The optimal mathematical strategy is never leaving the starting line.',
        sanityCheck: 'Add balanced forward progress reward to motivate safe motion!',
      },
      {
        title: 'Example 2 · Clipping a Wild Ratio',
        scenario: 'Probability ratio jumps to r = 1.6 with advantage A = +2.0 and clip ε = 0.2.',
        given: ['r = 1.6', 'Clip range = [0.8, 1.2]', 'A = +2.0'],
        find: 'Clipped objective value.',
        steps: [
          { stepTitle: 'Clamp ratio inside trust band', explanation: '1.6 gets trimmed to 1.2.', mathLatex: '\\min(1.6 \\times 2.0,\\; 1.2 \\times 2.0) = 2.4' },
        ],
        result: 'Prevents an oversized update from destabilizing the whole policy.',
        sanityCheck: 'Notice our built-in 4th driver in Proving Ground is honestly labelled a *Risk-Aware Heuristic* until a trained ONNX PPO file is loaded.',
      },
    ],
    formula: {
      problemSolved: 'Keeps reinforcement-learning updates cautious and stable inside a safe trust region.',
      latex: 'L(\\theta) = \\min\\!\\big(r_t A_t,\\; \\operatorname{clip}(r_t,\\,1-\\varepsilon,\\,1+\\varepsilon)\\,A_t\\big)',
      plainReading: 'Take the smaller of raw ratio times advantage and clipped ratio times advantage so updates never leap too far.',
      symbols: [
        { symbolLatex: 'r_t', name: 'Policy ratio', meaning: 'How much more likely the new policy picks an action.', unit: 'ratio', color: '#2dd4bf' },
        { symbolLatex: 'A_t', name: 'Advantage', meaning: 'How much better an action did than expected.', unit: 'score', color: '#38bdf8' },
        { symbolLatex: '\\varepsilon', name: 'Clip limit', meaning: 'Typically 0.1–0.2 keeping steps gentle.', unit: 'ratio', color: '#d98a4a' },
      ],
      assumptions: 'Advantage estimates derived from rollout rewards and value baseline.',
      liveLinkNote: 'Set Speed Weight = 0.0 on the bench to trigger the Timid Parker exploit immediately!',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'speedW', effect: 'Changes progress reward from 0 (park exploit) to balanced cruising.' },
        { controlId: 'clipEps', effect: 'Widens or tightens the PPO trust-region band.' },
      ],
      whatToWatch: 'Compare Timid Parker behavior against balanced cruising.',
      takeaway: 'Measure progress, smoothness, AND safety together — never just one.',
    },
    commonMistakes: [
      { myth: '“Safety penalty alone teaches safe driving.”', reality: 'It teaches standing still forever.' },
      { myth: '“Built-in Risk Heuristic in /play was trained with PPO.”', reality: 'We label it honestly: it is a hand-coded baseline until an ONNX PPO model is loaded.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What happens if an RL agent receives big rewards purely for avoiding collisions with zero speed reward?',
        options: [
          { label: 'Drives at record speed', isCorrect: false, feedback: 'High speed only increases crash risk.' },
          { label: 'Parks safely forever (reward hacking)', isCorrect: true, feedback: 'Correct! Zero movement exploits the loophole cleanly.' },
          { label: 'Becomes A*', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'Learns Kalman filtering', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Ask what maximizes points while minimizing risk to zero.',
      },
      {
        type: 'predict',
        prompt: 'With PPO clip ε = 0.2, what is the allowed trust-region interval for ratio r?',
        options: [
          { label: '[0.8, 1.2]', isCorrect: true, feedback: 'Yes — 1 − 0.2 to 1 + 0.2!' },
          { label: '[0.0, 2.0]', isCorrect: false, feedback: 'Way too wide — breaks cautious updates.' },
          { label: '[−0.2, +0.2]', isCorrect: false, feedback: 'Centered at 1.0, not 0.' },
        ],
        hint: 'Plug ε = 0.2 into [1 − ε, 1 + ε].',
      },
    ],
    nextLessonBridge: 'Lesson 4.7 races all 4 real driving brains side-by-side inside a live HighwaySimulation profiler!',
  },

  '4.7': {
    whyItMatters:
      'No single AI paradigm wins every situation. Real edge deployments compare speed, size, interpretability, and wrap learned models inside deterministic safety shields.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real 4-policy synchronized HighwaySimulation rollout with live EMA inference timing.',
    startFromWhatYouKnow: [
      'Training takes heavy compute once. Inference runs on the car’s tiny chip 60 times every single second.',
      'Our 4 active drivers represent 4 distinct philosophies: Math Rules, Evolved NEAT DAG, Trained Clone MLP, and Risk-Aware Heuristic (no ONNX loaded).',
      'Wrapping every learned policy inside a deterministic TTC shield gives adaptability AND guaranteed hard-brake protection.',
    ],
    animatedDiagramId: 'safety-shield',
    stepByStepTerms: [
      { simpleIdea: 'Running an already-trained model fast on the car.', whyNeeded: 'Must stay inside millisecond real-time budgets.', everydayExample: 'Reading a completed recipe vs. inventing one.', formalName: 'Edge Inference' },
      { simpleIdea: 'Pairing flexible neural policies with ironclad physics brake guards.', whyNeeded: 'Prevents catastrophic rare hallucinations.', everydayExample: 'A student driver with dual-pedal instructor brakes.', formalName: 'Hybrid Safety Architecture' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Tiny Model Size Check',
        scenario: 'A 9 → 12 → 2 Float32 MLP holds (9×12 + 12 + 12×2 + 2) = 146 parameters.',
        given: ['146 float32 weights', '4 bytes per float'],
        find: 'Total model memory.',
        steps: [
          { stepTitle: 'Multiply count × 4 bytes', explanation: 'Raw weights only.', mathLatex: '146 \\times 4 = 584\\text{ bytes } (< 1\\text{ KB})' },
        ],
        result: 'Fits effortlessly inside every browser and microcontroller!',
        sanityCheck: 'Tiny clean networks evaluate in microseconds per tick.',
      },
      {
        title: 'Example 2 · Honest 4-Brain Comparison',
        scenario: 'Compare how all 4 active slots behave when chaos spikes to 80%.',
        given: ['Math Rules', 'NEAT Brain', 'AI Twin', 'Risk Heuristic (no ONNX)'],
        find: 'Why run them on identical seeds?',
        steps: [
          { stepTitle: 'Apples-to-apples test', explanation: 'Same traffic, same weather, same random seed exposes real strengths fairly.' },
        ],
        result: 'No guessing — real survival stats speak for themselves in the 100-Road Exam!',
        sanityCheck: 'Never judge a driver from one cherry-picked clip.',
      },
    ],
    formula: {
      problemSolved: 'Combines adaptable learned commands with deterministic physics safety guarantees.',
      latex: 'u = \\operatorname{SafetyShield}\\!\\left(u_{\\text{learned}},\\; \\text{TTC}_{\\text{bound}},\\; \\mu_{\\text{grip}}\\right)',
      plainReading: 'The final command passes every learned choice through physics TTC and tyre-grip limits before moving the wheels.',
      symbols: [
        { symbolLatex: 'u_{\\text{learned}}', name: 'AI suggestion', meaning: 'Command from Clone, NEAT, or RL policy.', unit: 'cmd', color: '#a78bfa' },
        { symbolLatex: '\\text{TTC}_{\\text{bound}}', name: 'TTC limit', meaning: 'Hard threshold triggering brake override.', unit: 's', color: '#f43f5e' },
        { symbolLatex: '\\mu_{\\text{grip}}', name: 'Road friction', meaning: 'Protects against wet-road skidding.', unit: 'ratio', color: '#34d399' },
      ],
      assumptions: 'Safety shield has independent reliable sensor inputs.',
      liveLinkNote: 'Watch all 4 REAL policies race synchronously right now — toggle Shield ON/OFF and check avg step ms!',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'chaos', effect: 'Spikes road traffic density and switches road wet at ≥ 70%.' },
        { controlId: 'shield', effect: 'Toggles the shared deterministic TTC brake shield.' },
      ],
      whatToWatch: 'Watch how Alive Count and Avg Step Time respond live.',
      takeaway: 'Honest comparison + deterministic safety shields beat hype every time.',
    },
    commonMistakes: [
      { myth: '“One AI paradigm dominates every road condition.”', reality: 'Classical rules, evolution, cloning, and RL each shine in different trade-offs.' },
      { myth: '“Neural nets replace physics safety checks completely.”', reality: 'Production fleets rely heavily on hybrid physics guardrails.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why do real autonomous stacks pair learned AI policies with a classical Safety Shield?',
        options: [
          { label: 'To double graphics quality', isCorrect: false, feedback: 'Unrelated to visuals.' },
          { label: 'To combine adaptability with hard physics guarantees', isCorrect: true, feedback: 'Correct! Best of both worlds.' },
          { label: 'To remove sensors', isCorrect: false, feedback: 'Shields still need sensors.' },
          { label: 'To raise latency', isCorrect: false, feedback: 'Deterministic shields run in microseconds.' },
        ],
        hint: 'Think of the instructor’s secondary brake pedal.',
      },
      {
        type: 'predict',
        prompt: 'What happens to our 4th driver slot when a user places a trained model at public/models/ppo_policy.onnx?',
        options: [
          { label: 'It upgrades from the Risk-Aware Heuristic baseline to an ONNX PPO Neural Policy', isCorrect: true, feedback: 'Yes — transparent and honest by design!' },
          { label: 'It deletes Module 1', isCorrect: false, feedback: 'No effect on Academy lessons.' },
          { label: 'It disables the safety shield', isCorrect: false, feedback: 'Safety shield remains active.' },
        ],
        hint: 'Recall the honest labelling note in Proving Ground and Exam.',
      },
    ],
    nextLessonBridge: 'Module 4 complete! Now enter Module 5 to audit black boxes, investigate crashes, and certify Unit 404 safely.',
  },
};
