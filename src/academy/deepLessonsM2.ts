import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M2: Record<string, DeepLessonContent> = {
  '2.1': {
    whyItMatters:
      'Here’s the sneakiest mistake in self-driving: thinking "My sensors didn’t spot anything, so the road must be empty!" Nope—tall city buses block light beams like a steel curtain, turning empty-looking wedges into surprise scooter traps.',
    fidelity: 'real-physics',
    fidelityNote: 'Geometric ray-casting occlusion wedges behind tall vehicles computed live.',
    startFromWhatYouKnow: [
      'Shine a torch at a cardboard box in a dark room—you cannot peek at a toy hiding inside the shadow behind it!',
      'Cameras and spinning lasers play by that exact same rule: if a tall city bus fills your view, you have to assume a scooter might pop right out from its corner.',
      'Smart drivers never trust "I can’t see anything" as proof the lane is empty. They ease off speed gently until they can actually see past the blind spot!',
    ],
    animatedDiagramId: 'occlusion-cone',
    stepByStepTerms: [
      { simpleIdea: 'The dark hidden triangle behind a tall bus or truck where light rays simply cannot reach.', whyNeeded: 'Reminds Unit 404 to slow down near big parked vehicles instead of gambling on empty air.', everydayExample: 'Peeking carefully past a parked school bus before stepping into the road.', formalName: 'Occlusion Shadow Cone' },
      { simpleIdea: 'A sensor sending invisible radio waves that sail cleanly right through rain and mist.', whyNeeded: 'Tells you how fast a car is closing straight away—even in monsoon spray.', everydayExample: 'Weather maps spotting thunderstorm clouds miles away.', formalName: 'Millimetre-Wave Radar' },
      { simpleIdea: 'A fast spinning laser ruler drawing crisp 3D distances all around the car.', whyNeeded: 'Gives razor-sharp lane gaps and vehicle outlines on clear days.', everydayExample: 'A super-fast measuring tape scanning the street 20 times every second.', formalName: 'LiDAR' },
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
      plainReading: 'The closer that dark bus corner sits (smaller d_blind) or the wetter the road gets (smaller μ), the lower Unit 404 caps its speed—leaving just enough room to stop cleanly if someone steps out unexpectedly!',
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
      { myth: '“Fancy LiDAR lasers see straight through steel buses and brick walls.”', reality: 'Nope—laser light bounces straight back off the very first solid surface it hits. Zero X-ray superpowers!' },
      { myth: '“One awesome sensor type is plenty for every Indian weather.”', reality: 'Cameras blur in darkness, lasers scatter in spray, and radar draws fuzzy shapes—mixing all three covers every weak spot.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Which sensor measures target speed directly via Doppler waves even through heavy rain?',
        options: [
          { label: 'Visible-light camera', isCorrect: false, feedback: 'Cameras lose contrast rapidly in rain and fog.' },
          { label: 'Millimetre radar', isCorrect: true, feedback: 'Correct! Radar penetrates spray well and measures velocity directly.' },
          { label: 'Acoustic horn pulse', isCorrect: false, feedback: 'Not a perception sensor.' },
          { label: 'Rear wheel encoder', isCorrect: false, feedback: 'Wheel encoders only measure your own wheel rotation.' },
        ],
        hint: 'Think of how air-traffic controllers see planes through clouds.',
      },
      {
        type: 'predict',
        prompt: 'If a tall bus blocks your view of the left lane ahead, what should a careful car do?',
        options: [
          { label: 'Speed up quickly to clear the bus shadow', isCorrect: false, feedback: 'Speeding up destroys stopping margin if someone steps out.' },
          { label: 'Slow down until you can stop in clear view', isCorrect: true, feedback: 'Exactly right — defensive speed caps handle hidden actors.' },
          { label: 'Keep cruising since nothing was detected', isCorrect: false, feedback: 'Occlusion means unseen, not empty.' },
        ],
        hint: 'Compare stopping distance with visible distance.',
      },
    ],
    nextLessonBridge: 'Even visible objects arrive wrapped in noisy fog jitter — Lesson 2.2 shows how sensor errors pile into a Gaussian Bell Curve.',
  },

  '2.2': {
    whyItMatters:
      'Sensors never hand Unit 404 a spotless textbook number like "30.00 m." December fog shakes distance guesses left and right and even drops whole frames—so believing every single blink triggers nervous phantom braking on an empty road.',
    fidelity: 'simplified-model',
    fidelityNote: 'Live Gaussian noise histogram and pipeline latency ghost offset.',
    startFromWhatYouKnow: [
      'Measure a cricket bat five times in a hurry with a shaky plastic ruler: you’ll get 85, 84, 86, 85, 84 cm—all wobbling around the real length.',
      'Stack hundreds of wobbly sensor guesses together and they naturally build a smooth bell hill: most land close to truth, and a few silly outliers wander off to the sides.',
      'Even worse, tiny computer delays make every reading show where the truck was a moment ago—not where its bumper sits right this second!',
    ],
    animatedDiagramId: 'kalman-merge',
    stepByStepTerms: [
      { simpleIdea: 'How wide and sloppy the bell curve spreads left and right.', whyNeeded: 'Warns Unit 404 when fog is turning readings into wild guesses.', everydayExample: 'Clear sunshine gives a tight sharp bell; dense winter fog squishes it wide and flat.', formalName: 'Standard Deviation (σ)' },
      { simpleIdea: 'How often a sensor blinks and simply sends back nothing at all.', whyNeeded: 'Stops one missing frame from making the car think a truck vanished into thin air!', everydayExample: 'Wiping a raindrop off your glasses and losing sight of the road for half a blink.', formalName: 'Dropout Rate' },
      { simpleIdea: 'The tiny delay between a hazard moving and the car finishing its math.', whyNeeded: 'At 100 km/h, even a quick pause rolls the car an entire sedan length blind.', everydayExample: 'A video call where your friend’s laugh arrives half a second after their joke.', formalName: 'Pipeline Latency' },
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
      plainReading: 'Most readings pile up happily right around the true distance in the middle, while weird outliers fade to the sides. Make fog spread σ bigger and the bell squishes flat and wide—meaning noisier, messier guesses!',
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
      { myth: '“A wider bell curve proves the sensor is broken and needs replacing.”', reality: 'Not at all! Fog and dust naturally widen the spread—clever filters simply turn down how strongly they trust messy readings.' },
      { myth: '“One blank frame means the truck ahead just teleported away.”', reality: 'Real sensors skip frames constantly in bad weather. Good trackers calmly hold the object in memory until the next ping arrives!' },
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
      'Imagine training a camera only to spot "cars" and "people"—then someone tips a brick pile across Indore Market Road. Occupancy grids don’t care what an object is called; they simply color tiny map squares "open" or "blocked" so Unit 404 steers safely around anything solid!',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real interactive Bayesian log-odds grid updated on click/tap.',
    startFromWhatYouKnow: [
      'Picture laying a giant sheet of graph paper over the road ahead and shading a square slightly darker every time a laser bounces off it.',
      'One stray raindrop hit barely tints a square. Hit the exact same spot three times in a row and Unit 404 locks in "yep, definitely solid!"',
      'Using log-odds is just a sneaky scoring shortcut that turns clunky multiplication into super-fast +1 and −1 addition!',
    ],
    animatedDiagramId: 'log-odds-grid',
    stepByStepTerms: [
      { simpleIdea: 'Slicing the street into tiny squares that each vote "empty" or "blocked."', whyNeeded: 'Catches weird mystery debris—bricks, tyres, barricades—even without recognizing their name.', everydayExample: 'A Minesweeper board marking which tiles are safe to step on and which are blocked.', formalName: 'Occupancy Grid' },
      { simpleIdea: 'A clever score dial where adding new clues is literally just plain + and −.', whyNeeded: 'Lets the map update thousands of squares smoothly 60 times every second.', everydayExample: 'Dropping +1 marble into a jar every time a friend confirms a speed bump is there.', formalName: 'Log-Odds' },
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
      plainReading: 'Each laser hit simply adds a confidence nudge onto the square’s running score, while each clear pass subtracts one. Then the S-curve neatly squashes any giant total back between 0% (empty) and 100% (solid)!',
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
      { myth: '“A self-driving car has to name every weird object before dodging it.”', reality: 'Knowing "something hard is sitting in Lane 2" saves your bumper way faster than debating whether it’s a cow, sofa, or overturned cart!' },
      { myth: '“You can just add raw percentages like 60% + 60% = 120%.”', reality: 'Oops—120% makes zero sense! Log-odds keeps confidence neatly tucked between 0% and 100% forever.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why do autonomous stacks store occupancy beliefs as log-odds instead of raw probabilities?',
        options: [
          { label: 'Makes the grid draw brighter colors', isCorrect: false, feedback: 'Color maps work on any scale.' },
          { label: 'Turns multiplication into addition', isCorrect: true, feedback: 'Correct! Simple addition keeps 60 Hz mapping fast and stable.' },
          { label: 'Works even when all sensors drop', isCorrect: false, feedback: 'Works in every weather condition.' },
          { label: 'Removes the need for laser scans', isCorrect: false, feedback: 'Sensors still feed every update.' },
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
      'A 10-ton truck can’t teleport two metres sideways just because a fat raindrop photobombed the radar! Steer directly off raw shaky pings and the wheel jitters like a nervous squirrel. The Kalman Filter calmly blends steady physics predictions with noisy readings so Unit 404 glides straight.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real recursive 1D/2D Kalman predictor-corrector running live behind the split curtain.',
    startFromWhatYouKnow: [
      'Suppose a friend throws you a cricket ball across a misty playground and a speck of dust blurs your eye for half a blink. Does your brain guess the ball teleported sideways? Never! It keeps tracking where the ball should be going, then gently blends in your blurry glimpse.',
      'The Kalman Filter gives Unit 404 that exact street-smart instinct using one tiny trust slider called K: 0 means "trust my smooth physics guess," 1 means "trust this crisp new sensor ping."',
      'The moment Mumbai monsoon rain makes readings messy (big R), that slider slides smoothly down—keeping the steering wheel calm instead of twitching at every raindrop!',
    ],
    animatedDiagramId: 'kalman-merge',
    stepByStepTerms: [
      { simpleIdea: 'Using a car’s steady speed right now to guess where it’ll be a split second later.', whyNeeded: 'Bridges shaky rain pings and quick dropouts without losing track.', everydayExample: 'Knowing a bus rolling at 40 km/h won’t teleport three metres left in a single blink.', formalName: 'Predict Step' },
      { simpleIdea: 'A smart trust dial between 0 (lean on smooth physics) and 1 (lean on fresh sensor ping).', whyNeeded: 'Automatically shifts trust depending on whether the weather is sunny or stormy!', everydayExample: 'Ignoring one blurry typo from a sleepy friend while still listening closely when they speak clearly.', formalName: 'Kalman Gain (K)' },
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
      plainReading: 'Think of Kalman gain K as a trust slider between 0 and 1. When heavy rain blows up sensor noise R, the bottom grows and K drops toward zero—telling Unit 404 to trust its steady physics guess more and ignore wild one-frame jumps!',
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
      { myth: '“Smoothing out noise makes the car ignore real sudden lane changes.”', reality: 'Not true! Random 1-frame rain glitches get brushed away, while a real sideways shift keeps repeating and pulls the filter smoothly along within a split second.' },
      { myth: '“Cranking the trust slider K up near 1 is always sharpest.”', reality: 'Only on crystal-clear days! In heavy rain, K near 1 feeds every wild raindrop jump straight into your steering wheel.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'When heavy rain makes sensor noise R very large, what happens to Kalman Gain K?',
        options: [
          { label: 'K rises toward 1 (trust raw pings)', isCorrect: false, feedback: 'Large R in the denominator makes K smaller.' },
          { label: 'K falls toward 0 (trust physics)', isCorrect: true, feedback: 'Correct! It refuses to panic over noisy outliers.' },
          { label: 'K flips negative to invert errors', isCorrect: false, feedback: 'Variances are positive so K stays inside [0, 1].' },
          { label: 'K stays frozen at its old value', isCorrect: false, feedback: 'Adaptive gain is the heart of Kalman filtering.' },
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
      'Evening sun glare half-blinds cameras while heavy rain scatters lasers. Team two different eyes up together and each covers the other’s bad day—shrinking uncertainty tighter than either sensor could manage solo!',
    fidelity: 'real-algorithm',
    fidelityNote: 'Inverse-variance Gaussian sensor fusion ellipse updating live.',
    startFromWhatYouKnow: [
      'Imagine asking two honest friends where the nearest metro gate is. Even if each is slightly unsure, blending both answers usually beats picking just one!',
      'Better still: give the louder vote to whichever friend actually has their glasses on—a blurry glare-blinded camera quietly steps back while sharp Radar takes the lead.',
      'And when the road curves smoothly around a corner, the Extended Kalman Filter (EKF) bends its straight-line guess right along the local curve slope!',
    ],
    animatedDiagramId: 'kalman-merge',
    stepByStepTerms: [
      { simpleIdea: 'Averaging camera and radar guesses while giving sharper eyes a much bigger vote.', whyNeeded: 'Always produces a tighter, calmer lock than going solo.', everydayExample: 'Checking both your phone map and the actual street sign before turning.', formalName: 'Inverse-Variance Fusion' },
      { simpleIdea: 'Peeking at the straight tangent line touching a bendy curve at your exact spot.', whyNeeded: 'Lets a simple straight-line filter track cars around winding flyovers.', everydayExample: 'Zooming super far in on a circular race track until that tiny slice looks straight.', formalName: 'Jacobian (EKF)' },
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
      plainReading: 'It’s a smart weighted average where calmer, sharper sensors get a loud vote and shaky, glare-blinded sensors get a quiet whisper—so cranking camera noise way up automatically hands the mic straight to Radar!',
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
      { myth: '“A plain 50/50 average between camera and radar is always safest.”', reality: 'No way! If blazing sun glare blinds the camera, giving it half the vote ruins Radar’s clean answer.' },
      { myth: '“Blending two sensors automatically fixes a crooked mounting bracket.”', reality: 'If both eyes got bolted on tilted slightly left, they’ll agree on the exact same wrong spot—fusion shrinks jitter, not shared bias.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Fusing a camera and radar with independent Gaussian noise produces:',
        options: [
          { label: 'Wider uncertainty than both sensors', isCorrect: false, feedback: 'Adding independent info always narrows variance.' },
          { label: 'Smaller variance than either alone', isCorrect: true, feedback: 'Correct! Precision adds directly.' },
          { label: 'Zero processing delay on every frame', isCorrect: false, feedback: 'Fusion still takes compute time.' },
          { label: 'Random drift away from true position', isCorrect: false, feedback: 'Fusion actually stabilizes tracking.' },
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
      'The second you drive inside a long wet tunnel, overhead satellites vanish. Counting wheel spins alone slowly wanders sideways—so Unit 404 scatters 140 tiny position guesses like breadcrumbs until a known tunnel pillar flashes past and snaps the winner cloud tightly home.',
    fidelity: 'simplified-model',
    fidelityNote: '140-dot weighted particle cloud with drift spread and pillar landmark resampling.',
    startFromWhatYouKnow: [
      'Imagine walking blindfolded down a long tunnel and guessing your spot only by counting footsteps—slip once on a wet patch and your guess drifts way off!',
      'Instead of gambling everything on one guess, Unit 404 drops 140 tiny "maybe I’m here!" dots across the tunnel map.',
      'Every time a known painted pillar flashes past, dots matching that view survive and multiply—snapping the whole drifting cloud right back onto the truth!',
    ],
    animatedDiagramId: 'particle-cloud',
    stepByStepTerms: [
      { simpleIdea: 'One little "maybe I’m standing right here" dot among 140 guesses.', whyNeeded: 'Handles weird tunnel situations where you honestly could be in several spots at once.', everydayExample: 'Sticking dozens of map pins saying "I might be near this pillar—or the next one."', formalName: 'Particle Hypothesis' },
      { simpleIdea: 'Cloning the winning dots that match reality and tossing out the hopeless guesses.', whyNeeded: 'Snaps a fuzzy drifting cloud tightly onto your true lane!', everydayExample: 'Spotting Pillar #14 and immediately crossing out every guess near Pillar #8.', formalName: 'Resampling' },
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
      plainReading: 'Multiply each guess’s score by how well it matches the pillar you just saw—good guesses grow heavier, bad ones shrink away. If only a tiny handful remain useful, we clone the winners so our swarm stays sharp!',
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
      { myth: '“Counting wheel spins stays super accurate forever inside tunnels.”', reality: 'One tiny tyre slip never corrects itself—every second adds more error until you drift straight toward a wall.' },
      { myth: '“Why not use ten million particles for free?”', reality: 'Every extra dot takes extra checking work—140 smart dots hit the sweet spot without bogging the car down.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does pure wheel-encoder odometry fail inside long wet tunnels?',
        options: [
          { label: 'Errors build up with no landmark fix', isCorrect: true, feedback: 'Correct! Tiny drifts compound into multi-lane errors.' },
          { label: 'Tunnel echoes shake the wheel sensors', isCorrect: false, feedback: 'Acoustic echo does not move tyres.' },
          { label: 'Bright headlights blind the wheel count', isCorrect: false, feedback: 'Unrelated to odometry.' },
          { label: 'Wet roads reverse the encoder spin', isCorrect: false, feedback: 'Pure geometry and slip!' },
        ],
        hint: 'Ask what corrects a small error when GPS disappears.',
      },
      {
        type: 'predict',
        prompt: 'When a tunnel pillar landmark is detected matching only 5% of the cloud, what should happen?',
        options: [
          { label: 'Keep all 140 dots spread evenly across the map', isCorrect: false, feedback: 'Wastes compute on impossible positions.' },
          { label: 'Weight matching dots higher and resample them', isCorrect: true, feedback: 'Yes — snaps confidence tightly onto reality!' },
          { label: 'Delete all dots and restart from wheel count', isCorrect: false, feedback: 'Deleting all dots loses the track completely.' },
        ],
        hint: 'Weights reward hypotheses consistent with the landmark.',
      },
    ],
    nextLessonBridge: 'Lesson 2.7 wraps up Perception by keeping crossing scooter IDs separate and rolling 1.5 s future ghost footprints.',
  },

  '2.7': {
    whyItMatters:
      'Ever watched two friends swap places mid-game and briefly forgot who was holding the ball? When scooters crisscross at a Bengaluru junction, accidentally swapping their tracking IDs makes speeds spike crazily and can erase an urgent brake warning!',
    fidelity: 'simplified-model',
    fidelityNote: 'Elliptical Mahalanobis gating visualization with adjustable 1.5 s ghost horizon.',
    startFromWhatYouKnow: [
      'A plain metal ruler ignores weather—2 metres off means something totally different in crisp sunshine than inside blurry fog!',
      'So Unit 404 wraps every tracked scooter in a stretchy "likely zone" oval: tiny when confident, wider when rain blurs things.',
      'Once every vehicle keeps the right name-tag, Unit 404 draws faint 1.5-second future ghosts to peek ahead and spot crossing cut-ins early!',
    ],
    animatedDiagramId: 'mahalanobis-gate',
    stepByStepTerms: [
      { simpleIdea: 'An oval safety bubble around a car deciding whether a new blip really belongs to it.', whyNeeded: 'Stops crossing scooters from accidentally swapping name-tags mid-junction.', everydayExample: 'Checking whether a friend could reasonably walk that far in half a second.', formalName: 'Mahalanobis Gate' },
      { simpleIdea: 'A faint preview shadow showing where each neighbor is headed in 1.5 seconds.', whyNeeded: 'Catches sneaky diagonal cut-ins early so you brake calmly instead of slamming.', everydayExample: 'Aiming your cricket throw ahead of where a running teammate is heading.', formalName: 'Future Ghost Horizon' },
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
      plainReading: 'Instead of measuring raw metres with a plain ruler, stretch the ruler along directions where the sensor is already fuzzy (uncertainty S). Shrink the gate too tight and real dots get ignored; open it too wide and crossing scooters might swap name-tags!',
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
      { myth: '“Just pick the closest dot—IDs will never mix up.”', reality: 'When two scooters zip right past each other in fog, raw closest-dot easily swaps their badges and creates crazy fake speeds!' },
      { myth: '“Forecasting 10 seconds ahead is always better than 1.5 seconds.”', reality: 'Real humans turn, brake, and wave at friends constantly—past ~2 seconds, straight-line guesses turn mostly into wishful thinking.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why do autonomous trackers project 1.5 s future ghost paths for neighboring vehicles?',
        options: [
          { label: 'For decorative visuals on the HUD', isCorrect: false, feedback: 'Ghosts directly feed collision checks.' },
          { label: 'To spot crossing conflicts early', isCorrect: true, feedback: 'Correct! Early warning allows smooth braking instead of panic swerving.' },
          { label: 'To hide slow cars behind buses', isCorrect: false, feedback: 'All tracked solid objects remain visible.' },
          { label: 'To reduce sensor battery usage', isCorrect: false, feedback: 'Forecasting is a safety feature.' },
        ],
        hint: 'Think of where two crossing paths intersect in the near future.',
      },
      {
        type: 'predict',
        prompt: 'If a gating oval is set extremely narrow (0.8σ) during foggy jitter, what happens?',
        options: [
          { label: 'Real cars drop and get new flickering IDs', isCorrect: true, feedback: 'Yes — normal fog scatter bounces outside the tiny gate!' },
          { label: 'Fog noise shrinks to match the small oval', isCorrect: false, feedback: 'Math cannot remove weather.' },
          { label: 'Tracking gets faster with zero dropped IDs', isCorrect: false, feedback: 'Track churning actually wastes more work.' },
        ],
        hint: 'Only ~58% of 1D normal noise stays inside ±0.8σ.',
      },
    ],
    nextLessonBridge: 'Module 2 complete! Unit 404 sees cleanly through rain and shadow. Module 3 teaches fast algorithms and smooth planning.',
  },
};
