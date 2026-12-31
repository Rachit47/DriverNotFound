import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M5: Record<string, DeepLessonContent> = {
  '5.1': {
    whyItMatters:
      'Imagine a mystery AI acing 98% of road tests… until you peek inside and discover it was cheating by watching the bright sky instead of actual stalled trucks! Saliency tools shine a flashlight straight on which sensor beams truly run the steering wheel.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real live input perturbation saliency computed directly against honest vs. flawed shortcut policies.',
    startFromWhatYouKnow: [
      'Want to discover which ingredient ruined a cake? Swap out ONE thing at a time and taste!',
      'Explainable AI plays that exact game with Unit 404: hide one sensor beam for a blink and check how wildly the steering wheel jumps.',
      'If a model ignores a stalled truck dead ahead and lights up "Road Bend" at 100%, you just busted a sneaky shortcut cheater!',
    ],
    animatedDiagramId: 'occlusion-cone',
    stepByStepTerms: [
      { simpleIdea: 'A bar showing how much covering one sensor ray changes the car’s steering or braking.', whyNeeded: 'Shows plainly what the AI is actually paying attention to right now.', everydayExample: 'Checking whether your dog barks at the mailman outside or the TV—just close the curtain!', formalName: 'Perturbation Saliency' },
      { simpleIdea: 'Asking "what would Unit 404 have done if that truck were 10 metres farther away?"', whyNeeded: 'Turns mysterious numbers into clear everyday cause-and-effect.', everydayExample: 'Explaining simply why the car eased off the gas approaching a bend.', formalName: 'Counterfactual Explanation' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Normalizing Attribution Bars',
        scenario: 'Nudging Center shifts steering by 0.30, Near L by 0.15, others by 0.05 total.',
        given: ['Raw shifts: Center 0.30, Near L 0.15, others 0.05'],
        find: 'Normalized percentages summing to 100%.',
        steps: [
          { stepTitle: 'Sum raw shifts', explanation: 'Total sensitivity.', mathLatex: '0.30 + 0.15 + 0.05 = 0.50' },
          { stepTitle: 'Divide each by total', explanation: 'Convert to clean shares.', mathLatex: '\\text{Center} = \\frac{0.30}{0.50} = 60\\%, \\quad \\text{Near L} = 30\\%' },
        ],
        result: 'Center ray drives 60% of the current decision.',
        sanityCheck: 'Always summing to 100% makes bars quick to scan at a glance.',
      },
      {
        title: 'Example 2 · Catching a Shortcut Bot',
        scenario: 'A flawed bot steers purely off Road Bend (curvature) and ignores every laser ray.',
        given: ['Hazard moved from left → center → right'],
        find: 'How saliency exposes it.',
        steps: [
          { stepTitle: 'Perturb obstacle rays', explanation: 'Steering changes by 0.00! Road Bend absorbs nearly 100%.' },
        ],
        result: 'Instant XAI red flag — never ship this model!',
        sanityCheck: 'Flip Shortcut Bot = 1 on the bench to watch the REAL saliency engine catch it live.',
      },
    ],
    formula: {
      problemSolved: 'Turns opaque policy math into clear percentage attribution per sensor input.',
      latex: 'S_i = \\frac{\\left|\\pi(x) - \\pi(x^{(i)})\\right|}{\\sum_j \\left|\\pi(x) - \\pi(x^{(j)})\\right|}',
      plainReading: 'Mask one sensor beam at a time and check how far the steering wheel jumps! Bigger jump = bigger slice of the bar—exposing immediately whether Unit 404 is staring at the real hazard or a silly shortcut.',
      symbols: [
        { symbolLatex: 'S_i', name: 'Sensor importance', meaning: 'Share from 0 to 100%.', unit: '%', color: '#d98a4a' },
        { symbolLatex: '\\pi(x)', name: 'Base decision', meaning: 'Normal steering/pedal before perturbation.', unit: 'cmd', color: '#38bdf8' },
        { symbolLatex: 'x^{(i)}', name: 'Perturbed input', meaning: 'Copy of x with only feature i nudged.', unit: 'vector', color: '#34d399' },
      ],
      assumptions: 'Small perturbation reveals local sensitivity accurately.',
      liveLinkNote: 'Slide Hazard Side across lanes on the bench — watch honest saliency follow it, while Shortcut Bot stays glued to Road Bend!',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'shortcutBot', effect: 'Switches between an honest obstacle-avoiding policy and a real flawed curvature-only bot.' },
        { controlId: 'threatLane', effect: 'Shifts the hazard left, center, or right.' },
      ],
      whatToWatch: 'Check which bar jumps tallest when you toggle Shortcut Bot = 1.',
      takeaway: 'Never trust high test scores blindly — inspect what sensors actually caused the turn.',
    },
    commonMistakes: [
      { myth: '“Bright saliency bars prove the AI drove safely.”', reality: 'Not quite! Saliency only exposes what grabbed its attention—it can happily show the car staring at the sky instead of a truck!' },
      { myth: '“Only deep neural nets need clear explanations.”', reality: 'Passengers deserve plain-English reasons whether the car uses math rules or AI.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What does a high perturbation saliency bar on Sensor Ray #5 indicate?',
        options: [
          { label: 'Ray #5 is broken', isCorrect: false, feedback: 'A broken ignored ray actually scores near 0%.' },
          { label: 'Nudging Ray #5 strongly changes the car’s decision', isCorrect: true, feedback: 'Correct! High output sensitivity = high importance.' },
          { label: 'Road is dry', isCorrect: false, feedback: 'Saliency tracks decision sensitivity, not surface weather.' },
          { label: 'CPU is idle', isCorrect: false, feedback: 'CPU load does not change perturbation scores.' },
        ],
        hint: 'Remember: saliency measures |Δaction| when that input shifts.',
      },
      {
        type: 'spot-mistake',
        prompt: 'A model scores 99% in sunshine, yet saliency bars show 0% on obstacle rays and 94% on sky brightness. Should you deploy it?',
        options: [
          { label: 'No — it learned a spurious shortcut and is blind to real hazards', isCorrect: true, feedback: 'Spot on! XAI caught a catastrophic bug before road testing.' },
          { label: 'Yes — 99% accuracy guarantees safety', isCorrect: false, feedback: 'Shortcuts fail violently the moment weather or shadows change.' },
          { label: 'Just dim the screen', isCorrect: false, feedback: 'Does not fix the flawed model.' },
        ],
        hint: 'If obstacle rays have 0% influence, what happens when a truck parks ahead?',
      },
    ],
    nextLessonBridge: 'Lesson 5.2 opens the black-box crash recorder — ring buffers, slow-mo scrubbing, and latency budgets.',
  },

  '5.2': {
    whyItMatters:
      'When a scary close call flashes past inside 120 milliseconds, guessing "Wait, why did it swerve?" from memory is impossible! A circular black-box recorder saves the last 30 seconds at 60 frames a second so you can rewind every millisecond calmly.',
    fidelity: 'simplified-model',
    fidelityNote: 'Interactive millisecond latency waterfall & ring-buffer cursor readout.',
    startFromWhatYouKnow: [
      'Just like an airplane’s black box or a car dashcam, a ring buffer keeps looping over the oldest clip once full—so it always holds the last 30 seconds cleanly without eating extra memory!',
      'Every millisecond spent "still thinking" across seeing, smoothing, planning, and steering keeps Unit 404 rolling straight ahead blind.',
    ],
    animatedDiagramId: 'stopping-carpet',
    stepByStepTerms: [
      { simpleIdea: 'A looping memory tape keeping the latest 30 seconds on standby forever.', whyNeeded: 'Makes instant slow-motion crash replay effortless.', everydayExample: 'A dashcam quietly taping over last week’s boring commute once the card fills.', formalName: 'Ring Buffer (O(1) Modulo)' },
      { simpleIdea: 'Caring about the slowest 1% of hiccups, not just the cozy average speed.', whyNeeded: 'One single 250 ms freeze right before a cut-in can ruin everything.', everydayExample: 'The one awful bus delay that makes you miss an exam matters way more than average arrival time.', formalName: 'p99 Tail Latency' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · 1,800-Frame Ring Buffer Duration',
        scenario: 'Simulation records at 60 frames every second.',
        given: ['Capacity = 1,800 frames', 'Rate = 60 Hz'],
        find: 'Total rewind window.',
        steps: [
          { stepTitle: 'Divide capacity by rate', explanation: '1,800 ÷ 60.', mathLatex: '\\frac{1800}{60} = 30\\text{ seconds}' },
        ],
        result: 'Full 30-second black-box rewind stored at constant memory.',
        sanityCheck: 'Index wraps cleanly via tick mod 1800 — zero garbage-collection pauses.',
      },
      {
        title: 'Example 2 · Latency Blind Travel (80 vs. 108 km/h)',
        scenario: 'Total pipeline delay is 200 ms (0.20 s).',
        given: ['80 km/h = 22.2 m/s', '108 km/h = 30.0 m/s'],
        find: 'Blind metres rolled.',
        steps: [
          { stepTitle: 'At 80 km/h', explanation: 'v × t.', mathLatex: '22.2 \\times 0.20 \\approx 4.4\\text{ m}' },
          { stepTitle: 'At 108 km/h', explanation: 'v × t.', mathLatex: '30.0 \\times 0.20 = 6.0\\text{ m}' },
        ],
        result: 'Even 200 ms lag eats 6 full metres before brakes react.',
        sanityCheck: 'Fast lean algorithms are directly a safety feature.',
      },
    ],
    formula: {
      problemSolved: 'Turns summed software pipeline delays directly into blind metres travelled.',
      latex: 'd_{\\text{blind}} = v\\,\\left(t_{\\text{perc}} + t_{\\text{fuse}} + t_{\\text{plan}} + t_{\\text{ctrl}}\\right)',
      plainReading: 'Add up every tiny millisecond spent seeing, smoothing, planning, and steering—then multiply by your speed v! Make any stage sluggish (or drive twice as fast) and the blind distance rolled before brakes move stretches right alongside it.',
      symbols: [
        { symbolLatex: 'v', name: 'Vehicle speed', meaning: 'Forward travel speed in m/s.', unit: 'm/s', color: '#38bdf8' },
        { symbolLatex: 't_{\\text{perc}}', name: 'Perception time', meaning: 'Usually the largest millisecond chunk.', unit: 's', color: '#f59e0b' },
        { symbolLatex: 'd_{\\text{blind}}', name: 'Blind travel', meaning: 'Distance rolled before brakes respond.', unit: 'm', color: '#f43f5e' },
      ],
      assumptions: 'Sequential synchronous pipeline execution each cycle.',
      liveLinkNote: 'Raise Perception Delay ≥ 90 ms on the bench to watch blind travel climb.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'scrubMs', effect: 'Steps backward frame-by-frame across the −500 ms window.' },
        { controlId: 'percMs', effect: 'Widens the amber Perception bar in the latency waterfall.' },
      ],
      whatToWatch: 'Track Total Lag ms and Blind Travel metres together.',
      takeaway: 'Keep software lean and always keep a deterministic black-box rewind ready.',
    },
    commonMistakes: [
      { myth: '“If average thinking time looks fast, we’re completely safe.”', reality: 'One rare quarter-second stutter right as a scooter cuts in still eats 7 metres of road blind!' },
      { myth: '“Recording instant replays slows the car down more and more over time.”', reality: 'Fixed-size circular loops overwrite old slots cleanly—memory stays flat forever.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'How long does a 1,800-frame ring buffer hold when recording at 60 Hz?',
        options: [
          { label: '3 seconds', isCorrect: false, feedback: '1,800 ÷ 60 is 30, not 3.' },
          { label: '10 seconds', isCorrect: false, feedback: '600 frames = 10 seconds.' },
          { label: '30 seconds', isCorrect: true, feedback: 'Correct! 1,800 ÷ 60 = 30 seconds.' },
          { label: '5 minutes', isCorrect: false, feedback: '5 minutes would need 18,000 frames.' },
        ],
        hint: 'Divide 1,800 frames by 60 frames per second.',
      },
      {
        type: 'predict',
        prompt: 'Which indexing expression keeps a ring buffer of capacity C wrapping safely with O(1) cost?',
        options: [
          { label: 'tick mod C (remainder)', isCorrect: true, feedback: 'Yes! Wraps seamlessly from C−1 right back to 0.' },
          { label: 'Deleting index 0 every frame', isCorrect: false, feedback: 'Shifting arrays costs O(N) every tick.' },
          { label: 'Sorting by timestamp', isCorrect: false, feedback: 'Totally unnecessary overhead.' },
        ],
        hint: 'Think of clock hands wrapping after 12.',
      },
    ],
    nextLessonBridge: 'Lesson 5.3 distinguishes broken hardware (ISO 26262) from healthy sensors facing weird real-world surprises (SOTIF).',
  },

  '5.3': {
    whyItMatters:
      'Plenty of scary real-world mistakes happen when zero wires snapped and zero code crashed—perfectly healthy cameras simply got outsmarted by blinding glare, monsoon spray, or a weird road surprise!',
    fidelity: 'illustration',
    fidelityNote: 'Conceptual 4-Quadrant SOTIF (ISO 21448) risk migration board.',
    startFromWhatYouKnow: [
      'Two safety rulebooks work side by side: ISO 26262 catches broken parts (cut wires, dead brakes, failed chips).',
      'SOTIF (ISO 21448) handles the sneaky stuff where every part is 100% healthy—yet fog, blinding sun, or a weird road surprise still fools the car!',
      'Running tons of surprise road tests drags scary "Unknown-Unsafe" traps out into the light where engineers can turn them into "Known-Safe" protection.',
    ],
    animatedDiagramId: 'sotif-board',
    stepByStepTerms: [
      { simpleIdea: 'Weird dangerous surprises we haven’t even stumbled across yet.', whyNeeded: 'The single biggest blind spot before letting robots drive real passengers.', everydayExample: 'A mirror-bright wet white truck disappearing right inside afternoon glare.', formalName: 'Unknown-Unsafe (SOTIF)' },
      { simpleIdea: 'Everyday situations we understand completely and already protect against.', whyNeeded: 'The safe green box where we want every surprise to end up.', everydayExample: 'Normal highway lane changes with clear spacing.', formalName: 'Known-Safe' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Hardware Fault vs. SOTIF Trigger',
        scenario: 'Compare (A) brake wire snaps vs. (B) heavy fog hides a stalled white truck.',
        given: ['Case A: broken wire', 'Case B: healthy hardware + dense fog'],
        find: 'Which safety standard governs each?',
        steps: [
          { stepTitle: 'Classify cause', explanation: 'Case A = ISO 26262 (Functional Safety). Case B = ISO 21448 (SOTIF).' },
        ],
        result: 'Both standards must work together before public deployment.',
        sanityCheck: 'Fixing software bugs does not remove physical fog limits.',
      },
      {
        title: 'Example 2 · Shrinking Unknown-Unsafe',
        scenario: 'Discovery fuzzing turns 40% unknown surprises down to 12%.',
        given: ['100-seed zero-shot sweeps + ODD guards'],
        find: 'What happens to discovered unsafe cases?',
        steps: [
          { stepTitle: 'Convert & guard', explanation: 'First move to Known-Unsafe (discovered), then engineer mitigations into Known-Safe.' },
        ],
        result: 'Systematic testing turns luck into engineering discipline.',
        sanityCheck: 'Never stop looking for edge cases once a demo looks green.',
      },
    ],
    formula: {
      problemSolved: 'Frames autonomy safety testing as steadily draining unknown edge-case risk.',
      latex: '\\text{Area}(\\text{Unknown-Unsafe}) \\xrightarrow{\\text{Testing}} \\text{Known-Safe}',
      plainReading: 'Every messy unseen scenario you test drags scary "Unknown-Unsafe" surprises out into the daylight—where engineers can patch them into "Known-Safe" territory before passengers ever ride inside.',
      symbols: [
        { symbolLatex: '\\text{Unknown-Unsafe}', name: 'Hidden traps', meaning: 'Undiscovered dangerous edge cases.', unit: 'ratio (%)', color: '#f43f5e' },
        { symbolLatex: '\\text{Testing}', name: 'Zero-shot discovery', meaning: 'Sweeps, fuzzing, and unseen seed runs exposing flaws.', unit: 'runs', color: '#d98a4a' },
        { symbolLatex: '\\text{Known-Safe}', name: 'Verified margin', meaning: 'Scenarios with proven safe response.', unit: 'ratio (%)', color: '#34d399' },
      ],
      assumptions: 'Testing corpus covers diverse weather, lighting, and actor behaviours.',
      liveLinkNote: 'Raise Test Coverage and ODD Guard sliders to watch the crimson Unknown-Unsafe box shrink.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'testDepth', effect: 'Represents broader zero-shot scenario discovery.' },
        { controlId: 'guardLevel', effect: 'Strengthens conservative ODD mitigations.' },
      ],
      whatToWatch: 'Compare Unknown-Unsafe shrinking vs. Known-Safe expanding.',
      takeaway: 'Healthy hardware can still fail safely if you never hunt for environmental limits.',
    },
    commonMistakes: [
      { myth: '“Zero code bugs means zero crashes on real roads.”', reality: 'Spotless code still hits real physics limits—blinding rain spray and thick fog can trick healthy cameras anytime!' },
      { myth: '“SOTIF is just a fancy name for checking broken wires.”', reality: 'Broken wires belong to ISO 26262. SOTIF tackles healthy sensors getting confused by weird real-world surprises.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What does SOTIF (ISO 21448) primarily protect against?',
        options: [
          { label: 'Flat tyres', isCorrect: false, feedback: 'Physical hardware defect.' },
          { label: 'Performance limits & edge cases when hardware is healthy', isCorrect: true, feedback: 'Correct! Focuses on environmental/perception limitations.' },
          { label: 'Licence expiry', isCorrect: false, feedback: 'Administrative.' },
          { label: 'Dead batteries', isCorrect: false, feedback: 'Hardware fault (ISO 26262).' },
        ],
        hint: 'Think of thick fog fooling a completely healthy camera.',
      },
      {
        type: 'predict',
        prompt: 'Which quadrant represents the most dangerous hidden risk before deployment?',
        options: [
          { label: 'Unknown-Unsafe', isCorrect: true, feedback: 'Yes — hazards you haven’t even spotted or guarded against yet!' },
          { label: 'Known-Safe', isCorrect: false, feedback: 'Already understood and safe.' },
          { label: 'Unknown-Safe', isCorrect: false, feedback: 'Surprising, yet harmless.' },
        ],
        hint: 'You cannot mitigate a hazard you do not know exists.',
      },
    ],
    nextLessonBridge: 'Lesson 5.4 draws the honest boundaries of where Unit 404 IS allowed to drive — SAE levels and ODD envelopes.',
  },

  '5.4': {
    whyItMatters:
      'Real wisdom isn’t shouting "I can drive everywhere in a hurricane!" Honest self-driving cars write down exact weather, visibility, and speed promises—and calmly pull onto the shoulder the moment nature pushes past them.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real conjunction gate testing monsoon intensity and fog visibility against ODD thresholds.',
    startFromWhatYouKnow: [
      'Even giant passenger jets have strict fog and crosswind rules telling pilots when NOT to take off.',
      'SAE Level 2 helps you steer while you keep watching. Level 3/4 drives on its own ONLY inside its honest comfort bubble (ODD).',
      'If thick winter fog drops visibility past 25 metres, a smart Level 4 car flips on hazards and glides calmly onto the shoulder (MRM).',
    ],
    animatedDiagramId: 'odd-diamond',
    stepByStepTerms: [
      { simpleIdea: 'The exact weather, speed, and road checklist where the car promises to drive safely.', whyNeeded: 'Stops self-driving cars from guessing blindly outside their comfort zone.', everydayExample: '"Dry or wet expressways up to 110 km/h with clear visibility."', formalName: 'Operational Design Domain (ODD)' },
      { simpleIdea: 'A calm backup slowdown onto the shoulder when conditions turn too wild.', whyNeeded: 'Keeps everyone safe instead of panicking or stopping dead in a fast lane.', everydayExample: 'Hazards blinking gently while rolling peacefully to the kerb.', formalName: 'Minimum Risk Maneuver (MRM)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Checking All 3 ODD Conditions',
        scenario: 'Grip μ = 0.62, fog visibility = 45 m, speed = 80 km/h.',
        given: ['μ ≥ 0.45', 'vis ≥ 25 m', 'v ≤ 110 km/h'],
        find: 'Is Unit 404 inside ODD?',
        steps: [
          { stepTitle: 'Test all conditions together', explanation: '0.62 ≥ 0.45 (OK), 45 ≥ 25 (OK), 80 ≤ 110 (OK).' },
        ],
        result: 'inODD = 1 — certified autonomous operation continues.',
        sanityCheck: 'Every single condition must hold simultaneously (logical AND).',
      },
      {
        title: 'Example 2 · Thick Fog Breach',
        scenario: 'Visibility suddenly drops to 18 m (< 25 m).',
        given: ['μ = 0.70 (OK)', 'vis = 18 m (FAIL)'],
        find: 'Response.',
        steps: [
          { stepTitle: 'Evaluate gate', explanation: 'One failed axis drops inODD to 0.' },
        ],
        result: 'Trigger calm shoulder Minimum Risk Maneuver immediately!',
        sanityCheck: 'Good systems know when to stop.',
      },
    ],
    formula: {
      problemSolved: 'Acts as the formal gate deciding whether autonomous mode stays active or initiates safe pullover.',
      latex: '\\text{inODD} = \\begin{cases} 1 & \\text{if } \\mu \\ge 0.45,\\; d_{\\text{vis}} \\ge 25\\text{ m},\\; v \\le 110\\text{ km/h} \\\\ 0 & \\text{otherwise (trigger MRM pullover)} \\end{cases}',
      plainReading: 'Keep full driving active only while grip stays strong (≥ 0.45), fog clears ahead (≥ 25 m), and speed stays within limit (≤ 110 km/h). Cross even one boundary and Unit 404 smoothly initiates its shoulder pullover!',
      symbols: [
        { symbolLatex: '\\mu', name: 'Tyre grip', meaning: 'Must stay ≥ 0.45 for certified braking.', unit: 'ratio', color: '#34d399' },
        { symbolLatex: 'd_{\\text{vis}}', name: 'Visibility range', meaning: 'Must stay ≥ 25 m ahead.', unit: 'm', color: '#38bdf8' },
        { symbolLatex: 'v', name: 'Vehicle speed', meaning: 'Must stay ≤ 110 km/h.', unit: 'km/h', color: '#d98a4a' },
      ],
      assumptions: 'Continuous live weather and friction estimation active.',
      liveLinkNote: 'Push Monsoon ≥ 80% or Fog Visibility ≤ 20 m on the bench to trigger the MRM exit alarm.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'rain', effect: 'Increases monsoon intensity eroding grip.' },
        { controlId: 'fogVis', effect: 'Shrinks forward camera/LiDAR visibility.' },
      ],
      whatToWatch: 'Watch the live dot exit the emerald diamond into crimson MRM exit.',
      takeaway: 'Honest limits make autonomous vehicles genuinely trustworthy.',
    },
    commonMistakes: [
      { myth: '“Level 2 lane-assist lets me take a nap on the highway.”', reality: 'Dangerous myth! Level 2 is just a helper—your eyes and hands must stay ready every single second.' },
      { myth: '“Level 4 means the car handles every road and cyclone on Earth.”', reality: 'That’s far-off Level 5. Real Level 4 strictly honors its weather and road boundaries!' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'When conditions drop outside Unit 404’s certified ODD, what is the safest response?',
        options: [
          { label: 'Ignore warning & speed up', isCorrect: false, feedback: 'Reckless outside certified limits.' },
          { label: 'Execute a controlled shoulder MRM', isCorrect: true, feedback: 'Correct! Graceful safe stop protects everyone.' },
          { label: 'Disable brakes', isCorrect: false, feedback: 'Disabling brakes removes your primary safety defense during an ODD exit.' },
          { label: 'Honk continuously', isCorrect: false, feedback: 'Not a safety maneuver.' },
        ],
        hint: 'Think of the safest way to exit an unsafe highway storm.',
      },
      {
        type: 'predict',
        prompt: 'In the ODD gate, if grip and speed are fine but visibility drops to 15 m, what is inODD?',
        options: [
          { label: '0 (exits ODD and triggers MRM)', isCorrect: true, feedback: 'Yes — every condition must hold simultaneously!' },
          { label: '1 (2 out of 3 is enough)', isCorrect: false, feedback: 'Safety envelopes never use majority voting.' },
          { label: '0.67', isCorrect: false, feedback: 'The gate is strictly binary: inside or outside.' },
        ],
        hint: 'Would you fly into thick zero-visibility fog just because the wings work fine?',
      },
    ],
    nextLessonBridge: 'Lesson 5.5 explains why one pretty demo clip proves nothing — statistical proof across 100 unseen seeds.',
  },

  '5.5': {
    whyItMatters:
      'Researchers showed it takes billions of real-world kilometres to prove safety on public asphalt alone. Testing across 100 unseen randomized road seeds lets you uncover brittle failures honestly in seconds—not after a lucky clip!',
    fidelity: 'illustration',
    fidelityNote: 'Interactive CDF shape guide — run all 100 real seeds inside /exam.',
    startFromWhatYouKnow: [
      'Aced one rehearsed road? Nice—still proves almost nothing! Maybe traffic just happened to be polite that minute.',
      'Our CDF safety graph asks: "Out of 100 totally unseen roads, what slice dipped into scary sub-1-second close calls?"',
      'Look straight down the crimson 1.0-second line: the LOWER curve wins easily!',
    ],
    animatedDiagramId: 'overfit-u',
    stepByStepTerms: [
      { simpleIdea: 'Grading the car on brand-new surprise roads it never practiced on.', whyNeeded: 'Shows honest real-world skill instead of lucky memory.', everydayExample: 'Passing a surprise quiz instead of repeating last night’s worksheet.', formalName: 'Zero-Shot Evaluation' },
      { simpleIdea: 'A scorecard curve tracking how often tight close calls happened across 100 runs.', whyNeeded: 'Makes rare terrifying moments impossible to sweep under the rug.', everydayExample: '"Only 5 out of 100 trips ever got closer than 1 second!"', formalName: 'Min TTC CDF' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Reading 1.0 s on the CDF',
        scenario: 'Out of 100 unseen runs, Brain A has 6 runs with Min TTC ≤ 1.0 s; Brain B has 28 runs.',
        given: ['Total = 100 roads'],
        find: 'CDF values F(1.0 s).',
        steps: [
          { stepTitle: 'Divide by 100', explanation: 'Direct percentage.', mathLatex: 'F_A(1.0) = 6\\%, \\qquad F_B(1.0) = 28\\%' },
        ],
        result: 'Brain A is dramatically safer — nearly 5× fewer terrifying close calls.',
        sanityCheck: 'Lower left tail = fewer near-crashes.',
      },
      {
        title: 'Example 2 · Overfitting Drop',
        scenario: 'A tuned bot scores 95% on training seed #404000, yet only 52% across 100 unseen seeds.',
        given: ['Train = 95%', 'Unseen = 52%'],
        find: 'Generalization gap.',
        steps: [
          { stepTitle: 'Subtract unseen from train', explanation: 'Large gap reveals overfitting.', mathLatex: '95\\% - 52\\% = 43\\%\\text{ drop}' },
        ],
        result: '43% overfitting drop exposes a fragile policy immediately.',
        sanityCheck: 'Always trust the live 100-Road Exam over a single showcase clip.',
      },
    ],
    formula: {
      problemSolved: 'Counts the exact fraction of unseen test roads that experienced a close call at or below t seconds.',
      latex: 'F(t) = P(\\text{MinTTC} \\le t) = \\frac{1}{100}\\sum_{i=1}^{100}\\mathbf{1}\\!\\left(\\text{MinTTC}_i \\le t\\right)',
      plainReading: 'Pick any time mark t (say, 1.0 second) on the horizontal axis and read up to see what slice of 100 surprise roads squeezed tighter than t! Lower curve on the left = far fewer terrifying close calls.',
      symbols: [
        { symbolLatex: 'F(t)', name: 'CDF share', meaning: 'Lower at 1.0 s means strictly safer.', unit: 'ratio (%)', color: '#38bdf8' },
        { symbolLatex: 't', name: 'TTC threshold', meaning: 'Time margin being inspected (e.g. 1.0 s danger line).', unit: 's', color: '#d98a4a' },
        { symbolLatex: '\\text{MinTTC}_i', name: 'Closest call on road i', meaning: 'Tightest Time-to-Collision recorded on seed i.', unit: 's', color: '#f43f5e' },
        { symbolLatex: '\\mathbf{1}(\\cdot)', name: 'Indicator count', meaning: 'Equals 1 if road i dipped at or below t, else 0.', unit: 'ratio (0/1)', color: '#34d399' },
      ],
      assumptions: 'Deterministic reproducible seeds spanning varied corridors and weather.',
      liveLinkNote: 'Slide Fleet Safety Margin to see how safer fleets hug the bottom-right corner — then run real seeds in /exam!',
    },
    experimentGuide: {
      whatControlsDo: [{ controlId: 'safetyBias', effect: 'Shows how safer margins push the CDF curve rightward.' }],
      whatToWatch: 'Track where the curve crosses the vertical dashed 1.0s CRIT line.',
      takeaway: 'Never cherry-pick one run — evaluate full unseen distributions.',
    },
    commonMistakes: [
      { myth: '“A higher CDF curve at 1.0 s means better safety.”', reality: 'Higher at 1.0 s means more near-crashes — lower is safer!' },
      { myth: '“Demos prove statistical safety.”', reality: 'Only broad unseen-seed sweeps expose tail failures.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'On a Min TTC CDF graph, which brain is safer at the 1.0 s critical line?',
        options: [
          { label: 'Higher curve (80% below 1 s)', isCorrect: false, feedback: 'Means 80% of trips had scary close calls!' },
          { label: 'Lower curve (5% below 1 s)', isCorrect: true, feedback: 'Correct! Only 5% dipped into danger.' },
          { label: 'Vertical wall at 0 s', isCorrect: false, feedback: 'Means instant crashes everywhere.' },
          { label: 'Off-screen curve', isCorrect: false, feedback: 'A valid CDF always runs smoothly from 0% up to 100%.' },
        ],
        hint: 'Ask whether you want fewer or more trips under 1.0 second.',
      },
      {
        type: 'predict',
        prompt: 'Why use deterministic seeded simulation for benchmarks?',
        options: [
          { label: 'So every brain faces the exact same fair, reproducible traffic surprises', isCorrect: true, feedback: 'Yes — apples-to-apples engineering proof!' },
          { label: 'To hide crashes', isCorrect: false, feedback: 'It actually exposes them reliably.' },
          { label: 'To skip physics', isCorrect: false, feedback: 'Full physics runs on every seed.' },
        ],
        hint: 'Compare testing two students on identical exam papers vs. totally different ones.',
      },
    ],
    nextLessonBridge: 'Lesson 5.6 tackles the hardest frontier on Earth — unstructured Indian mixed traffic and the Freezing Robot Problem.',
  },

  '5.6': {
    whyItMatters:
      'Picture an ultra-nervous robot at a bustling Indian junction assuming every single auto-rickshaw is about to leap right under its bumper—so it parks uselessly in the lane while horns echo behind it! Safe driving mixes caution with calm cooperative flow.',
    fidelity: 'simplified-model',
    fidelityNote: 'Visual demonstration of hostility vs. cooperative creep balancing flow and risk.',
    startFromWhatYouKnow: [
      'Indian junctions mix buses, autos, scooters, stalled trucks, puddles, and wrong-way traffic with super-fluid lane lines!',
      'Assume every single neighbor is about to lunge straight into you and your robot locks up completely—the classic Freezing Robot Problem.',
      'Gentle cooperative creeping politely says "Hey, I’m inching in!"—unlocking safe gaps without ever being reckless.',
    ],
    animatedDiagramId: 'frenet-unroll',
    stepByStepTerms: [
      { simpleIdea: 'Getting stuck like a scared statue because no path looks 100% risk-free.', whyNeeded: 'Real urban traffic stops flowing if a car never dares to merge.', everydayExample: 'Waiting at a busy junction until midnight because scooters keep whizzing past.', formalName: 'Freezing Robot Problem' },
      { simpleIdea: 'Rolling forward super slowly and predictably so nearby drivers notice and leave room.', whyNeeded: 'Turns robotic stiffness into smooth human-friendly teamwork.', everydayExample: 'Easing forward calmly at 5 km/h to slip politely into a bustling merge.', formalName: 'Cooperative Creep' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Why Pure Safety Cost Freezes',
        scenario: 'Set stall penalty w_stall = 0 while collision risk stays 0.15.',
        given: ['w_stall = 0', 'w_risk = 100'],
        find: 'Best speed v.',
        steps: [
          { stepTitle: 'Compare v = 0 vs. moving', explanation: 'Moving pays 15 penalty; freezing pays 0!' },
        ],
        result: 'The car parks dead in traffic indefinitely.',
        sanityCheck: 'Both excessive recklessness AND excessive paralysis are unsafe in real traffic.',
      },
      {
        title: 'Example 2 · Balanced Cooperative Creep',
        scenario: 'Add stall penalty encouraging calm v_min = 4 m/s progress while keeping TTC shields armed.',
        given: ['w_stall > 0', 'TTC shield active'],
        find: 'Resulting behaviour.',
        steps: [
          { stepTitle: 'Evaluate gentle creep', explanation: 'Smooth predictable forward motion gives neighbors time to react.' },
        ],
        result: 'Flows steadily through mixed Indian crowds safely.',
        sanityCheck: 'Matches how calm experienced drivers merge at Silk Board.',
      },
    ],
    formula: {
      problemSolved: 'Balances collision risk against the real hazard of paralyzing mid-junction stalls.',
      latex: 'C = w_{\\text{risk}}\\,P(\\text{collide}) + w_{\\text{stall}}\\max\\!\\big(0,\\; v_{\\min} - v\\big)^2',
      plainReading: 'Balance crash-risk fear against a gentle impatience penalty whenever speed drops too low. Push fear to the max with zero stall penalty and Unit 404 freezes solid; mix in cooperative creep and it glides safely through!',
      symbols: [
        { symbolLatex: 'P(\\text{collide})', name: 'Collision risk', meaning: 'Estimated chance of contact ahead.', unit: '0 to 1', color: '#f43f5e' },
        { symbolLatex: 'v_{\\min}', name: 'Minimum creep', meaning: 'Gentle target pace avoiding dead stalls.', unit: 'm/s', color: '#34d399' },
        { symbolLatex: 'w_{\\text{stall}}', name: 'Stall penalty', meaning: 'Prevents hyper-conservative freezing.', unit: 'weight', color: '#d98a4a' },
      ],
      assumptions: 'Hard TTC shield always remains active beneath cooperative planning.',
      liveLinkNote: 'Push Hostility ≥ 90% with Creep = 0 to watch Unit 404 freeze — then raise Creep ≥ 60% to unlock flow!',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'caution', effect: 'Raises how hostile the robot assumes neighbors are.' },
        { controlId: 'creep', effect: 'Adds gentle cooperative forward negotiation.' },
      ],
      whatToWatch: 'Compare FROZEN vs. PROGRESSING badges against swirling auto-rickshaws.',
      takeaway: 'Real-world autonomy requires courteous negotiation, not paralysis.',
    },
    commonMistakes: [
      { myth: '“Freezing completely still in traffic is always the safest choice.”', reality: 'Surprise! Stopping dead in moving traffic invites rear-end bumps and giant jams.' },
      { myth: '“Strict foreign lane-box rules work unchanged on Indian streets.”', reality: 'Mixed traffic flows across fluid widths and needs class-aware cushions for autos and scooters!' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What causes the Freezing Robot Problem in dense urban traffic?',
        options: [
          { label: 'Dead battery', isCorrect: false, feedback: 'It is a planning tradeoff.' },
          { label: 'Treating every neighbor as maximally hostile simultaneously', isCorrect: true, feedback: 'Correct! Leaves zero valid forward corridor.' },
          { label: 'Low screen brightness', isCorrect: false, feedback: 'Display brightness does not affect the path planner.' },
          { label: 'Warm weather', isCorrect: false, feedback: 'Freezing Robot is a mathematical planning stall, not temperature.' },
        ],
        hint: 'Imagine assuming every nearby scooter will lunge straight at you at once.',
      },
      {
        type: 'predict',
        prompt: 'How does gentle cooperative creeping help resolve a stalemate merge?',
        options: [
          { label: 'It signals clear predictable intent so neighbors yield space safely', isCorrect: true, feedback: 'Yes — calm predictability powers human-robot interaction!' },
          { label: 'It forces crashes', isCorrect: false, feedback: 'Slow guarded creep remains under TTC protection.' },
          { label: 'It deletes neighboring autos', isCorrect: false, feedback: 'Real world cannot delete traffic.' },
        ],
        hint: 'Think of how you politely inch forward when merging into steady city traffic.',
      },
    ],
    nextLessonBridge: 'Final lesson! Unit 5.7 brings all 5 autonomy layers together for your Chief Autonomy sign-off and downloadable Licence PNG.',
  },

  '5.7': {
    whyItMatters:
      'Take a second to grin at what you’ve pulled off! You started with simple arrows and spilled masala chai—and now you’ve mastered Kalman filters, A* search, from-scratch neural cloning, NEAT evolution, and honest safety engineering, all running right on your device.',
    fidelity: 'illustration',
    fidelityNote: 'Live Capstone Readiness stage reading your saved device progress directly.',
    startFromWhatYouKnow: [
      'Look at the full team running together 60 times every single second inside Unit 404:',
      'Physics & Control → Eyes in the Storm → Fast Planning → Learning & Evolving AI → Trust & Safety Proofs. You now speak every single layer!',
    ],
    animatedDiagramId: 'sotif-board',
    stepByStepTerms: [
      { simpleIdea: 'Your full collection of completed lessons, stars, drives, and models saved straight on this device.', whyNeeded: 'Zero account or login needed—works offline anytime, plus portable .dnf backups.', everydayExample: 'Like saving your game straight onto a pocket memory card you can copy anywhere.', formalName: 'Local Device Vault + .dnf Backup' },
      { simpleIdea: 'A custom downloadable PNG certificate showing the real modules you finished.', whyNeeded: 'Celebrates hands-on mastery you actually earned.', everydayExample: 'A clean printable badge showing your genuine 35-unit journey.', formalName: 'Chief Autonomy Licence' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Reading Your Complete Stack',
        scenario: 'Trace one frame end-to-end across all 5 modules.',
        given: ['Stalled truck in monsoon rain'],
        find: 'Which module handles each task?',
        steps: [
          { stepTitle: 'M2 → M3 → M1 → M4 → M5', explanation: 'Kalman filters rain noise (M2), Frenet + A* scores open lane (M3), Bicycle/Friction Circle steers smoothly (M1), AI Twin/NEAT generalizes (M4), XAI/ODD/TTC shield verifies safety (M5).' },
        ],
        result: 'Five distinct disciplines working seamlessly inside milliseconds.',
        sanityCheck: 'Every concept in this academy plays a real role in /play and /exam.',
      },
    ],
    formula: {
      problemSolved: 'Tracks your complete 35-unit journey across all 5 autonomy subsystems.',
      latex: '\\text{Verified} = \\sum_{m=1}^{5} \\frac{\\text{Units}_{m}}{7} \\quad \\Longrightarrow \\quad 35/35\\text{ Certified}',
      plainReading: 'Every completed unit fills one more slot across all five 7-unit chapters—hit 35/35 and your personalized Chief Autonomy licence unlocks automatically!',
      symbols: [
        { symbolLatex: '\\text{Verified}', name: 'Total stack score', meaning: 'Summed module completion toward 35/35 units.', unit: 'ratio', color: '#38bdf8' },
        { symbolLatex: '\\text{Units}_m', name: 'Completed units in module m', meaning: 'Verified by completing each lesson check.', unit: '0 to 7', color: '#34d399' },
        { symbolLatex: 'm', name: 'Module index', meaning: '1 Physics, 2 Sensors, 3 Planning, 4 AI, 5 Safety.', unit: '1 to 5', color: '#d98a4a' },
      ],
      assumptions: 'All progress stays saved on this device with a portable .dnf backup file.',
      liveLinkNote: 'Review your real live subsystem completion on the left, copy your Passport, and download your Chief Autonomy Licence PNG!',
    },
    experimentGuide: {
      whatControlsDo: [{ controlId: 'stackCheck', effect: 'Runs the visual diagnostic sweep across all 5 layers.' }],
      whatToWatch: 'Check your real saved Units, Stars, AI Twin, and NEAT Champion indicators.',
      takeaway: 'You now understand every core building block of modern autonomous driving.',
    },
    commonMistakes: [
      { myth: '“Clearing browser data keeps my saved progress forever automatically.”', reality: 'Always download a portable .dnf backup file (or copy your Passport) before wiping browser data or switching devices!' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Where does DriverNotFound save all of your progress?',
        options: [
          { label: 'Cloud SQL login', isCorrect: false, feedback: 'DriverNotFound needs no account or internet server.' },
          { label: 'Paid external service', isCorrect: false, feedback: 'DriverNotFound runs free directly on your device.' },
          { label: 'Saved directly on this device + portable backup file', isCorrect: true, feedback: 'Correct! Private, local, and portable.' },
          { label: 'Paper mail', isCorrect: false, feedback: 'Definitely digital!' },
        ],
        hint: 'Remember: no account, no internet server needed.',
      },
    ],
    nextLessonBridge: 'Ready to prove your stack? Head to the 100-Road Exam (/exam) and Proving Ground (/play) to benchmark everything live!',
  },
};
