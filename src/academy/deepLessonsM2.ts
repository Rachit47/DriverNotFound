import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M2: Record<string, DeepLessonContent> = {
  '2.1': {
    whyItMatters:
      '“Nothing detected” is NOT the same as “empty road.” Tall city buses block light beams completely, hiding scooters and pedestrians inside dark blind-spot shadows.',
    fidelity: 'real-physics',
    fidelityNote: 'Geometric ray-casting occlusion wedges behind tall vehicles computed live.',
    startFromWhatYouKnow: [
      'Shine a flashlight at a cardboard box — you cannot see anything standing in the dark shadow behind it.',
      'LiDAR and cameras work the same way. If a bus fills your view, you must assume someone might step out from its edge.',
      'Smart defensive drivers gently slow past blind corners instead of trusting empty silence.',
    ],
    animatedDiagramId: 'occlusion-cone',
    stepByStepTerms: [
      { simpleIdea: 'Hidden triangular zone behind a tall object where rays cannot reach.', whyNeeded: 'Forces cautious speed near stopped buses.', everydayExample: 'Not seeing a cyclist behind a parked delivery van.', formalName: 'Occlusion Shadow Cone' },
      { simpleIdea: 'Sensor firing invisible radio waves that bounce through rain and fog.', whyNeeded: 'Measures closing speed directly via Doppler shift.', everydayExample: 'Weather radar tracking monsoon clouds miles away.', formalName: 'Millimetre-Wave Radar' },
      { simpleIdea: 'Spinning laser beam measuring 3D distance to nearby surfaces.', whyNeeded: 'Gives razor-sharp shape and gap geometry.', everydayExample: 'A super-fast tape measure scanning the street 20 times a second.', formalName: 'LiDAR' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Blind-Corner Safe Speed',
        scenario: 'A scooter could step out from behind a bus only d = 14 m ahead on dry asphalt (μ = 0.85).',
        given: ['Visible edge distance d = 14 m', 'Grip μ = 0.85', 'g = 9.81 m/s²'],
        find: 'Fastest speed able to stop before the shadow edge.',
        steps: [
          { stepTitle: 'Solve braking formula for v', explanation: 'Invert d = v² / (2μg).', mathLatex: 'v_{\\text{safe}} = \\sqrt{2 \\times 0.85 \\times 9.81 \\times 14} \\approx 15.3\\text{ m/s}' },
          { stepTitle: 'Convert to km/h', explanation: 'Multiply by 3.6.', mathLatex: '15.3 \\times 3.6 \\approx 55\\text{ km/h}' },
        ],
        result: 'Cap speed near 55 km/h until you see cleanly past the bus.',
        sanityCheck: 'Even if the road looks empty, cruising at 90 km/h past a blind bus leaves zero chance to stop.',
      },
      {
        title: 'Example 2 · Heavy Monsoon Sensor Trade-Off',
        scenario: 'Rain drops scatter camera images and LiDAR beams, but radar wavelengths pass straight through.',
        given: ['Visibility low', 'Camera glare high', 'Radar active'],
        find: 'Best primary speed detector.',
        steps: [
          { stepTitle: 'Compare wavelengths', explanation: 'Millimetre waves are larger than tiny fog/rain droplets, reducing scatter.' },
        ],
        result: 'Radar preserves distance and closing-speed readings when light-based sensors blur.',
        sanityCheck: 'That is why cars combine cameras, LiDAR, AND radar instead of betting on just one sense.',
      },
    ],
    formula: {
      problemSolved: 'Sets an honest speed limit so stopping distance never exceeds what sensors can actually see.',
      latex: 'v_{\\text{safe}} = \\sqrt{2\\mu g\\,d_{\\text{blind}}} - \\mu g\\,t_{\\text{lat}}',
      plainReading: 'Safe speed equals the square root of twice grip, gravity, and visible shadow distance, trimmed for reaction delay.',
      symbols: [
        { symbolLatex: 'd_{\\text{blind}}', name: 'Distance to shadow edge', meaning: 'Metres until a hidden actor could step out.', unit: 'm', color: '#f43f5e' },
        { symbolLatex: '\\mu', name: 'Road grip', meaning: 'Lowers safe passing speed in rain.', unit: 'ratio', color: '#34d399' },
        { symbolLatex: 't_{\\text{lat}}', name: 'Latency', meaning: 'Delay before brakes clamp.', unit: 's', color: '#d98a4a' },
      ],
      assumptions: 'Worst-case actor can emerge from the exact shadow edge right ahead.',
      liveLinkNote: 'Slide the scooter directly into the dark wedge on the bench and flip sensor types to compare.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'sensorType', effect: 'Switches between LiDAR, Radar, and Camera trade-offs.' },
        { controlId: 'scooterOffset', effect: 'Slides the scooter in and out of the blind shadow.' },
        { controlId: 'busX', effect: 'Moves the tall bus along the lane.' },
      ],
      whatToWatch: 'Notice how quickly the dark wedge widens behind the bus.',
      takeaway: 'Treat unknown blind spots with cautious speed — silence does not prove emptiness.',
    },
    commonMistakes: [
      { myth: '“LiDAR sees cleanly through steel buses and walls.”', reality: 'Laser light bounces off the first solid surface it hits.' },
      { myth: '“One sensor type is enough for all Indian weather.”', reality: 'Each sensor has unique blind spots; mixing them builds resilience.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Which sensor measures target speed directly via Doppler waves even through heavy rain?',
        options: [
          { label: 'Visible-light Camera', isCorrect: false, feedback: 'Cameras lose contrast rapidly in rain and fog.' },
          { label: 'Millimetre-wave Radar', isCorrect: true, feedback: 'Correct! Radar penetrates spray well and measures velocity directly.' },
          { label: 'Horn', isCorrect: false, feedback: 'Not a perception sensor.' },
          { label: 'Wheel encoder', isCorrect: false, feedback: 'Wheel encoders only measure your own wheel rotation.' },
        ],
        hint: 'Think of how air-traffic controllers see planes through clouds.',
      },
      {
        type: 'predict',
        prompt: 'If a tall bus blocks your view of the left lane ahead, what should a careful car do?',
        options: [
          { label: 'Speed up to pass the bus quickly', isCorrect: false, feedback: 'Speeding up destroys stopping margin if someone steps out.' },
          { label: 'Ease speed down until visible clearance covers stopping distance', isCorrect: true, feedback: 'Exactly right — defensive speed caps handle hidden actors.' },
          { label: 'Ignore the lane because nothing was detected', isCorrect: false, feedback: 'Occlusion means unseen, not empty.' },
        ],
        hint: 'Compare stopping distance with visible distance.',
      },
    ],
    nextLessonBridge: 'Even visible objects arrive wrapped in noisy fog jitter — Lesson 2.2 shows how sensor errors pile into a Gaussian Bell Curve.',
  },

  '2.2': {
    whyItMatters:
      'Sensors never hand Unit 404 a clean exact number like “30.00 m.” December fog shakes readings by ±2 metres and drops frames completely — causing phantom braking if ignored.',
    fidelity: 'simplified-model',
    fidelityNote: 'Live Gaussian noise histogram and pipeline latency ghost offset.',
    startFromWhatYouKnow: [
      'Measure a table five times quickly with a shaky ruler: you get 119, 120, 121, 120, 119 cm — clustered around the truth.',
      'Most real sensor errors pile up symmetrically in a bell curve (68% inside 1 standard deviation, 95% inside 2).',
      'On top of jitter, computer lag shifts your whole reading behind where the car truly is right now.',
    ],
    animatedDiagramId: 'kalman-merge',
    stepByStepTerms: [
      { simpleIdea: 'How wide and shaky the bell curve spreads.', whyNeeded: 'Tells filters how much to distrust noisy sensors.', everydayExample: 'Clear daylight (tight) vs. thick fog (wide).', formalName: 'Standard Deviation (σ)' },
      { simpleIdea: 'Percentage of frames where a sensor simply misses an object.', whyNeeded: 'Stops one blank frame from deleting a truck from memory.', everydayExample: 'Blinking during a raindrop splash.', formalName: 'Dropout Rate' },
      { simpleIdea: 'Gap between when reality happened and when the car finishes reading it.', whyNeeded: 'High speed turns tiny ms lags into metres of blind travel.', everydayExample: 'A video call delayed by half a second.', formalName: 'Pipeline Latency' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Reading the 68–95–99.7 Rule',
        scenario: 'A fog-blurred radar measures a truck truly at 40 m with jitter σ = 1.5 m.',
        given: ['True range = 40 m', 'Noise σ = 1.5 m'],
        find: 'Where 95% of readings land.',
        steps: [
          { stepTitle: 'Compute ±2σ band', explanation: 'Two standard deviations cover ~95% of readings.', mathLatex: '40 \\pm (2 \\times 1.5) = [37\\text{ m},\\; 43\\text{ m}]' },
        ],
        result: '95% of noisy pings scatter between 37 m and 43 m.',
        sanityCheck: 'Seeing one reading jump from 41 m to 38 m does not mean the truck lunged 3 metres backward!',
      },
      {
        title: 'Example 2 · Blind Metres From Lag',
        scenario: 'Unit 404 cruises at 108 km/h (30 m/s) with 200 ms sensor lag.',
        given: ['v = 30 m/s', 'Latency = 0.20 s'],
        find: 'Ghost lag distance.',
        steps: [
          { stepTitle: 'Multiply speed × lag', explanation: 'Distance moved before the image finishes processing.', mathLatex: 'd_{\\text{lag}} = 30 \\times 0.20 = 6.0\\text{ m}' },
        ],
        result: 'Every measurement arrives 6 metres stale.',
        sanityCheck: 'At highway speed, even a quick camera delay equals an entire SUV length.',
      },
    ],
    formula: {
      problemSolved: 'Describes how likely a noisy reading lands at any offset around the true distance.',
      latex: 'p(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}}\\exp\\!\\left(-\\frac{(x - \\mu)^2}{2\\sigma^2}\\right)',
      plainReading: 'Probability peaks at the true center and fades quickly into thin tails controlled by spread σ.',
      symbols: [
        { symbolLatex: '\\mu', name: 'True center (mean)', meaning: 'Average value readings cluster around.', unit: 'm', color: '#34d399' },
        { symbolLatex: '\\sigma', name: 'Spread (std dev)', meaning: 'Bigger σ means fuzzier, noisier sensor.', unit: 'm', color: '#f59e0b' },
        { symbolLatex: 'x', name: 'Measured reading', meaning: 'Single noisy echo arriving this frame.', unit: 'm', color: '#38bdf8' },
      ],
      assumptions: 'Independent symmetric noise without systematic calibration bias.',
      liveLinkNote: 'Raise σ ≥ 2.0 m on the bench to watch the histogram flatten out dramatically.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'noiseStd', effect: 'Widens or narrows the live Gaussian bell curve.' },
        { controlId: 'dropoutPct', effect: 'Randomly drops sensor echoes like thick fog.' },
        { controlId: 'latencyMs', effect: 'Separates the stale ghost box from true position.' },
      ],
      whatToWatch: 'Compare raw scattered pings against the smooth true position.',
      takeaway: 'Never slam brakes off a single jittery reading — model uncertainty properly.',
    },
    commonMistakes: [
      { myth: '“A wider bell curve means a broken sensor.”', reality: 'Weather naturally widens σ; good filters simply adapt how strongly they trust it.' },
      { myth: '“One blank frame means the truck vanished.”', reality: 'Sensors drop frames constantly — trackers bridge brief gaps.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'At 108 km/h (30 m/s), how far does Unit 404 travel blind during a 200 ms sensor lag?',
        options: [
          { label: '0.6 m', isCorrect: false, feedback: 'Check the decimal: 30 × 0.2 = 6.0 m.' },
          { label: '2.0 m', isCorrect: false, feedback: '2.0 m would be at 10 m/s (36 km/h).' },
          { label: '6.0 m', isCorrect: true, feedback: 'Correct! That is more than a full sedan length stale.' },
          { label: '18.0 m', isCorrect: false, feedback: '18 m would require 600 ms latency.' },
        ],
        hint: 'Convert 200 ms to 0.20 seconds and multiply by 30 m/s.',
      },
      {
        type: 'predict',
        prompt: 'About what fraction of Gaussian readings fall inside ±2σ of the true position?',
        options: [
          { label: '50%', isCorrect: false, feedback: 'Even ±1σ already holds about 68%.' },
          { label: '95%', isCorrect: true, feedback: 'Yes — the classic 68–95–99.7% rule!' },
          { label: '100% exactly', isCorrect: false, feedback: 'Rare outliers still appear in the outer 5% tails.' },
        ],
        hint: 'Remember the 68 – 95 – 99.7 rule.',
      },
    ],
    nextLessonBridge: 'Lesson 2.3 maps messy laser hits onto a grid so Unit 404 spots unknown bricks and barricades without needing labels.',
  },

  '2.3': {
    whyItMatters:
      'A camera trained only to recognize “cars” and “people” can drive straight into an overturned barricade or brick pile. Occupancy grids map ANY obstacle simply by tracking empty vs. blocked squares.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real interactive Bayesian log-odds grid updated on click/tap.',
    startFromWhatYouKnow: [
      'Imagine laying clear graph paper over the road ahead and shading squares darker each time a laser bounces off them.',
      'One noisy hit barely tints a square. Repeated hits darken it cleanly into high certainty.',
      'Storing scores as “log-odds” lets robots add confidence with fast addition instead of messy multiplication.',
    ],
    animatedDiagramId: 'log-odds-grid',
    stepByStepTerms: [
      { simpleIdea: 'Dividing the road into small squares that each remember “empty or blocked.”', whyNeeded: 'Detects weird unlabelled Indian road debris.', everydayExample: 'Minesweeper grid tracking where obstacles sit.', formalName: 'Occupancy Grid' },
      { simpleIdea: 'A handy score scale turning probability updates into simple addition.', whyNeeded: 'Super fast at 60 frames per second.', everydayExample: 'Adding +1 point each time a witness confirms an obstacle.', formalName: 'Log-Odds' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Repeated Laser Hits Build Certainty',
        scenario: 'Square starts unknown (l = 0, probability 50%). Each hit adds Δl = +0.9.',
        given: ['Start l = 0', 'Hit update Δl = +0.9', '3 hits in a row'],
        find: 'New log-odds and probability.',
        steps: [
          { stepTitle: 'Add updates', explanation: 'Simple addition!', mathLatex: 'l_3 = 0 + 0.9 + 0.9 + 0.9 = 2.7' },
          { stepTitle: 'Convert back to probability', explanation: 'Plug into sigmoid.', mathLatex: 'p = \\frac{1}{1 + e^{-2.7}} \\approx 93.7\\%' },
        ],
        result: 'Three consistent pings lock certainty at ~94% blocked.',
        sanityCheck: 'One stray raindrop ping (+0.9) only nudges probability to ~71%, easily cleared by later empty rays.',
      },
      {
        title: 'Example 2 · Clearing a Ghost',
        scenario: 'An empty laser ray passes straight through that cell (Δl = −0.9).',
        given: ['Previous l = 0.9', 'Clear update = −0.9'],
        find: 'Updated belief.',
        steps: [
          { stepTitle: 'Add negative evidence', explanation: 'Cancels the false echo.', mathLatex: 'l = 0.9 - 0.9 = 0 \\Rightarrow 50\\%' },
        ],
        result: 'Back to neutral uncertain state — no permanent ghost wall!',
        sanityCheck: 'Moving vehicles cleanly erase their old footprints as they pull forward.',
      },
    ],
    formula: {
      problemSolved: 'Combines noisy repeated laser hits into stable map probabilities at high frame rates.',
      latex: 'l_t(m) = l_{t-1}(m) + \\log\\frac{p}{1-p} \\qquad p = \\frac{1}{1 + e^{-l}}',
      plainReading: 'New cell belief equals old belief plus hit confidence, converted back to a percentage with the smooth S-curve.',
      symbols: [
        { symbolLatex: 'l_t(m)', name: 'Log-odds score', meaning: '0 = unknown, positive = blocked, negative = free.', unit: 'ratio', color: '#38bdf8' },
        { symbolLatex: 'l_{t-1}(m)', name: 'Previous belief', meaning: 'Cell log-odds stored from the prior laser scan.', unit: 'ratio', color: '#a78bfa' },
        { symbolLatex: 'p', name: 'Blocked probability', meaning: 'Chance the square contains something solid.', unit: 'ratio (0..1)', color: '#34d399' },
        { symbolLatex: 'e', name: 'Euler’s constant', meaning: 'Base of the natural logarithm (~2.718) mapping log-odds back to probability.', unit: 'ratio', color: '#b6c2d4' },
      ],
      assumptions: 'Cell measurements treated independently across consecutive scans.',
      liveLinkNote: 'Tap directly on the grid canvas to paint debris cells and see confidence climb.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'hitStrength', effect: 'Adjusts how fast each hit darkens a cell.' },
        { controlId: 'clearGrid', effect: 'Flips to 1 to wipe and reset the map.' },
      ],
      whatToWatch: 'Watch clicked cells brighten toward amber/rose as confidence climbs.',
      takeaway: 'Log-odds grids stay safe around unlabelled obstacles that classifiers miss.',
    },
    commonMistakes: [
      { myth: '“A self-driving car needs a name label for every hazard.”', reality: 'Geometry matters more — unknown bricks still block the path.' },
      { myth: '“Probabilities just get added directly.”', reality: 'Raw probability addition can pass 100%; log-odds stays neatly bounded.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why do autonomous stacks store occupancy beliefs as log-odds instead of raw probabilities?',
        options: [
          { label: 'Prettier colors', isCorrect: false, feedback: 'Color maps work on any scale.' },
          { label: 'Slow multiplication turns into fast addition', isCorrect: true, feedback: 'Correct! Simple addition keeps 60 Hz mapping fast and stable.' },
          { label: 'Only works in fog', isCorrect: false, feedback: 'Works in every weather condition.' },
          { label: 'Removes the need for sensors', isCorrect: false, feedback: 'Sensors still feed every update.' },
        ],
        hint: 'Remember log(a × b) = log(a) + log(b).',
      },
      {
        type: 'predict',
        prompt: 'What probability does a log-odds value of l = 0 represent?',
        options: [
          { label: '0% (definitely empty)', isCorrect: false, feedback: 'Definitely empty needs a large negative number.' },
          { label: '50% (completely unknown)', isCorrect: true, feedback: 'Yes! 1 / (1 + e⁰) = 1 / 2 = 0.50.' },
          { label: '100% (definitely blocked)', isCorrect: false, feedback: 'Definitely blocked needs a large positive number.' },
        ],
        hint: 'Substitute l = 0 into 1 / (1 + e⁻ˡ).',
      },
    ],
    nextLessonBridge: 'Next, Lesson 2.4 introduces the legendary Kalman Filter — turning wild stormy radar pings into calm locks.',
  },

  '2.4': {
    whyItMatters:
      'Raw sensor pings jump frantically left and right in rain. Steer directly off them and the wheel shakes non-stop. The Kalman Filter blends physics predictions with noisy readings optimally.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real recursive 1D/2D Kalman predictor-corrector running live behind the split curtain.',
    startFromWhatYouKnow: [
      'If a friend walks smoothly across a room and flickers briefly in dim light, your brain smoothly guesses where they are — ignoring tiny flickers.',
      'The Kalman Filter computes one clever dial called Kalman Gain (K): how much to trust the new reading versus your smooth physics guess.',
      'Heavy rain increases noise R, automatically dropping K so calm motion physics leads.',
    ],
    animatedDiagramId: 'kalman-merge',
    stepByStepTerms: [
      { simpleIdea: 'Using last moment’s speed to guess where a vehicle moves next.', whyNeeded: 'Bridges shaky pings and short dropouts.', everydayExample: 'Expecting a highway car going 80 km/h to keep rolling forward smoothly.', formalName: 'Predict Step' },
      { simpleIdea: 'Optimal trust weight between 0 (trust physics) and 1 (trust new reading).', whyNeeded: 'Adapts automatically to clear vs. stormy weather.', everydayExample: 'Ignoring a crazy outlier ping during a lightning flash.', formalName: 'Kalman Gain (K)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Clear Day vs. Monsoon Rain Gain',
        scenario: 'Prediction uncertainty P = 1.0. Compare clear radar (R = 0.25) vs. heavy rain (R = 4.0).',
        given: ['P = 1.0', 'Clear R = 0.25', 'Rain R = 4.0'],
        find: 'Kalman Gain K in both conditions.',
        steps: [
          { stepTitle: 'Clear day', explanation: 'Low R makes K large.', mathLatex: 'K_{\\text{clear}} = \\frac{1.0}{1.0 + 0.25} = 0.80' },
          { stepTitle: 'Heavy rain', explanation: 'High R slashes K sharply.', mathLatex: 'K_{\\text{rain}} = \\frac{1.0}{1.0 + 4.0} = 0.20' },
        ],
        result: 'In clear sun, trust sensor 80%. In monsoon noise, trust smooth physics 80%!',
        sanityCheck: 'Exactly how humans squint through rain and lean on expectation.',
      },
      {
        title: 'Example 2 · One Blending Step',
        scenario: 'Physics predicts x = 20 m. Noisy rain ping says z = 25 m. With K = 0.20:',
        given: ['Predicted = 20 m', 'Measured = 25 m', 'Gain K = 0.20'],
        find: 'Fused estimate.',
        steps: [
          { stepTitle: 'Blend innovation', explanation: 'Move only 20% of the way toward the jumpy reading.', mathLatex: '\\hat{x} = 20 + 0.20\\,(25 - 20) = 21\\text{ m}' },
        ],
        result: 'Calmly nudged to 21 m instead of leaping 5 metres to 25 m.',
        sanityCheck: 'Real tracks stay silky while still drifting toward genuine turns.',
      },
    ],
    formula: {
      problemSolved: 'Computes the exact best blend between physics prediction and noisy measurement.',
      latex: 'K = \\frac{P}{P + R} \\qquad \\hat{x} = x_{\\text{pred}} + K\\,(z - x_{\\text{pred}})',
      plainReading: 'Kalman gain is prediction uncertainty divided by total uncertainty; then nudge the guess by gain times surprise.',
      symbols: [
        { symbolLatex: 'K', name: 'Kalman gain', meaning: 'Trust slider from 0 (physics) to 1 (sensor).', unit: '0 to 1', color: '#34d399' },
        { symbolLatex: 'P', name: 'Prediction variance', meaning: 'How uncertain our physics forecast is.', unit: 'm²', color: '#38bdf8' },
        { symbolLatex: 'R', name: 'Sensor noise variance', meaning: 'How shaky readings are right now.', unit: 'm²', color: '#f59e0b' },
        { symbolLatex: 'z', name: 'Raw reading', meaning: 'Incoming sensor ping.', unit: 'm', color: '#fda4af' },
      ],
      assumptions: 'Linear motion model with zero-mean Gaussian noise.',
      liveLinkNote: 'Drag the split curtain directly across the canvas to compare raw storm noise vs. Kalman lock.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'splitPct', effect: 'Slides the comparison curtain across the highway.' },
        { controlId: 'measNoise', effect: 'Raises rain noise R to prove Kalman MSE stays far lower.' },
      ],
      whatToWatch: 'Compare raw MSE against Kalman MSE in the telemetry strip.',
      takeaway: 'Optimal weighting beats both raw sensors and blind guesswork.',
    },
    commonMistakes: [
      { myth: '“A Kalman filter ignores real lane changes.”', reality: 'Consistent shifts pull the estimate smoothly over just a few frames.' },
      { myth: '“High gain K is always better.”', reality: 'High K passes storm jitter straight into steering.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'When heavy rain makes sensor noise R very large, what happens to Kalman Gain K?',
        options: [
          { label: 'K climbs near 1 (trust raw pings)', isCorrect: false, feedback: 'Large R in the denominator makes K smaller.' },
          { label: 'K drops toward 0 (trust smooth physics)', isCorrect: true, feedback: 'Correct! It refuses to panic over noisy outliers.' },
          { label: 'K becomes negative', isCorrect: false, feedback: 'Variances are positive so K stays inside [0, 1].' },
          { label: 'Nothing changes', isCorrect: false, feedback: 'Adaptive gain is the heart of Kalman filtering.' },
        ],
        hint: 'Plug a huge R into K = P / (P + R).',
      },
      {
        type: 'predict',
        prompt: 'If physics predicts 50 m and a clear sensor measures 54 m with K = 0.75, what is the updated estimate?',
        options: [
          { label: '51 m', isCorrect: false, feedback: '51 m would correspond to K = 0.25.' },
          { label: '53 m', isCorrect: true, feedback: 'Yes! 50 + 0.75 × 4 = 53 m.' },
          { label: '54 m', isCorrect: false, feedback: 'That would ignore prediction completely (K = 1).' },
        ],
        hint: 'Take 75% of the 4 m difference and add to 50 m.',
      },
    ],
    nextLessonBridge: 'Lesson 2.5 merges TWO independent sensors together — camera plus radar — and bends Kalman filters smoothly around highway curves.',
  },

  '2.5': {
    whyItMatters:
      'Sun glare blinds cameras while rain hurts lasers. Fusing independent sensors shrinks uncertainty tighter than either sensor achieves alone.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Inverse-variance Gaussian sensor fusion ellipse updating live.',
    startFromWhatYouKnow: [
      'Two independent witnesses who agree slightly differently tell you more than either witness alone.',
      'The sharper sensor automatically earns higher weight (inverse of variance σ²).',
      'On bending curves, an Extended Kalman Filter (EKF) approximates the curve with a short straight tangent slope.',
    ],
    animatedDiagramId: 'kalman-merge',
    stepByStepTerms: [
      { simpleIdea: 'Combining camera and radar guesses weighted by sharpness.', whyNeeded: 'Always beats either sensor solo.', everydayExample: 'Checking both GPS and street signs together.', formalName: 'Inverse-Variance Fusion' },
      { simpleIdea: 'Local straight-line tangent slope of a curved function.', whyNeeded: 'Lets Kalman logic handle curved turns.', everydayExample: 'Zooming way in on a circle until it looks straight.', formalName: 'Jacobian (EKF)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Camera + Radar Combine Equally',
        scenario: 'Both camera and radar have σ = 1.0 m.',
        given: ['σ_cam = 1.0 m', 'σ_rad = 1.0 m'],
        find: 'Combined uncertainty σ_fused.',
        steps: [
          { stepTitle: 'Add inverse variances', explanation: 'Precisions add directly!', mathLatex: '\\frac{1}{\\sigma_{\\text{fused}}^2} = \\frac{1}{1^2} + \\frac{1}{1^2} = 2 \\Rightarrow \\sigma_{\\text{fused}} \\approx 0.71\\text{ m}' },
        ],
        result: 'Uncertainty shrinks by nearly 30% automatically.',
        sanityCheck: 'Two good independent rulers always average cleaner than one.',
      },
      {
        title: 'Example 2 · Sun Glare Blinds Camera',
        scenario: 'Camera widens to σ = 3.0 m while radar stays sharp at σ = 1.0 m.',
        given: ['σ_cam = 3.0 m (var 9)', 'σ_rad = 1.0 m (var 1)'],
        find: 'Relative weights.',
        steps: [
          { stepTitle: 'Inverse variance ratio', explanation: 'Radar carries 9× more weight than glared camera!', mathLatex: 'w_{\\text{rad}} = 1.0,\\quad w_{\\text{cam}} = \\frac{1}{9} \\approx 0.11' },
        ],
        result: 'Radar smoothly carries the estimate while camera recovers.',
        sanityCheck: 'Graceful degradation beats catastrophic failure.',
      },
    ],
    formula: {
      problemSolved: 'Combines two noisy independent sensors weighted by how sharp each sensor is.',
      latex: 'x_{\\text{fused}} = \\frac{x_1 / \\sigma_1^2 + x_2 / \\sigma_2^2}{1 / \\sigma_1^2 + 1 / \\sigma_2^2}',
      plainReading: 'Weighted average where each sensor gets votes proportional to one over its variance.',
      symbols: [
        { symbolLatex: '\\sigma_1', name: 'Camera spread', meaning: 'Gets huge during glare or fog.', unit: 'm', color: '#38bdf8' },
        { symbolLatex: '\\sigma_2', name: 'Radar spread', meaning: 'Stays tighter through rain.', unit: 'm', color: '#34d399' },
        { symbolLatex: 'x_{\\text{fused}}', name: 'Fused position', meaning: 'Combined best estimate.', unit: 'm', color: '#f5b982' },
      ],
      assumptions: 'Errors across both sensors are independent and unbiased.',
      liveLinkNote: 'Spike camera glare σ ≥ 2.8 on the bench and watch radar lock the ellipse.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'camSigma', effect: 'Simulates bright glare blinding the camera.' },
        { controlId: 'radarSigma', effect: 'Controls radar noise spread.' },
      ],
      whatToWatch: 'Compare fused σ against both individual sensor σ values.',
      takeaway: 'Independent fusion shrinks uncertainty below the best single sensor.',
    },
    commonMistakes: [
      { myth: '“Simple 50/50 average is always best.”', reality: 'Averaging a blind sensor equally with a sharp one pollutes the truth.' },
      { myth: '“Fusing two sensors cancels shared calibration bias.”', reality: 'If both share the same wrong mounting angle, bias remains.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Fusing a camera and radar with independent Gaussian noise produces:',
        options: [
          { label: 'Wider uncertainty', isCorrect: false, feedback: 'Adding independent info always narrows variance.' },
          { label: 'Smaller variance than either sensor alone', isCorrect: true, feedback: 'Correct! Precision adds directly.' },
          { label: 'Zero latency', isCorrect: false, feedback: 'Fusion still takes compute time.' },
          { label: 'Random drift', isCorrect: false, feedback: 'Fusion actually stabilizes tracking.' },
        ],
        hint: 'Add 1/σ₁² + 1/σ₂² — the total precision grows.',
      },
      {
        type: 'predict',
        prompt: 'If camera σ jumps 3× worse than radar, how much more weight does radar receive?',
        options: [
          { label: '3× more', isCorrect: false, feedback: 'Weight uses variance σ², not σ.' },
          { label: '9× more', isCorrect: true, feedback: 'Yes! Because 3² = 9.' },
          { label: 'Same weight', isCorrect: false, feedback: 'Weights adapt inversely to variance.' },
        ],
        hint: 'Remember variance is σ squared.',
      },
    ],
    nextLessonBridge: 'Inside GPS-dead tunnels even Kalman guesses can drift — Lesson 2.6 deploys 140 Particle Filter hypotheses.',
  },

  '2.6': {
    whyItMatters:
      'Inside long wet tunnels GPS vanishes. Counting wheel spins alone slowly drifts metres sideways until a landmark pillar flashes past and snaps position back.',
    fidelity: 'simplified-model',
    fidelityNote: '140-dot weighted particle cloud with drift spread and pillar landmark resampling.',
    startFromWhatYouKnow: [
      'Instead of placing all bets on one guessed location, scatter 140 candidate dots across where the car might be.',
      'Each dot drifts slightly as wheels slip inside the tunnel.',
      'The instant a tunnel pillar matches one area of dots, strong matches multiply and weak guesses vanish.',
    ],
    animatedDiagramId: 'particle-cloud',
    stepByStepTerms: [
      { simpleIdea: 'One candidate guess of where Unit 404 might be.', whyNeeded: 'Handles strange multi-spot uncertainty.', everydayExample: 'Dropping 100 pins on a map saying “maybe here.”', formalName: 'Particle Hypothesis' },
      { simpleIdea: 'Keeping matching pins and replacing poor guesses around them.', whyNeeded: 'Snaps the drifting cloud tight onto reality.', everydayExample: 'Spotting a metro pillar number and erasing wrong map guesses.', formalName: 'Resampling' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Tunnel Wheel Slip Drift',
        scenario: 'Wet tyres slip 1.2 m/s sideways inside a 10 s GPS-dead tunnel.',
        given: ['Drift rate = 1.2 m/s', 'Duration = 10 s'],
        find: 'Accumulated position error without landmarks.',
        steps: [
          { stepTitle: 'Accumulate drift', explanation: 'Odometry errors add up endlessly.', mathLatex: 'd_{\\text{err}} = 1.2 \\times 10 = 12\\text{ m}' },
        ],
        result: 'Pure odometry drifts 12 m off — over 3 full lanes into the wall!',
        sanityCheck: 'Even tiny wheel slip grows huge inside long dark tunnels.',
      },
      {
        title: 'Example 2 · Effective Sample Size',
        scenario: 'When 10 particles dominate weight (~0.10 each), ESS drops sharply.',
        given: ['10 dominant particles of weight 0.10'],
        find: 'ESS = 1 / Σw².',
        steps: [
          { stepTitle: 'Sum squared weights', explanation: '10 × 0.01 = 0.10.', mathLatex: '\\text{ESS} = \\frac{1}{0.10} = 10\\text{ effective dots}' },
        ],
        result: 'Only 10 useful guesses left — time to resample cleanly.',
        sanityCheck: 'Resampling keeps particles focused around reality instead of wasted in empty walls.',
      },
    ],
    formula: {
      problemSolved: 'Tracks position through non-Gaussian ambiguity and GPS outages using weighted hypotheses.',
      latex: 'w_i \\leftarrow w_i \\cdot p(z_t \\mid x_t^{(i)}) \\qquad \\text{ESS} = \\frac{1}{\\sum_i w_i^2}',
      plainReading: 'Multiply each dot’s weight by how well it explains the landmark; resample when too few dots carry most weight.',
      symbols: [
        { symbolLatex: 'w_i', name: 'Particle weight', meaning: 'How trustworthy hypothesis i is.', unit: 'ratio (0..1)', color: '#a78bfa' },
        { symbolLatex: 'p(z_t \\mid x_t^{(i)})', name: 'Measurement likelihood', meaning: 'How well landmark reading z matches particle i.', unit: 'ratio', color: '#38bdf8' },
        { symbolLatex: '\\text{ESS}', name: 'Effective samples', meaning: 'Rough count of healthy active hypotheses.', unit: 'ratio (dots)', color: '#34d399' },
      ],
      assumptions: 'Sufficient particle density covering true starting pose.',
      liveLinkNote: 'Raise wheel slip drift on the bench, then toggle Pillar Fix = 1 to collapse the cloud.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'slipDrift', effect: 'Widens particle spread simulating wet tunnel wheel slip.' },
        { controlId: 'beaconPulse', effect: 'Simulates passing a known tunnel landmark pillar.' },
      ],
      whatToWatch: 'Watch the 140 dots fan outward during slip and snap tight on pillar lock.',
      takeaway: 'Multiple hypotheses survive messy dead-reckoning errors cleanly.',
    },
    commonMistakes: [
      { myth: '“Wheel counters never drift.”', reality: 'Every tiny slip or tyre-pressure shift integrates forever without external fixes.' },
      { myth: '“More particles is free.”', reality: 'Compute grows linearly with particle count.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does pure wheel-encoder odometry fail inside long wet tunnels?',
        options: [
          { label: 'Errors accumulate forever without external GPS or landmarks', isCorrect: true, feedback: 'Correct! Tiny drifts compound into multi-lane errors.' },
          { label: 'Sound echoes break wheels', isCorrect: false, feedback: 'Acoustic echo does not move tyres.' },
          { label: 'Headlights overheat', isCorrect: false, feedback: 'Unrelated to odometry.' },
          { label: 'Time bends', isCorrect: false, feedback: 'Pure geometry and slip!' },
        ],
        hint: 'Ask what corrects a small error when GPS disappears.',
      },
      {
        type: 'predict',
        prompt: 'When a tunnel pillar landmark is detected matching only 5% of the cloud, what should happen?',
        options: [
          { label: 'Keep all dots spread evenly forever', isCorrect: false, feedback: 'Wastes compute on impossible positions.' },
          { label: 'Boost matching dot weights and resample around the landmark', isCorrect: true, feedback: 'Yes — snaps confidence tightly onto reality!' },
          { label: 'Delete every particle', isCorrect: false, feedback: 'Deleting all dots loses the track completely.' },
        ],
        hint: 'Weights reward hypotheses consistent with the landmark.',
      },
    ],
    nextLessonBridge: 'Lesson 2.7 wraps up Perception by keeping crossing scooter IDs separate and rolling 1.5 s future ghost footprints.',
  },

  '2.7': {
    whyItMatters:
      'When two scooters cross paths closely at a junction, swapping their tracking IDs makes velocity jump wildly and erases collision warnings.',
    fidelity: 'simplified-model',
    fidelityNote: 'Elliptical Mahalanobis gating visualization with adjustable 1.5 s ghost horizon.',
    startFromWhatYouKnow: [
      'A straight tape measure ignores uncertainty. A fuzzy track deserves a wider acceptance oval than a razor-sharp track.',
      'Mahalanobis distance measures how many “standard deviations away” a ping lands, scaled by the oval shape.',
      'Stable IDs let Unit 404 roll smooth 1.5-second future ghosts to foresee crossing conflicts early.',
    ],
    animatedDiagramId: 'mahalanobis-gate',
    stepByStepTerms: [
      { simpleIdea: 'Statistical oval deciding whether a new blip belongs to an existing car.', whyNeeded: 'Stops crossing vehicles from stealing IDs.', everydayExample: 'Checking if a ping falls inside a reasonable jump area.', formalName: 'Mahalanobis Gate' },
      { simpleIdea: 'Faint preview silhouette drawn 1.5 s ahead along a neighbor’s current motion.', whyNeeded: 'Reveals upcoming conflicts before bumpers meet.', everydayExample: 'Looking where a runner will be when you throw a ball.', formalName: 'Future Ghost Horizon' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Scaling Distance by Uncertainty',
        scenario: 'Blip sits 2 m off. Compare sharp track (σ = 0.5 m) vs. fuzzy fog track (σ = 2.0 m).',
        given: ['Offset = 2 m', 'Sharp σ = 0.5 m', 'Fuzzy σ = 2.0 m'],
        find: 'Normalized Mahalanobis distance.',
        steps: [
          { stepTitle: 'Sharp track', explanation: 'Divide by σ.', mathLatex: 'd_M = \\frac{2}{0.5} = 4.0\\sigma' },
          { stepTitle: 'Fuzzy track', explanation: 'Same 2 m is only 1σ away.', mathLatex: 'd_M = \\frac{2}{2.0} = 1.0\\sigma' },
        ],
        result: 'The gate rejects the blip on the sharp track (likely a new object) but accepts it in heavy fog.',
        sanityCheck: 'Uncertainty-aware gates stay calm in storms without merging separate cars in sunlight.',
      },
      {
        title: 'Example 2 · 1.5 s Crossing Ghost',
        scenario: 'A scooter cuts diagonally at 8 m/s.',
        given: ['v = 8 m/s', 'Horizon = 1.5 s'],
        find: 'Projected forward travel.',
        steps: [
          { stepTitle: 'Multiply velocity × horizon', explanation: 'Linear constant-velocity forecast.', mathLatex: 'd_{\\text{ghost}} = 8 \\times 1.5 = 12\\text{ m}' },
        ],
        result: 'Unit 404 flags a conflict 12 m ahead before the scooter even enters the lane.',
        sanityCheck: 'Forecasting gives gentle braking plenty of room instead of panic swerving.',
      },
    ],
    formula: {
      problemSolved: 'Associates noisy detections cleanly to moving tracks using uncertainty-scaled distance.',
      latex: 'd_M = \\sqrt{(z - \\hat{x})^\\top S^{-1} (z - \\hat{x})} \\le \\chi_{\\text{gate}}',
      plainReading: 'Measure the gap between ping and predicted track, scaled down along directions where uncertainty S is wide.',
      symbols: [
        { symbolLatex: 'd_M', name: 'Mahalanobis distance', meaning: 'Gap measured in uncertainty units (σ).', unit: 'σ', color: '#38bdf8' },
        { symbolLatex: 'S', name: 'Innovation covariance', meaning: 'Shape and tilt of the uncertainty oval.', unit: 'm²', color: '#f59e0b' },
        { symbolLatex: '\\chi_{\\text{gate}}', name: 'Gate threshold', meaning: 'Max allowed σ distance to keep the same ID.', unit: 'σ', color: '#34d399' },
      ],
      assumptions: 'Short horizon constant-velocity motion between scans.',
      liveLinkNote: 'Extend Ghost Horizon ≥ 2.0 s on the bench to see crossing conflict zones light up earlier.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'gateRadius', effect: 'Tightens or widens the statistical gating oval.' },
        { controlId: 'horizon', effect: 'Projects neighbor ghost paths farther into the future.' },
      ],
      whatToWatch: 'Watch how tight gates reject outliers while longer ghosts spot merges early.',
      takeaway: 'Clean tracking + forecasting powers safe, calm path planning.',
    },
    commonMistakes: [
      { myth: '“Nearest-neighbor pixel distance never swaps IDs.”', reality: 'Crossing scooters easily steal IDs when noise overlaps.' },
      { myth: '“Longer ghost horizons are always accurate.”', reality: 'Beyond ~2 seconds, drivers can brake or turn unpredictably.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why do autonomous trackers project 1.5 s future ghost paths for neighboring vehicles?',
        options: [
          { label: 'Pure decoration', isCorrect: false, feedback: 'Ghosts directly feed collision checks.' },
          { label: 'To spot upcoming crossing conflicts early', isCorrect: true, feedback: 'Correct! Early warning allows smooth braking instead of panic swerving.' },
          { label: 'To hide slow cars', isCorrect: false, feedback: 'All tracked solid objects remain visible.' },
          { label: 'To save screen battery', isCorrect: false, feedback: 'Forecasting is a safety feature.' },
        ],
        hint: 'Think of where two crossing paths intersect in the near future.',
      },
      {
        type: 'predict',
        prompt: 'If a gating oval is set extremely narrow (0.8σ) during foggy jitter, what happens?',
        options: [
          { label: 'True cars get dropped and assigned fresh flickering IDs', isCorrect: true, feedback: 'Yes — normal fog scatter bounces outside the tiny gate!' },
          { label: 'Fog vanishes', isCorrect: false, feedback: 'Math cannot remove weather.' },
          { label: 'Zero computation needed', isCorrect: false, feedback: 'Track churning actually wastes more work.' },
        ],
        hint: 'Only ~58% of 1D normal noise stays inside ±0.8σ.',
      },
    ],
    nextLessonBridge: 'Module 2 complete! Unit 404 sees cleanly through rain and shadow. Module 3 teaches fast algorithms and smooth planning.',
  },
};
