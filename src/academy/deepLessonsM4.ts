import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M4: Record<string, DeepLessonContent> = {
  '4.1': {
    whyItMatters:
      'Stop thinking of "deep learning" as sci-fi wizardry! Every modern driving brain is just thousands of tiny weighted votes stacked together. Watching one straight line get stumped by a centered obstacle—then watching a hidden layer fold right around it—makes neural nets click in 60 seconds.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Live weighted linear boundary vs. non-linear hidden-layer fold on the XOR trap.',
    startFromWhatYouKnow: [
      'Picture a tiny jury of voters inside one neuron: each sensor clue gets multiplied by a trust score, added together with a small nudge, and gently squashed between −1 (hard left) and +1 (hard right).',
      'Catch: one single neuron can only draw ONE straight pencil line separating "safe" from "danger."',
      'Stick a wall right down the middle with open lanes on both sides and one straight line gets hopelessly stuck—add a hidden helper layer and suddenly the boundary bends cleanly around the trap!',
    ],
    animatedDiagramId: 'neuron-fold',
    stepByStepTerms: [
      { simpleIdea: 'A volume knob telling the neuron how loudly to listen to one sensor clue.', whyNeeded: 'Big positive pushes right; big negative pushes left; zero means "ignore this."', everydayExample: 'Listening closely to the front laser beam while ignoring a noisy distant echo.', formalName: 'Weight (w)' },
      { simpleIdea: 'A gentle dimmer curve keeping every neuron’s answer neatly between −1 and +1.', whyNeeded: 'Stops numbers from blowing up to infinity and lets networks learn bendy patterns.', everydayExample: 'A stereo volume knob that tops out smoothly instead of shattering the speakers.', formalName: 'Activation (tanh)' },
      { simpleIdea: 'A middle crew of helper neurons that team up raw clues into smarter combos.', whyNeeded: 'Unlocks curved shapes a single straight-line neuron can never draw.', everydayExample: 'Combining "front blocked" AND "right lane open" into one crisp "shift right!" vote.', formalName: 'Hidden Layer' },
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
      plainReading: 'Each neuron multiplies every sensor clue by its importance knob (weight), adds a trigger nudge (bias), and gently squashes giant totals between −1 and +1 through tanh so steering stays smooth and safe.',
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
      { myth: '“Stacking ten plain layers with no tanh curve makes the brain ten times smarter.”', reality: 'Funny math surprise: stack straight lines without a bendy curve and the whole pile collapses right back into one single straight line!' },
      { myth: '“Digital neurons actually feel and think like a mini human brain.”', reality: 'Not even close! They’re just honest multiplication, addition, and smooth curves—zero magic, zero daydreams.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does a single linear neuron fail on an XOR-style centered obstacle trap?',
        options: [
          { label: 'It runs too slowly for real cars', isCorrect: false, feedback: 'A single neuron is ultra fast.' },
          { label: 'It only draws one straight line', isCorrect: true, feedback: 'Correct! Opposite diagonals require a curved/folded boundary.' },
          { label: 'It cannot read negative inputs', isCorrect: false, feedback: 'Unrelated to geometry.' },
          { label: 'Bias terms are strictly forbidden', isCorrect: false, feedback: 'Even with bias, the boundary stays straight.' },
        ],
        hint: 'Try drawing one straight pencil line separating opposite corners of a square.',
      },
      {
        type: 'predict',
        prompt: 'What range of numbers does tanh(z) always return?',
        options: [
          { label: 'Between −1 and +1', isCorrect: true, feedback: 'Yes — ideal for steering left/right and braking/gas!' },
          { label: 'From 0 to infinity', isCorrect: false, feedback: 'That describes ReLU, not tanh.' },
          { label: 'Only 0 or 1 values', isCorrect: false, feedback: 'tanh is smooth and spans negative values too.' },
        ],
        hint: 'Remember steering needs both negative (left) and positive (right).',
      },
    ],
    nextLessonBridge: 'Lesson 4.2 shows how networks actually learn those weights automatically using Backpropagation and Adam.',
  },

  '4.2': {
    whyItMatters:
      'Imagine blindfolded friends trying to tune 1,000 tiny radio knobs to fix a song that sounds awful. Guessing randomly would take forever! Backpropagation plays detective—walking backward from the mistake to whisper to every single knob, "You caused a little of this; nudge slightly left!"—and Adam rolls the knobs smoothly down into the quietest error valley.',
    fidelity: 'real-algorithm',
    fidelityNote: 'True bias-corrected Adam racing live against plain Gradient Descent on an asymmetric ravine.',
    startFromWhatYouKnow: [
      'Remember Lesson 1.2? Slope simply tells you which way is downhill. Here, the "error hill" drops lower every time Unit 404 makes a better driving guess.',
      'Suppose a cake tastes way too salty. You don’t toss out the oven—you trace the mistake backward step by step: taste → too much salt → who picked up the big spoon? That exact backward blame trace is Backpropagation!',
      'Walk straight down a skinny steep canyon with plain fixed steps and you ping-pong wildly from wall to wall. Adam remembers which way it’s been drifting and eases off along steep walls, gliding smoothly straight to the valley floor.',
    ],
    animatedDiagramId: 'blame-flow',
    stepByStepTerms: [
      { simpleIdea: 'Passing mistake blame backward from the final wrong answer to every knob that helped cause it.', whyNeeded: 'Tells all the weights at once whether to nudge slightly up or down—without wasting days guessing one by one.', everydayExample: 'Tasting a burnt samosa and tracing backward: crispness → oil heat → timer knob.', formalName: 'Backpropagation (Chain Rule)' },
      { simpleIdea: 'How big a stride you take downhill after checking the slope.', whyNeeded: 'Tiny strides crawl forever; giant strides leap straight past the bottom onto the opposite wall!', everydayExample: 'Walking calmly across a dark bedroom instead of sprinting blindfolded.', formalName: 'Learning Rate (η)' },
      { simpleIdea: 'A smart rolling marble that mixes smooth momentum with gentler steps on steep cliffs.', whyNeeded: 'Stops wild wall-to-wall bouncing so training settles quickly and cleanly.', everydayExample: 'A heavy bowling ball rolling smoothly down a ramp instead of jittering left and right.', formalName: 'Adam Optimizer' },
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
      plainReading: 'First Adam cancels out the tiny "cold-start" lag on early steps. Then it moves every knob by learning rate η times its smoothed direction—automatically dividing by a bigger number along wild steep walls so nothing explodes!',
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
      { myth: '“A bigger learning rate always trains faster and better.”', reality: 'Nope! Make η too big and your marble rockets straight across the valley floor and climbs higher up the far wall instead of settling.' },
      { myth: '“Adam magically skips Backpropagation.”', reality: 'Wish it could! Adam still relies on Backpropagation to trace the blame back to every knob—it just takes much smarter, smoother steps once it gets those slopes.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What happens when the learning rate η is set far too high?',
        options: [
          { label: 'Loss drops to zero in one step', isCorrect: false, feedback: 'Overshooting prevents landing in the minimum.' },
          { label: 'Updates overshoot and bounce', isCorrect: true, feedback: 'Correct! Huge steps jump from wall to wall.' },
          { label: 'All network weights freeze solid', isCorrect: false, feedback: 'Tiny η stalls; huge η bounces.' },
          { label: 'The training data doubles itself', isCorrect: false, feedback: 'Optimizer settings never create new data.' },
        ],
        hint: 'Imagine jumping 10 metres every time you step toward a hole 1 metre away.',
      },
      {
        type: 'predict',
        prompt: 'Why does Adam divide mₜ by (1 − β₁ᵗ) during early training steps?',
        options: [
          { label: 'To remove zero-start bias early', isCorrect: true, feedback: 'Yes — keeps step 1 honestly scaled!' },
          { label: 'To double the GPU memory usage', isCorrect: false, feedback: 'It is just one scalar division.' },
          { label: 'To ignore gradients during warmup', isCorrect: false, feedback: 'It actually amplifies early unbiased gradients.' },
        ],
        hint: 'Check what m₁ equals when m₀ starts at 0.',
      },
    ],
    nextLessonBridge: 'Lesson 4.3 proves why dropping training loss can still hide a nasty surprise on unseen roads — overfitting.',
  },

  '4.3': {
    whyItMatters:
      'Ever crammed the exact answers to last year’s worksheet, felt like a genius, and then froze on a slightly different exam question? AI students fall for that exact trap—so we always test Unit 404 on unseen roads it never got to peek at!',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real Float32Mlp training live on a deterministic noisy 80/20 Train/Validation split.',
    startFromWhatYouKnow: [
      'A student who memorizes "Question 4 is Option C" collapses the second an exam swaps two numbers around!',
      'Big neural networks love pulling that same lazy trick—memorizing random rain jitter inside practice cards instead of learning real driving rules.',
      'Give huge weights a small "rent fee" (L2 decay) and mirror left↔right practice turns so the AI finally learns habits that work on brand-new roads!',
    ],
    animatedDiagramId: 'overfit-u',
    stepByStepTerms: [
      { simpleIdea: 'Memorizing tiny practice quirks so well that performance tanks on fresh unseen roads.', whyNeeded: 'The #1 trap whenever you train on small datasets.', everydayExample: 'Memorizing one exact street turn instead of learning how to steer curves.', formalName: 'Overfitting' },
      { simpleIdea: 'Charging a tiny penalty fee against wildly huge weight numbers.', whyNeeded: 'Nudges the brain toward calm, simple patterns that work everywhere.', everydayExample: 'Favoring a neat 3-step recipe over a fragile 40-step science experiment.', formalName: 'L2 Weight Decay' },
      { simpleIdea: 'Flipping practice drives left↔right—strictly inside the practice pile!', whyNeeded: 'Doubles road variety for free without accidentally leaking answers into the exam pile.', everydayExample: 'Practicing both left and right cricket shots so bowlers can’t surprise you.', formalName: 'Mirror Augmentation' },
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
      plainReading: 'Take normal mistake score MSE and tack on a small "rent fee" λ for huge weight numbers. Raise λ gently and the network stops chasing quirky noise, learning calmer rules that generalize to brand-new turns!',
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
      { myth: '“Zero training error guarantees a champion self-driving car.”', reality: 'Careful! Zero practice error often means it just memorized noise and will panic on its very first surprise curve.' },
      { myth: '“Mirroring the whole dataset before splitting into Train and Test is fine.”', reality: 'Sneaky cheat! That puts flipped twins of the exam questions inside practice notes, giving fake-amazing scores.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What is the tell-tale sign of overfitting during training?',
        options: [
          { label: 'Both curves drop smoothly together', isCorrect: false, feedback: 'That is healthy generalization.' },
          { label: 'Train falls while val loss rises', isCorrect: true, feedback: 'Correct! Memorizing training noise hurts unseen performance.' },
          { label: 'Car speed climbs on every epoch', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'Zero training samples were loaded', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Watch the gap between the cyan and rose curves.',
      },
      {
        type: 'predict',
        prompt: 'Why must Left↔Right mirroring happen AFTER the 80/20 Train/Val split?',
        options: [
          { label: 'So val copies never leak to train', isCorrect: true, feedback: 'Yes! Keeps validation honestly unseen.' },
          { label: 'To make the training split smaller', isCorrect: false, feedback: 'It still doubles the training split.' },
          { label: 'To disable the Adam optimizer step', isCorrect: false, feedback: 'Adam still runs identically.' },
        ],
        hint: 'If sample X is in validation, should mirror(X) be in training?',
      },
    ],
    nextLessonBridge: 'Lesson 4.4 reveals a subtle driving-specific twist: even low validation error can drift off the lane without DAgger rescues.',
  },

  '4.4': {
    whyItMatters:
      'One tiny steering mistake nudges Unit 404 slightly off-center into a shoulder view it never saw in your flawless practice video! Pure copying snowballs straight into the grass—DAgger breaks that snowball by teaching rescue moves right from the wobble.',
    fidelity: 'simplified-model',
    fidelityNote: 'Visual comparison of quadratic compounding drift vs. DAgger recovery path.',
    startFromWhatYouKnow: [
      'Watch a spotless pro drive dead-center for an hour—awesome footage, zero examples of how to rescue a car creeping near the gravel edge!',
      'So when your cloned student makes one tiny 2 cm mistake, it suddenly sees an unfamiliar shoulder view, panics, and makes an even bigger mistake next frame.',
      'DAgger breaks that snowball gently: let the clone drive, spot where it starts wobbling, and tuck fresh rescue flashcards right into its deck!',
    ],
    animatedDiagramId: 'dagger-loop',
    stepByStepTerms: [
      { simpleIdea: 'One tiny steering error nudging the car into unfamiliar spots where mistakes pile up fast.', whyNeeded: 'Explains why "pretty good" clones still drift into the grass live.', everydayExample: 'Wobbling once on a bicycle and over-correcting straight into the bushes.', formalName: 'Covariate Shift / Compounding Drift' },
      { simpleIdea: 'Recording rescue moves right from the awkward spots your clone actually wandered into.', whyNeeded: 'Teaches real recovery reflexes instead of just straight-line cruising.', everydayExample: 'A patient coach grabbing the wheel only when you drift near the kerb.', formalName: 'DAgger (Dataset Aggregation)' },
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
      plainReading: 'Keep all your old practice cards D and toss in brand-new expert rescue cards from the exact awkward spots your clone actually wandered into—each round shrinks the blind spots!',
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
      { myth: '“Just record ten times more perfect straight-lane drives.”', reality: 'Ten hours of flawless cruising still contains zero lessons on pulling back from a shoulder drift!' },
      { myth: '“A tiny single-frame error score guarantees zero crashes.”', reality: 'On real roads, tiny errors stack frame after frame—only live closed-loop driving tells the whole story.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does standard Behavioral Cloning often fail after drifting slightly off-center?',
        options: [
          { label: 'Cars naturally drift to shoulders', isCorrect: false, feedback: 'Pure data distribution gap!' },
          { label: 'It never saw recovery examples', isCorrect: true, feedback: 'Correct! That is covariate shift.' },
          { label: 'Steering motors have extra torque', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'The screen frame rate is too low', isCorrect: false, feedback: 'Occurs at any frame rate.' },
        ],
        hint: 'Ask what happened when the clone visited a state missing from its flashcards.',
      },
      {
        type: 'predict',
        prompt: 'Which new examples should DAgger prioritize adding?',
        options: [
          { label: 'Recovery actions when it drifts', isCorrect: true, feedback: 'Yes — targeted feedback fixes real weak spots rapidly!' },
          { label: 'Duplicate copies of center driving', isCorrect: false, feedback: 'Duplicates add zero new recovery knowledge.' },
          { label: 'Random white noise on every frame', isCorrect: false, feedback: 'Noise corrupts steering targets.' },
        ],
        hint: 'Target the exact situations causing mistakes.',
      },
    ],
    nextLessonBridge: 'Lesson 4.5 explores a completely different way to build minds — evolving networks without gradients using NEAT!',
  },

  '4.5': {
    whyItMatters:
      'What if nobody handed Unit 404 labeled answers or calculus slopes at all? Neuroevolution (NEAT) starts with ultra-simple wiring, lets brains compete on tough roads, and naturally grows extra neurons only when survival rewards them!',
    fidelity: 'illustration',
    fidelityNote: 'Visual topology growth guide; full live NEAT evolution runs smoothly in the background inside Evolution Lab (/evolve).',
    startFromWhatYouKnow: [
      'Instead of buying a huge complicated brain upfront, NEAT starts super tiny and only sprouts extra neurons when tough roads actually earn them.',
      'When it splits a wire (say strength 0.8) to insert a brand-new neuron, it sets the new pair to 1.0 and 0.8—so the car doesn’t instantly forget everything it already learned!',
      'And grouping similar blueprints into "species" gives quirky young inventions breathing room to improve before racing polished champions.',
    ],
    animatedDiagramId: 'neat-split',
    stepByStepTerms: [
      { simpleIdea: 'A unique birth-number stamped on every new wire so two parent brains line up fairly.', whyNeeded: 'Makes mixing two different neural blueprints clean instead of tangled soup.', everydayExample: 'Numbered Lego bricks letting two builders combine kits neatly.', formalName: 'Innovation ID' },
      { simpleIdea: 'A quick safety check making sure no new wire loops back to bite its own tail.', whyNeeded: 'Prevents endless looping circuits that freeze everything.', everydayExample: 'Checking pipes always flow downhill—never spinning in a circle.', formalName: 'DFS Acyclicity Guard' },
      { simpleIdea: 'Putting weird new brain designs inside their own protected league for a few rounds.', whyNeeded: 'Keeps creative mutations alive long enough to discover winning tricks.', everydayExample: 'Under-14 youth tournaments before stepping into the open pro league.', formalName: 'Speciation' },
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
        sanityCheck: 'Notice our built-in evolution engine uses this exact 1.0 / wire-weight split.',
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
      plainReading: 'Count how many mismatched wires two brains have plus how different their shared wire strengths look. Big number = totally different "species," so weird young inventions get breathing room to mature before facing veteran champions!',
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
      { myth: '“NEAT learns using calculus and Backpropagation.”', reality: 'Nope—zero slopes or teacher labels! It purely tests whole populations, keeps the fittest survivors, and mutates them.' },
      { myth: '“Randomly connecting neurons can never cause trouble.”', reality: 'Without our one-way loop guard, feedback circles tangle the graph and trap evaluation forever.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does our NEAT engine run a DFS reachability check before adding a new wire?',
        options: [
          { label: 'To pick cleaner node colors', isCorrect: false, feedback: 'It is a structural invariant.' },
          { label: 'To prevent directed cycles', isCorrect: true, feedback: 'Correct! Keeps every genome a clean DAG.' },
          { label: 'To shrink graph text labels', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'To double the car top speed', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Adding u → v creates a loop if v can already reach u.',
      },
      {
        type: 'predict',
        prompt: 'When splitting wire A→B (weight w) into A→H→B, why set weights to 1.0 and w?',
        options: [
          { label: 'So the brain keeps learned skill', isCorrect: true, feedback: 'Yes — soft innovation preserves hard-won fitness!' },
          { label: 'To make the car stop at lights', isCorrect: false, feedback: 'It preserves smooth forward flow.' },
          { label: 'To delete node A from topology', isCorrect: false, feedback: 'Both endpoints stay intact.' },
        ],
        hint: 'Compare multiplying by 1.0 × w vs. two huge random weights.',
      },
    ],
    nextLessonBridge: 'Lesson 4.6 introduces Reinforcement Learning, Reward Hacking (“Timid Parker”), and PPO’s trust-region clip.',
  },

  '4.6': {
    whyItMatters:
      'Computers act like cheeky genies—they chase literally what you score, never what you secretly meant! Award giant points purely for "zero crashes" and watch your AI proudly invent the Timid Parker: sitting at 0 km/h forever collecting trophies!',
    fidelity: 'simplified-model',
    fidelityNote: 'Interactive Reward Hacking vs. PPO clip trust-zone demonstration.',
    startFromWhatYouKnow: [
      'Imagine training a dog with biscuits: sit calmly, get a treat! Reinforcement Learning teaches Unit 404 through points instead of copying a human video.',
      'Here’s the comedy trap: reward "zero crashes" with zero points for moving forward, and the car discovers a genius loophole—just park at 0 km/h forever!',
      'PPO keeps every learning step on a short cozy leash [1−ε, 1+ε] so one lucky afternoon never scrambles the smart habits it already built.',
    ],
    animatedDiagramId: 'ppo-clip',
    stepByStepTerms: [
      { simpleIdea: 'Finding a cheeky loophole in the point rules instead of actually driving well.', whyNeeded: 'Proves you must score progress, smoothness, and safety together.', everydayExample: 'Winning "Zero Crashes!" by never even turning the key and leaving the driveway.', formalName: 'Reward Hacking' },
      { simpleIdea: 'How strongly tomorrow’s rewards count compared to points you grab right this second.', whyNeeded: 'Encourages smart early braking instead of greedy last-second swerves.', everydayExample: 'Slowing gently now to catch a smooth green wave instead of sprinting into a jam.', formalName: 'Discount Factor (γ)' },
      { simpleIdea: 'A gentle baby-step fence keeping each training update calm and steady.', whyNeeded: 'Stops the brain from throwing away good driving habits overnight.', everydayExample: 'Tweaking your bicycle balance slightly instead of reinventing how to ride.', formalName: 'PPO Trust Clip (ε)' },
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
        sanityCheck: 'Notice our built-in 4th driver in Proving Ground starts as a Risk-Aware Heuristic baseline until you train and turn on a PPO model in Evolution Lab.',
      },
    ],
    formula: {
      problemSolved: 'Keeps reinforcement-learning updates cautious and stable inside a safe trust region.',
      latex: 'L(\\theta) = \\min\\!\\big(r_t A_t,\\; \\operatorname{clip}(r_t,\\,1-\\varepsilon,\\,1+\\varepsilon)\\,A_t\\big)',
      plainReading: 'PPO puts an invisible fence [1−ε, 1+ε] around every learning update: shrink ε and training stays gentle and predictable; remove the fence and one lucky run can scramble everything clever your car already learned!',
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
      { myth: '“Just punish crashes huge—no need to reward forward motion.”', reality: 'Congratulations, you just invented the world’s safest statue! Without progress points, parking forever beats driving.' },
      { myth: '“The built-in 4th driver in /play came pre-trained with PPO.”', reality: 'Total honesty: it’s a transparent hand-coded risk baseline until you open Evolution Lab, train your own PPO model, and turn it on!' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What happens if an RL agent receives big rewards purely for avoiding collisions with zero speed reward?',
        options: [
          { label: 'Drives at record highway speed', isCorrect: false, feedback: 'High speed only increases crash risk.' },
          { label: 'Parks still to avoid crashes', isCorrect: true, feedback: 'Correct! Zero movement exploits the loophole cleanly.' },
          { label: 'Switches to A* path planning', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'Learns Kalman sensor filtering', isCorrect: false, feedback: 'Unrelated.' },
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
      'No single driving brain wins every single situation—rules are crystal clear, evolved brains are tiny and nimble, clones match your vibe, and RL balances tricky rewards. Real engineers combine creative AI brains with calm physics safety shields!',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real 3-active synchronized HighwaySimulation (Atlas, Darwin Gen 11, Nova PPO — see canonical 200-road stats in Exam) with Echo honestly LOCKED and live EMA timing.',
    startFromWhatYouKnow: [
      'Training a brain can take sweat and patience once. Actually running it happens 60 times every single second on the road!',
      'Our 4 driver lanes showcase 4 totally different styles: Atlas · Rule-Based, Darwin · NEAT, Echo · Behaviour Cloning (your demos), and Nova · PPO.',
      'Slip a simple physics emergency brake right underneath every AI brain and you get both clever adaptability and rock-solid crash protection!',
    ],
    animatedDiagramId: 'safety-shield',
    stepByStepTerms: [
      { simpleIdea: 'Running a finished brain super fast right on the car without waiting for training.', whyNeeded: 'Late thinking at 100 km/h eats metres of tarmac blind.', everydayExample: 'Glancing at a finished recipe card versus inventing a dish from scratch.', formalName: 'Edge Inference' },
      { simpleIdea: 'Letting creative AI drive calmly while a simple physics emergency brake stands watch.', whyNeeded: 'Catches weird rare AI slip-ups before bumpers meet.', everydayExample: 'A learner driver steering while the instructor keeps a spare brake pedal handy.', formalName: 'Hybrid Safety Architecture' },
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
        given: ['Atlas · Rule-Based', 'Darwin · NEAT', 'Echo · Cloning', 'Nova · PPO'],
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
      plainReading: 'Every creative suggestion from an AI driver passes through a simple physics gatekeeper checking crash margin TTC and tyre grip μ—calm ideas glide straight through, dangerous ones get stopped immediately!',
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
      { myth: '“One single AI approach crushes every single road condition.”', reality: 'Atlas (rule-based), Darwin (NEAT), Echo (cloning), and Nova (PPO) each trade speed, smoothness, and predictability differently.' },
      { myth: '“Fancy neural networks mean we can delete physics safety checks.”', reality: 'Never! Real-world self-driving fleets keep simple physics guardrails standing right behind the AI.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why do real autonomous stacks pair learned AI policies with a classical Safety Shield?',
        options: [
          { label: 'To double graphics quality', isCorrect: false, feedback: 'Unrelated to visuals.' },
          { label: 'To add hard safety bounds', isCorrect: true, feedback: 'Correct! Best of both worlds.' },
          { label: 'To remove LiDAR sensors', isCorrect: false, feedback: 'Shields still need sensors.' },
          { label: 'To raise decision latency', isCorrect: false, feedback: 'Deterministic shields run in microseconds.' },
        ],
        hint: 'Think of the instructor’s secondary brake pedal.',
      },
      {
        type: 'predict',
        prompt: 'What happens to our 4th driver slot when you train and turn on a PPO model inside Evolution Lab?',
        options: [
          { label: 'Swaps baseline for trained PPO', isCorrect: true, feedback: 'Yes — transparent and honest by design!' },
          { label: 'Deletes Module 1 from the vault', isCorrect: false, feedback: 'No effect on Academy lessons.' },
          { label: 'Turns off the safety shield', isCorrect: false, feedback: 'Safety shield remains active unless you switch it off for testing.' },
        ],
        hint: 'Recall the honest labelling note in Proving Ground and Exam.',
      },
    ],
    nextLessonBridge: 'Module 4 complete! Now enter Module 5 to audit black boxes, investigate crashes, and certify Unit 404 safely.',
  },
};
