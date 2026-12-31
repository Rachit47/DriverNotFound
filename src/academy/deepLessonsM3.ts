import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M3: Record<string, DeepLessonContent> = {
  '3.1': {
    whyItMatters:
      'During Silk Board rush hour, checking every car against every other car on the map explodes into thousands of pointless comparisons. A Spatial Quadtree skips empty tarmac in one glance—like flipping straight to the right letter in a dictionary—while still catching every nearby car!',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real Quadtree spatial index compared live against O(N²) brute-force radius queries.',
    startFromWhatYouKnow: [
      'Lose your house keys inside your bedroom? You definitely don’t go knock on every front door across the entire city—you search only inside the right room!',
      'A Spatial Quadtree does that exact trick for crowded highways: whenever one map square gets packed with cars, it slices that square into four smaller neat boxes.',
      'Giant empty parks or faraway lanes stay as one untouched box and get skipped in a single glance—keeping Unit 404 silky smooth even during Silk Board rush hour!',
    ],
    animatedDiagramId: 'quadtree-split',
    stepByStepTerms: [
      { simpleIdea: 'Checking every single car against every other car on the whole map—even ones miles away!', whyNeeded: 'Works fine with 5 cars, then crawls horribly once rush-hour traffic explodes.', everydayExample: 'Making 100 party guests each shake hands with all 99 others—4,950 handshakes!', formalName: 'Brute Force O(N²)' },
      { simpleIdea: 'A smart map grid that slices only crowded hotspots into four smaller boxes.', whyNeeded: 'Skips empty space instantly while guaranteeing the exact same collision answer.', everydayExample: 'Flipping straight to the "S" section of a dictionary instead of reading from "aardvark."', formalName: 'Spatial Quadtree' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · 100 Cars at Silk Board',
        scenario: 'Compare all-pairs brute force checks against a Quadtree with ~8 nearby neighbors per car.',
        given: ['N = 100 cars', 'Average nearby candidates = 8'],
        find: 'Total distance checks.',
        steps: [
          { stepTitle: 'Brute force pairs', explanation: 'Use N(N−1)/2.', mathLatex: '\\frac{100 \\times 99}{2} = 4\\,950\\text{ checks}' },
          { stepTitle: 'Quadtree pruning', explanation: 'Check only boxes touching the sensor radius.', mathLatex: '100 \\times 8 \\approx 800\\text{ checks}' },
        ],
        result: 'Over 6× fewer checks — and the exact same collision answer!',
        sanityCheck: 'At N = 1,000 cars, brute force jumps to 499,500 checks while Quadtree stays tiny.',
      },
      {
        title: 'Example 2 · Exact Parity Guarantee',
        scenario: 'A bus sits just inside a neighboring box near the query circle boundary.',
        given: ['Circle intersects box edge'],
        find: 'Should the Quadtree enter that box?',
        steps: [
          { stepTitle: 'Test box overlap', explanation: 'If the expanded query rectangle touches the quadrant, recurse inside.' },
        ],
        result: 'Zero missed cars — our Vitest suite proves 100% parity with brute force.',
        sanityCheck: 'Fast algorithms in safety code must never drop real obstacles.',
      },
    ],
    formula: {
      problemSolved: 'Reduces collision and sensor-ray neighbor lookups as traffic density scales up.',
      latex: '\\text{Brute Force: } \\frac{N(N-1)}{2} \\qquad \\text{Quadtree: } O(N\\log N)',
      plainReading: 'Double the number of cars N and brute-force checking explodes roughly 4× slower! The Quadtree slices empty space out early so effort grows much more gently as traffic packs in.',
      symbols: [
        { symbolLatex: 'N', name: 'Vehicle count', meaning: 'Total solid actors inside the scene.', unit: 'cars', color: '#38bdf8' },
        { symbolLatex: '\\frac{N(N-1)}{2}', name: 'Pairwise checks', meaning: 'Total unique car-to-car checks in O(N²) brute force.', unit: 'checks', color: '#f59e0b' },
        { symbolLatex: 'O(N\\log N)', name: 'Scaling growth', meaning: 'How Quadtree work grows gently as jams multiply.', unit: 'ratio (ops)', color: '#34d399' },
      ],
      assumptions: 'Vehicles spread across space rather than stacked on the exact same pixel.',
      liveLinkNote: 'Click inside the bench grid to drop dense clusters and watch boxes split live.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'carCount', effect: 'Spawns more vehicles to widen the brute-force vs. Quadtree gap.' },
        { controlId: 'queryR', effect: 'Grows or shrinks the sensor search circle.' },
      ],
      whatToWatch: 'Compare Brute Checks vs. Quadtree Checks in the telemetry strip.',
      takeaway: 'Smart data structures unlock real-time autonomy with zero accuracy compromise.',
    },
    commonMistakes: [
      { myth: '“Quadtrees take sloppy shortcuts and sometimes miss a nearby car.”', reality: 'Not a chance! Any box whose edge even touches our search circle gets opened and checked—so the answer matches brute force 100% identically.' },
      { myth: '“Checking every car pair one by one is fast enough forever.”', reality: 'Double the cars and checks quadruple; jump to 10× more traffic and it gets 100× slower! Smart pruning saves the day.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What does a Spatial Quadtree skip to beat O(N²) brute-force checks?',
        options: [
          { label: 'Nearby cars inside the circle', isCorrect: false, feedback: 'Close obstacles are always checked.' },
          { label: 'Empty boxes outside circle', isCorrect: true, feedback: 'Correct! Distant empty boxes are pruned in one test.' },
          { label: 'Painted white lane markings', isCorrect: false, feedback: 'Unrelated to spatial indexing.' },
          { label: 'Highway speed limit signs', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Think of looking only in the room where you dropped your keys.',
      },
      {
        type: 'predict',
        prompt: 'If traffic density increases by 10×, roughly how much slower does brute-force pairwise checking get?',
        options: [
          { label: 'About 10× slower', isCorrect: false, feedback: 'Only linear loops grow 10×.' },
          { label: 'About 100× slower', isCorrect: true, feedback: 'Yes! Because 10² = 100.' },
          { label: 'No speed change', isCorrect: false, feedback: 'Checking every pair scales quadratically.' },
        ],
        hint: 'Square the factor 10.',
      },
    ],
    nextLessonBridge: 'Next, Lesson 3.2 puts 24 IDM cars in a ring to watch how one harmless brake tap spawns a backward phantom traffic jam.',
  },

  '3.2': {
    whyItMatters:
      'Ever crawled through a maddening standstill jam, reached the front, and found… literally nothing? No crash, no fallen tree! That mysterious backward shockwave pops right out of bumper-to-bumper human following habits.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real 24-car Intelligent Driver Model (IDM) circular highway simulation.',
    startFromWhatYouKnow: [
      'Picture 24 cars cruising happily around a giant circle. Car #1 sees nothing—just taps its brake lightly for half a blink.',
      'Car #2 is tailgating way too closely, so it panics and brakes slightly harder. Car #3 brakes harder still—until Car #7 comes to a dead stop!',
      'Here’s the mind-bending part: every car still creeps forward, yet the red traffic jam rolls backward around the ring like a ghost wave!',
    ],
    animatedDiagramId: 'idm-wave',
    stepByStepTerms: [
      { simpleIdea: 'How many seconds of breathing room you leave behind the bumper ahead.', whyNeeded: 'Bigger breathing room literally swallows tiny brake taps before they snow-ball into jams.', everydayExample: 'Counting "one-thousand-one, one-thousand-two" instead of glued bumper-to-bumper.', formalName: 'Time Headway (T)' },
      { simpleIdea: 'A maddening standstill jam that marches backward even with zero crashes or cones.', whyNeeded: 'Proves calm spacing beats aggressive tailgating for getting everyone home faster.', everydayExample: 'Finally escaping a Bengaluru ORR crawl and discovering literally nothing blocking the road!', formalName: 'Phantom Traffic Wave' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Desired Spacing at 72 km/h (20 m/s)',
        scenario: 'Compare tailgating (T = 0.8 s) vs. calm headway (T = 1.8 s) with minimum jam gap s₀ = 3 m.',
        given: ['v = 20 m/s', 'Jam gap s₀ = 3 m'],
        find: 'Desired gap s* when matching speed.',
        steps: [
          { stepTitle: 'Tailgater (0.8 s)', explanation: 'Add s₀ + v·T.', mathLatex: 's^* = 3 + 20 \\times 0.8 = 19\\text{ m}' },
          { stepTitle: 'Calm driver (1.8 s)', explanation: 'Cushions waves cleanly.', mathLatex: 's^* = 3 + 20 \\times 1.8 = 39\\text{ m}' },
        ],
        result: 'Calm spacing adds a 20 m shock-absorber buffer.',
        sanityCheck: 'One calm car can literally absorb and erase a braking wave behind it!',
      },
      {
        title: 'Example 2 · Free-Road Cruise Term',
        scenario: 'Open highway (s huge) so interaction term vanishes. At v = v₀:',
        given: ['v = v₀'],
        find: 'Acceleration a.',
        steps: [
          { stepTitle: 'Plug v/v₀ = 1', explanation: 'Target speed reached.', mathLatex: 'a = a_{\\max}(1 - 1^4 - 0) = 0\\text{ m/s}^2' },
        ],
        result: 'Smoothly holds target speed with zero overshoot.',
        sanityCheck: 'IDM transitions effortlessly between open cruising and dense queues.',
      },
    ],
    formula: {
      problemSolved: 'Models smooth, human-like car-following acceleration from open highway down to standstill jams.',
      latex: 'a = a_{\\max}\\left[1 - \\left(\\frac{v}{v_0}\\right)^{\\delta} - \\left(\\frac{s^*(v,\\,\\Delta v)}{s}\\right)^2\\right]',
      plainReading: 'Unit 404 accelerates gently toward cruise speed—unless actual gap s shrinks smaller than cozy desired gap s*, which pushes the subtracted brake term huge. Give everyone slightly wider spacing and tiny taps vanish harmlessly!',
      symbols: [
        { symbolLatex: 'v_0', name: 'Free-flow speed', meaning: 'Target cruise pace when road is empty.', unit: 'm/s', color: '#38bdf8' },
        { symbolLatex: 's', name: 'Actual gap', meaning: 'Bumper-to-bumper metres to car ahead.', unit: 'm', color: '#34d399' },
        { symbolLatex: 's^*', name: 'Desired gap', meaning: 'Grows with speed and time headway T.', unit: 'm', color: '#d98a4a' },
        { symbolLatex: '\\delta', name: 'Smoothness exponent', meaning: 'Typically 4 for gentle speed approach.', unit: 'count', color: '#a78bfa' },
      ],
      assumptions: 'Single-lane following without sudden lane changes.',
      liveLinkNote: 'Trigger a brake tap at T = 0.9 s, then lift T ≥ 1.8 s to watch the jam dissolve.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'headwayT', effect: 'Adjusts every driver’s following time gap.' },
        { controlId: 'tapBrake', effect: 'Briefly taps one car’s brake to inject a disturbance.' },
      ],
      whatToWatch: 'Follow the crimson cluster rolling counterclockwise around the ring.',
      takeaway: 'Generous headway dissolves traffic waves far better than aggressive braking.',
    },
    commonMistakes: [
      { myth: '“A highway standstill always means there was a crash or cone ahead.”', reality: 'Nope! Pack cars tightly with tiny reaction gaps and one harmless brake tap creates a 2 km jam all by itself.' },
      { myth: '“The jam wave moves forward with the cars.”', reality: 'It actually marches backward against traffic flow—cars escape out the front while new cars pile into the back!' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'When a phantom traffic jam forms with no crash, which way does the jam wave move?',
        options: [
          { label: 'Forward faster than cars', isCorrect: false, feedback: 'Cars exit the front of a jam while new cars join the back.' },
          { label: 'Backward against traffic', isCorrect: true, feedback: 'Correct! The red slowdown ripples upstream behind the cars.' },
          { label: 'Sideways across all lanes', isCorrect: false, feedback: 'It moves along the lane itself.' },
          { label: 'Frozen at a fixed marker', isCorrect: false, feedback: 'Its edge moves upstream steadily.' },
        ],
        hint: 'Watch which way the red dots travel on the 24-car ring.',
      },
      {
        type: 'predict',
        prompt: 'What happens if drivers raise their following headway T from 0.8 s to 1.8 s?',
        options: [
          { label: 'The wave gets sharper and bigger', isCorrect: false, feedback: 'Extra gap absorbs disturbances instead of amplifying them.' },
          { label: 'The ripple fades to smooth flow', isCorrect: true, feedback: 'Yes! Space acts like a highway shock absorber.' },
          { label: 'All cars brake to a dead standstill', isCorrect: false, feedback: 'All cars still roll forward cleanly.' },
        ],
        hint: 'Think of leaving extra room to slow gently instead of slamming brakes.',
      },
    ],
    nextLessonBridge: 'Lesson 3.3 decides when to leave a slow lane politely using the MOBIL rule.',
  },

  '3.3': {
    whyItMatters:
      'Cutting in front of a heavy city bus just to save yourself one single second turns you into the highway bully—and forces 40 standing passengers to grab the poles! MOBIL puts everyday road manners straight into math.',
    fidelity: 'simplified-model',
    fidelityNote: 'Exact MOBIL incentive inequality comparing self gain against neighbor braking.',
    startFromWhatYouKnow: [
      'Imagine rushing home and squeezing into a tiny slot right in front of a packed city bus just to save yourself one single second. You win one second—while 40 standing passengers fly into the grab-poles!',
      'MOBIL asks Unit 404 two refreshingly fair questions before every lane change: "How much faster will I go?" and "Will I make the poor vehicle behind me slam its brakes?"',
      'Politeness dial p sets your personality: 0 means pure highway bully, 0.5 means thoughtful neighbor, and 1.0 means ultra-courteous!',
    ],
    animatedDiagramId: 'mobil-courtesy',
    stepByStepTerms: [
      { simpleIdea: 'How much extra room and acceleration you personally win by switching lanes.', whyNeeded: 'Stops silly zig-zagging just to move half a car length ahead.', everydayExample: 'Pulling calmly past a chugging tractor onto a wide empty lane.', formalName: 'Self Gain (Δa_self)' },
      { simpleIdea: 'A kindness dial deciding how much you care about the car behind you.', whyNeeded: 'Turns raw selfish weaving into smooth, predictable highway manners.', everydayExample: 'Holding back for two seconds so a speeding bus doesn’t have to lock its brakes.', formalName: 'Politeness Factor (p)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Selfish Cut-In (p = 0)',
        scenario: 'You gain +1.5 m/s², but the new trailing car loses −4.0 m/s². Threshold Δa_th = 0.2.',
        given: ['Self gain = +1.5', 'Neighbor impact = −4.0', 'Politeness p = 0'],
        find: 'MOBIL incentive score.',
        steps: [
          { stepTitle: 'Ignore neighbor when p = 0', explanation: 'Multiply −4.0 by 0.', mathLatex: '1.5 + 0 \\times (-4.0) = +1.5 > 0.2' },
        ],
        result: 'Approved — even though it forces a harsh cut-in!',
        sanityCheck: 'Selfish p = 0 explains why aggressive weaving triggers chain braking.',
      },
      {
        title: 'Example 2 · Polite Driver (p = 0.5)',
        scenario: 'Exact same situation, now p = 0.5.',
        given: ['Self gain = +1.5', 'Neighbor impact = −4.0', 'Politeness p = 0.5'],
        find: 'New incentive score.',
        steps: [
          { stepTitle: 'Weight neighbor half', explanation: '0.5 × (−4.0) = −2.0.', mathLatex: '1.5 + 0.5 \\times (-4.0) = -0.5 < 0.2' },
        ],
        result: 'Rejected! Wait peacefully for a wider gap.',
        sanityCheck: 'Courteous driving keeps overall traffic flowing smoothly.',
      },
    ],
    formula: {
      problemSolved: 'Decides whether a lane change helps overall highway progress fairly without forcing harsh braking behind.',
      latex: '\\Delta a_{\\text{self}} + p\\,(\\Delta a_{\\text{newBack}} + \\Delta a_{\\text{oldBack}}) > \\Delta a_{\\text{th}}',
      plainReading: 'Add your own speed-up gain to politeness p times how happy (or annoyed!) the cars behind you become. Slide p to 0 and you ignore everyone else; raise p higher and rude cut-ins get politely rejected!',
      symbols: [
        { symbolLatex: '\\Delta a_{\\text{self}}', name: 'Your gain', meaning: 'Acceleration improvement after shifting lanes.', unit: 'm/s²', color: '#38bdf8' },
        { symbolLatex: 'p', name: 'Politeness', meaning: '0 = selfish, 0.5 = balanced, 1 = very polite.', unit: 'ratio', color: '#34d399' },
        { symbolLatex: '\\Delta a_{\\text{th}}', name: 'Change threshold', meaning: 'Prevents pointless rapid weaving.', unit: 'm/s²', color: '#d98a4a' },
      ],
      assumptions: 'Trailing vehicle deceleration must also stay within safe emergency braking limits.',
      liveLinkNote: 'Slide politeness from 0.0 to 0.7 on the bench to watch the same cut-in flip from allowed to blocked.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'politeness', effect: 'Shifts between selfish weaving and courteous driving.' },
        { controlId: 'selfGain', effect: 'Changes how blocked the current lane feels.' },
      ],
      whatToWatch: 'Check the live approval badge as p crosses 0.4–0.6.',
      takeaway: 'Good autonomous cars cooperate with surrounding traffic instead of fighting it.',
    },
    commonMistakes: [
      { myth: '“High politeness traps the car stuck behind slow trucks forever.”', reality: 'Not at all! When the neighboring lane is genuinely wide open, nobody behind has to brake—so overtakes glide right through!' },
      { myth: '“Constantly darting between lanes always gets you there fastest.”', reality: 'Weaving forces chain-reaction braking behind you, sparks traffic waves, and multiplies close-call risk.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'In MOBIL, what happens when the politeness factor p is set to 0?',
        options: [
          { label: 'The car refuses to change lanes', isCorrect: false, feedback: 'Actually it changes lanes more aggressively.' },
          { label: 'It ignores trailing traffic', isCorrect: true, feedback: 'Correct! Neighbor terms multiply by zero.' },
          { label: 'It slows down at every junction', isCorrect: false, feedback: 'Unrelated to driving direction.' },
          { label: 'It locks its brakes on curves', isCorrect: false, feedback: 'Safety limits remain separate.' },
        ],
        hint: 'Set p = 0 in the inequality and see which term disappears.',
      },
      {
        type: 'predict',
        prompt: 'Why is there a positive minimum threshold Δa_th on the right side?',
        options: [
          { label: 'To stop jittery lane weaves', isCorrect: true, feedback: 'Yes — hysteresis keeps highway driving calm and decisive.' },
          { label: 'To raise city fuel burn rate', isCorrect: false, feedback: 'Fewer unnecessary weaves actually save energy.' },
          { label: 'To double highway top speed', isCorrect: false, feedback: 'Threshold only filters marginal lane shifts.' },
        ],
        hint: 'Would you swerve across lanes just to go 0.1 km/h faster?',
      },
    ],
    nextLessonBridge: 'Lesson 3.4 turns lane changes into a rock-solid 5-node state machine with an emergency Abort Guard.',
  },

  '3.4': {
    whyItMatters:
      'Picture changing lanes halfway across when a speedy scooter dives right into your open slot! A confused car freezes straddling the painted line—while a Finite State Machine fires its ABORT guard and tucks calmly back home.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Live 5-node behavioral state machine with abort transition guard.',
    startFromWhatYouKnow: [
      'Think of a regular traffic light: Green, Yellow, Red. It knows one clear job at a time instead of flashing all three bulbs in a panic!',
      'Unit 404 uses that same tidy idea for overtaking: Cruise → Prepare → Change Lane → Hold.',
      'And if a sneaky scooter zooms straight into the open slot halfway through? The ABORT guard calmly tucks the car right back into its safe home lane!',
    ],
    animatedDiagramId: 'fsm-abort',
    stepByStepTerms: [
      { simpleIdea: 'A clean checklist of driving moods with strict rules for switching between them.', whyNeeded: 'Prevents tangled, confused "half-turning, half-staying" behavior.', everydayExample: 'A neat flowchart: Cruise, Prepare, Change Lane, Hold, or Abort.', formalName: 'Finite State Machine (FSM)' },
      { simpleIdea: 'Giving "start" and "cancel" two slightly different gap lines so the car doesn’t flip-flop.', whyNeeded: 'Stops nervous steering flicker when a gap sits right on the borderline.', everydayExample: 'A room AC waiting an extra degree before clicking off and on again.', formalName: 'Hysteresis' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Normal Overtake Transition',
        scenario: 'Slow leader triggers PREPARE; side gap is 15 m (> 8 m safe threshold).',
        given: ['Lead slowness = 70%', 'Side gap = 15 m', 'Abort threshold = 6 m'],
        find: 'Next active state.',
        steps: [
          { stepTitle: 'Check guard', explanation: 'Gap 15 m cleanly clears both start and abort margins.', mathLatex: '15\\text{ m} > 8\\text{ m} \\Rightarrow \\text{LANE CHANGE}' },
        ],
        result: 'Smoothly transitions into LANE CHANGE.',
        sanityCheck: 'Clear states make logs easy for engineers and riders to understand.',
      },
      {
        title: 'Example 2 · Mid-Maneuver Scooter Cut-In',
        scenario: 'During LANE CHANGE, a scooter darts in shrinking side gap to 4 m (< 6 m).',
        given: ['Active state = LANE CHANGE', 'Side gap = 4 m'],
        find: 'Guard action.',
        steps: [
          { stepTitle: 'Trigger abort rule', explanation: 'Pinched gap fires immediate return transition.', mathLatex: '4\\text{ m} < 6\\text{ m} \\Rightarrow \\text{ABORT RETURN}' },
        ],
        result: 'Unit 404 calmly pulls back into its original lane.',
        sanityCheck: 'Dedicated abort guards prevent dangerous side-swipes.',
      },
    ],
    formula: {
      problemSolved: 'Guarantees safe fallback transitions whenever a planned maneuver loses clearance midway.',
      latex: '\\text{nextState} = \\begin{cases} \\text{ABORT\\_RETURN} & \\text{if } d_{\\text{side}} < d_{\\text{abort}} \\\\ \\text{LANE\\_CHANGE} & \\text{if } d_{\\text{side}} \\ge d_{\\text{enter}} \\\\ \\text{HOLD} & \\text{otherwise} \\end{cases}',
      plainReading: 'Use two separate gap lines: a tight line that instantly yells "Abort back home!" and a wider line before starting a lane change. That middle cushion stops the car from flickering nervously ("go—wait—go—wait!").',
      symbols: [
        { symbolLatex: 'd_{\\text{side}}', name: 'Side gap', meaning: 'Free metres beside target lane.', unit: 'm', color: '#38bdf8' },
        { symbolLatex: 'd_{\\text{abort}}', name: 'Abort threshold', meaning: 'Tight safety line triggering retreat.', unit: 'm', color: '#f43f5e' },
        { symbolLatex: 'd_{\\text{enter}}', name: 'Enter threshold', meaning: 'Wider line required to begin overtaking.', unit: 'm', color: '#34d399' },
      ],
      assumptions: 'Sensors keep tracking adjacent lane continuously during lane shifts.',
      liveLinkNote: 'Open side gap ≥ 14 m to trigger LANE CHANGE, then pinch it ≤ 5 m to watch ABORT fire.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'leadSlow', effect: 'Makes the car ahead crawl slower so overtaking looks worthwhile.' },
        { controlId: 'sideGap', effect: 'Opens or pinches the neighboring lane space.' },
      ],
      whatToWatch: 'Follow the highlighted node moving around the 5-state diagram.',
      takeaway: 'Always design an abort exit before committing to any lane change.',
    },
    commonMistakes: [
      { myth: '“Using one single gap number for both Start and Abort is simpler and better.”', reality: 'Any tiny rain wobble near that line makes the car twitch "go! cancel! go! cancel!" — having a cushion band fixes it completely.' },
      { myth: '“Once you start shifting lanes, you have to commit no matter what.”', reality: 'Backing out smoothly saves bumpers whenever traffic dives into your blind spot unexpectedly.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does a lane-change state machine require a dedicated ABORT guard?',
        options: [
          { label: 'To draw cleaner map arrows', isCorrect: false, feedback: 'It is a critical safety transition.' },
          { label: 'To abort if side gap closes', isCorrect: true, feedback: 'Correct! Never stay trapped straddling two lanes.' },
          { label: 'To complete turns even faster', isCorrect: false, feedback: 'Abort prioritizes safety over speed.' },
          { label: 'To mute all cockpit audio cues', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Imagine a fast scooter appearing beside you right as you start shifting.',
      },
      {
        type: 'predict',
        prompt: 'If enter threshold is 10 m and abort threshold is 6 m, why is there a 4 m gap between them?',
        options: [
          { label: 'To stop flicker toggling lanes', isCorrect: true, feedback: 'Yes — that deadband is hysteresis!' },
          { label: 'It was an accidental code typo', isCorrect: false, feedback: 'It is deliberate control engineering.' },
          { label: 'To make turning radii wider', isCorrect: false, feedback: 'Unrelated to steering radius.' },
        ],
        hint: 'Think of how a home AC avoids clicking on and off every second.',
      },
    ],
    nextLessonBridge: 'Lesson 3.5 shows how A* uses a smart compass heuristic to slash grid search work around barricades.',
  },

  '3.5': {
    whyItMatters:
      'Searching blindly in every direction explores tons of useless empty tarmac behind you—like walking south when your bakery sits straight north! A* adds a smart compass guess so it hunts eagerly toward the goal while still promising the shortest path.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real BFS, Dijkstra, and A* graph search running live on click-painted barricade grids.',
    startFromWhatYouKnow: [
      'Pour water on a flat tile floor and it floods equally in every direction—that’s BFS/Dijkstra: guaranteed to hit the exit along the shortest path, yet wastes tons of effort checking empty space backward!',
      'Now hand the search a tiny compass pointing toward the goal. Each step picks the tile with the smallest "walked so far + straight-line guess left"—that’s A*!',
      'A Binary Min-Heap is simply a neat tray that hands A* the smallest ticket instantly instead of digging through a messy pile.',
    ],
    animatedDiagramId: 'astar-heap',
    stepByStepTerms: [
      { simpleIdea: 'How many steps you have already walked from the start.', whyNeeded: 'Keeps A* honest so it picks truly short routes.', everydayExample: 'Looking down at your pedometer count through a maze.', formalName: 'Cost-to-Come g(n)' },
      { simpleIdea: 'A quick realistic guess of how many steps remain straight to the finish.', whyNeeded: 'Aims exploration eagerly toward the exit instead of wandering backward.', everydayExample: 'Spotting the glowing green EXIT sign across a crowded shopping mall.', formalName: 'Heuristic h(n)' },
      { simpleIdea: 'A super-tidy priority tray that always puts the smallest score right on top.', whyNeeded: 'Saves huge time on big city maps without hunting through every tile.', everydayExample: 'Grabbing the lowest numbered token sitting right at the front of the queue.', formalName: 'Binary Min-Heap' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Comparing Two Squares',
        scenario: 'Goal is east. Square A walked 4 steps east (h = 6). Square B walked 4 steps west (h = 14).',
        given: ['Square A: g=4, h=6', 'Square B: g=4, h=14'],
        find: 'Which square A* explores first.',
        steps: [
          { stepTitle: 'Compute f = g + h', explanation: 'Add actual steps + remaining guess.', mathLatex: 'f(A) = 4 + 6 = 10 \\qquad f(B) = 4 + 14 = 18' },
        ],
        result: 'A* picks Square A immediately — never wasting time exploring backward!',
        sanityCheck: 'Dijkstra ignores h, giving both squares score 4 and exploring both needlessly.',
      },
      {
        title: 'Example 2 · Why Admissibility Matters',
        scenario: 'Straight-line distance never overestimates real maze travel.',
        given: ['Real remaining ≥ straight line'],
        find: 'Effect on optimality.',
        steps: [
          { stepTitle: 'Guaranteed shortest', explanation: 'If h never exaggerates cost, the first goal pop is provably optimal.' },
        ],
        result: 'Fast AND mathematically shortest.',
        sanityCheck: 'Cranking heuristic weight > 1 speeds search up further, though paths may bend slightly longer.',
      },
    ],
    formula: {
      problemSolved: 'Finds the shortest obstacle-free route while skipping irrelevant dead-end space.',
      latex: 'f(n) = g(n) + w \\cdot h(n)',
      plainReading: 'Every tile gets a quick total score: distance already driven (g) plus a realistic guess of distance left (h) multiplied by compass dial w. Drop w to 0 and the compass turns off; keep w = 1 for fast, guaranteed-shortest routing!',
      symbols: [
        { symbolLatex: 'g(n)', name: 'Cost so far', meaning: 'Exact distance travelled from start.', unit: 'cells', color: '#38bdf8' },
        { symbolLatex: 'h(n)', name: 'Goal guess', meaning: 'Optimistic remaining distance estimate.', unit: 'cells', color: '#34d399' },
        { symbolLatex: 'w', name: 'Heuristic weight', meaning: '0 = Dijkstra, 1 = optimal A*, >1 = greedy.', unit: 'ratio', color: '#d98a4a' },
      ],
      assumptions: 'Non-negative edge weights and admissible h(n) when w = 1.',
      liveLinkNote: 'Paint walls directly on the grid canvas, then flip between BFS (0), Dijkstra (1), and A* (2).',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'algo', effect: 'Switches between BFS (0), Dijkstra (1), and A* (2).' },
        { controlId: 'weightH', effect: 'Adjusts how aggressively the heuristic compass pulls search.' },
      ],
      whatToWatch: 'Compare visited cell counts between BFS and A* around your painted wall.',
      takeaway: 'Good heuristics slash search work drastically without sacrificing optimality.',
    },
    commonMistakes: [
      { myth: '“A* cheats by cutting straight through barricade walls.”', reality: 'Nope—walls stay totally solid! It simply skips wandering lazily in the wrong direction away from the finish line.' },
      { myth: '“Cranking the goal guess super huge always finds the shortest route.”', reality: 'Exaggerate the guess too much and A* gets impatient, grabbing the first okay detour and potentially missing a shorter path!' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'How does A* typically visit far fewer cells than Dijkstra on open grids?',
        options: [
          { label: 'It cuts right through walls', isCorrect: false, feedback: 'Blocked cells remain strictly impassable.' },
          { label: 'It adds heuristic h(n)', isCorrect: true, feedback: 'Correct! Focusing search forward avoids wasted flooding.' },
          { label: 'It picks neighbors at random', isCorrect: false, feedback: 'A* is completely deterministic.' },
          { label: 'It ignores past cost g(n)', isCorrect: false, feedback: 'Ignoring g(n) becomes greedy search, not A*.' },
        ],
        hint: 'Look at the extra term inside f(n) = g(n) + h(n).',
      },
      {
        type: 'predict',
        prompt: 'Setting heuristic weight w = 0 inside A* turns it into which classic algorithm?',
        options: [
          { label: 'Dijkstra’s search', isCorrect: true, feedback: 'Yes — f(n) reduces strictly to g(n)!' },
          { label: 'Greedy best-first', isCorrect: false, feedback: 'It remains fully ordered by g(n).' },
          { label: 'Kalman filtering', isCorrect: false, feedback: 'Different branch of robotics completely.' },
        ],
        hint: 'Remove h(n) from f(n) = g(n) + h(n).',
      },
    ],
    nextLessonBridge: 'Lesson 3.6 unrolls curvy highways into flat Frenet (s, d) ribbons so smooth lane-change curves become effortless.',
  },

  '3.6': {
    whyItMatters:
      'Drawing graceful overtake curves directly on a twisting coastal bridge is a trigonometry headache. Unrolling the road straight like a flat yoga mat (s along, d across) makes comparing five smooth lanes lightning fast!',
    fidelity: 'real-algorithm',
    fidelityNote: 'Live dual-view curved world (x, y) linked to flat Frenet (s, d) lattice arcs.',
    startFromWhatYouKnow: [
      'Imagine grabbing both ends of a twisty Sea Link highway ribbon and ironing it flat onto your kitchen table! Forward along the road is s; sideways across lanes is d.',
      'On that flat strip, sketching five smooth overtake curves takes two lines of easy math—pick the cheapest open curve, then wrap it straight back onto the real curved bridge!',
    ],
    animatedDiagramId: 'frenet-unroll',
    stepByStepTerms: [
      { simpleIdea: 'Distance driven forward along the road’s middle stripe.', whyNeeded: 'Tracks progress effortlessly even around giant sweeping bridges.', everydayExample: 'Milestone posts ticking "km 12, km 13, km 14" along the expressway.', formalName: 'Longitudinal Coordinate (s)' },
      { simpleIdea: 'How many metres left or right of the painted center stripe you sit.', whyNeeded: 'Turns lane choice into one crystal-clear number no matter which way the road bends.', everydayExample: 'Saying "move into Lane 2" instead of shouting compass angles.', formalName: 'Lateral Offset (d)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Scoring Two Candidate Paths',
        scenario: 'Stay straight behind slow truck (collision cost 100) vs. gentle lane shift (jerk 2, offset 3.5).',
        given: ['w_j = 1.0, w_d = 0.5, w_obs = 100'],
        find: 'Total Frenet cost J.',
        steps: [
          { stepTitle: 'Blocked lane', explanation: 'Collision dominates.', mathLatex: 'J_{\\text{stay}} = 100' },
          { stepTitle: 'Clean overtake', explanation: 'Tiny jerk + gentle offset cost.', mathLatex: 'J_{\\text{pass}} = 2 + 0.5(3.5)^2 \\approx 8.1' },
        ],
        result: '8.1 beats 100 easily — smooth overtake wins immediately!',
        sanityCheck: 'Tuning weights lets engineers trade smoothness against eagerness to pass.',
      },
      {
        title: 'Example 2 · Bending Back Onto Sea Link',
        scenario: 'At s = 120 m, road centerline bends rightward. Target offset d = −3.5 m.',
        given: ['Road sample (x, y, yaw) at s = 120 m', 'Normal vector perpendicular to yaw'],
        find: 'World target point.',
        steps: [
          { stepTitle: 'Offset perpendicular', explanation: 'Step −3.5 m along road normal.', mathLatex: '(x_w, y_w) = (x_c, y_c) + d\\cdot(-\\sin\\psi,\\; \\cos\\psi)' },
        ],
        result: 'Smooth flat curve wraps seamlessly around any S-bend.',
        sanityCheck: 'That exact math drives Proving Ground’s classical lane planner right now.',
      },
    ],
    formula: {
      problemSolved: 'Scores smooth candidate highway trajectories cleanly by balancing comfort, centering, speed, and safety.',
      latex: 'J = w_j\\,\\text{Jerk} + w_d\\,d^2 + w_{\\text{obs}}\\,\\text{Collision} + w_v\\,(v - v_0)^2',
      plainReading: 'Add up weighted "annoyance points" for bumpy turns, drifting off-center, brushing near obstacles, and lagging behind target speed. Raise any weight to make Unit 404 care extra hard about that habit—lowest score always wins!',
      symbols: [
        { symbolLatex: 's', name: 'Along-road distance', meaning: 'Forward progress along centerline.', unit: 'm', color: '#38bdf8' },
        { symbolLatex: 'd', name: 'Cross-lane offset', meaning: 'Left/right shift from centerline.', unit: 'm', color: '#34d399' },
        { symbolLatex: 'J', name: 'Trajectory cost', meaning: 'Lowest J wins the active cyan ribbon.', unit: 'score', color: '#d98a4a' },
      ],
      assumptions: 'Road curvature remains continuous and well-mapped ahead.',
      liveLinkNote: 'Increase curvature ≥ 80% on the bench and notice how flat the unrolled Frenet ribbon stays.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'curveAmp', effect: 'Bends the Sea Link road sharply while keeping Frenet flat.' },
        { controlId: 'blockerLane', effect: 'Moves a slow vehicle across lanes to trigger rerouting.' },
      ],
      whatToWatch: 'Compare the curved road beside the flat unrolled coordinate space.',
      takeaway: 'Picking the right coordinate frame turns brutal geometry into simple math.',
    },
    commonMistakes: [
      { myth: '“Frenet offset d works like East and West on a compass.”', reality: 'Nope—d always turns right along with the highway, so d = 0 hugs the center stripe around every bend!' },
      { myth: '“You only check for crashes after picking the smoothest curve.”', reality: 'Dangerous! Every candidate ribbon gets crash-checked first so blocked paths get tossed out immediately.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What do the two coordinates (s, d) represent inside a Frenet highway frame?',
        options: [
          { label: 'Speed and compass direction', isCorrect: false, feedback: 'Those are velocity components.' },
          { label: 'Road distance s and offset d', isCorrect: true, feedback: 'Correct! Unrolling curves simplifies lane planning massively.' },
          { label: 'Steering angle and wind drag', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'Sensor range and glare depth', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Picture unrolling a curved highway ribbon onto a straight desk.',
      },
      {
        type: 'predict',
        prompt: 'In the cost function J, if two arcs are both collision-free, which arc wins?',
        options: [
          { label: 'Lowest jerk, offset & speed cost', isCorrect: true, feedback: 'Yes! Lower J means smoother, faster, better-centered driving.' },
          { label: 'Highest speed regardless of cost', isCorrect: false, feedback: 'We always minimize cost J.' },
          { label: 'Random pick among valid arcs', isCorrect: false, feedback: 'Lattice scoring is deterministic.' },
        ],
        hint: 'Think of J like a penalty score — smaller is better.',
      },
    ],
    nextLessonBridge: 'Lesson 3.7 connects every layer into a 1.2 ms classical stack guarded by a hard TTC Safety Shield.',
  },

  '3.7': {
    whyItMatters:
      'Imagine two giant trucks boxing you in on both sides while the car straight ahead slams its brakes. Steering left or right means a certain smash—that’s the exact moment a rock-solid emergency brake shield must step straight in!',
    fidelity: 'real-algorithm',
    fidelityNote: 'Full classical pipeline timing budget + deterministic box-in TTC override.',
    startFromWhatYouKnow: [
      'Most days, the polite route planner glides calmly around slow trucks with tons of spare room.',
      'Then comes the nightmare box-in ambush: heavy trucks pin both side lanes shut while the car straight ahead slams its brakes! Steering left or right guarantees a smash.',
      'That’s why real engineers park a simple, ultra-reliable emergency brake guardrail right outside the main planner—like a calm driving instructor resting one foot near a spare brake pedal!',
    ],
    animatedDiagramId: 'safety-shield',
    stepByStepTerms: [
      { simpleIdea: 'A simple, unbreakable emergency brake helper standing watch behind every planner.', whyNeeded: 'Catches split-second box-in surprises reliably—even if the main planner gets bold.', everydayExample: 'A circuit breaker flipping off automatically the instant wires get dangerously hot.', formalName: 'Deterministic Safety Shield' },
      { simpleIdea: 'The tiny slice of milliseconds spent seeing, thinking, and steering each frame.', whyNeeded: 'Staying way under 16.6 ms keeps reflexes crisp at 60 frames every second.', everydayExample: 'Finishing every checklist step long before the school bell rings.', formalName: 'Compute Budget' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · 1.2 ms Pipeline Budget vs. 16.6 ms Frame',
        scenario: 'Perception 0.4 ms + Lattice 0.5 ms + Control 0.2 ms + Shield 0.1 ms.',
        given: ['Frame budget at 60 Hz = 16.67 ms', 'Stack total = 1.2 ms'],
        find: 'Headroom remaining.',
        steps: [
          { stepTitle: 'Subtract total', explanation: 'Compare 1.2 ms against 16.67 ms.', mathLatex: '16.67 - 1.2 = 15.47\\text{ ms free (93\\% headroom)}' },
        ],
        result: 'The classical stack runs over 13× faster than required for 60 FPS.',
        sanityCheck: 'Plenty of budget left for rich diagnostics and smooth rendering.',
      },
      {
        title: 'Example 2 · Box-In Ambush Override',
        scenario: 'TTC drops to 0.9 s while both adjacent lanes hold trucks.',
        given: ['TTC = 0.9 s (< 1.2 s)', 'Both sides blocked'],
        find: 'Final actuator command.',
        steps: [
          { stepTitle: 'Evaluate piecewise shield', explanation: 'Condition holds so emergency braking overrides planner.', mathLatex: 'u_{\\text{final}} = -a_{\\max}' },
        ],
        result: 'Full controlled braking — zero blind swerve into side trucks!',
        sanityCheck: 'Never let an optimistic lane shift override a locked escape corridor.',
      },
    ],
    formula: {
      problemSolved: 'Guarantees a hard braking fallback whenever collision margin collapses and no escape lane is open.',
      latex: 'u_{\\text{final}} = \\begin{cases} -a_{\\max} & \\text{if } \\text{TTC} < 1.2\\text{ s and all escape lanes blocked} \\\\ u_{\\text{planner}} & \\text{otherwise} \\end{cases}',
      plainReading: 'Usually the polite route planner drives calmly. The split second crash countdown TTC drops under 1.2 s with every side lane blocked, this rule slams full safe braking automatically—no guessing allowed!',
      symbols: [
        { symbolLatex: 'u_{\\text{final}}', name: 'Final pedal command', meaning: 'Command actually sent to brakes/motor.', unit: 'm/s²', color: '#38bdf8' },
        { symbolLatex: '-a_{\\max}', name: 'Max safe braking', meaning: 'Hard straight-line deceleration inside grip.', unit: 'm/s²', color: '#f43f5e' },
        { symbolLatex: 'u_{\\text{planner}}', name: 'Normal command', meaning: 'Smooth cruise or lane-change choice.', unit: 'm/s²', color: '#34d399' },
      ],
      assumptions: 'Sensors accurately flag adjacent occupied lanes before overriding.',
      liveLinkNote: 'Toggle Box-In Ambush = 1 and compare Shield ON vs. Shield OFF on the bench.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'boxIn', effect: 'Places trucks on both sides and forces a lead slowdown.' },
        { controlId: 'shieldOn', effect: 'Toggles the deterministic TTC brake override.' },
      ],
      whatToWatch: 'Notice the crisp 1.2 ms timing bar and emergency override light.',
      takeaway: 'Every great autonomous stack backs smart planning with simple, ironclad physics shields.',
    },
    commonMistakes: [
      { myth: '“Safety shields are only for old rule-based cars—AI doesn’t need one.”', reality: 'Opposite! Real autonomous cars wrap every learned AI brain inside simple physics safety shields.' },
      { myth: '“Yanking the wheel sideways is always smarter than straight braking.”', reality: 'Swerving blindly into a blocked side lane often trades a smaller bump for a far nastier side-impact crash.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'If cars block both adjacent lanes and the lead car slams its brakes, the TTC shield should:',
        options: [
          { label: 'Swerve blindly into left lane', isCorrect: false, feedback: 'Causes an immediate side collision.' },
          { label: 'Accelerate hard past the truck', isCorrect: false, feedback: 'Makes impact far harder.' },
          { label: 'Apply max controlled braking', isCorrect: true, feedback: 'Correct! Shedding energy straight ahead is safest when boxed in.' },
          { label: 'Turn off sensors and coast down', isCorrect: false, feedback: 'Never fly blind.' },
        ],
        hint: 'When both doors are locked, what reduces impact speed fastest?',
      },
      {
        type: 'predict',
        prompt: 'Why is keeping total stack latency around 1.2 ms instead of 15 ms so valuable?',
        options: [
          { label: 'Cuts blind travel before braking', isCorrect: true, feedback: 'Yes — fast reactions act like extra free metres on the road!' },
          { label: 'Makes graphics look sharper & brighter', isCorrect: false, feedback: 'Latency is about response time, not brightness.' },
          { label: 'Removes gravity and increases grip', isCorrect: false, feedback: 'Physics stay unchanged.' },
        ],
        hint: 'Remember reaction distance d = v × t_lat.',
      },
    ],
    nextLessonBridge: 'Module 3 complete! You have built a full classical self-driving stack. In Module 4, you will teach and evolve digital neural minds.',
  },
};
