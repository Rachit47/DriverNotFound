import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M3: Record<string, DeepLessonContent> = {
  '3.1': {
    whyItMatters:
      'Checking every vehicle against every other vehicle grows explosively as traffic jams thicken. A Spatial Quadtree skips empty tarmac instantly — matching brute-force results bit-for-bit.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real Quadtree spatial index compared live against O(N²) brute-force radius queries.',
    startFromWhatYouKnow: [
      'If you lose your keys in one bedroom, you do not search every house in the entire city — you look only in the right room.',
      'A Quadtree cuts a crowded map into four rectangles whenever a box holds too many cars.',
      'Empty rectangles get skipped completely in a single check, keeping 60 Hz simulation buttery smooth.',
    ],
    animatedDiagramId: 'quadtree-split',
    stepByStepTerms: [
      { simpleIdea: 'Comparing every single pair of cars on the road.', whyNeeded: 'Baseline that slows down rapidly in jams.', everydayExample: '100 people shaking hands with every other person = 4,950 handshakes.', formalName: 'Brute Force O(N²)' },
      { simpleIdea: 'A box-splitting map that zooms in only where cars crowd together.', whyNeeded: 'Cuts neighbor checks dramatically without sacrificing accuracy.', everydayExample: 'Zooming into a busy neighbourhood on a city map.', formalName: 'Spatial Quadtree' },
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
      plainReading: 'All-pairs checking grows roughly with traffic squared; Quadtree pruning grows gently with N times log N.',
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
      { myth: '“Quadtrees approximate and occasionally miss nearby cars.”', reality: 'Any overlapping quadrant is always inspected — results are mathematically exact.' },
      { myth: '“Brute force is fine forever.”', reality: 'Doubling traffic quadruples brute-force frame time.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What does a Spatial Quadtree skip to beat O(N²) brute-force checks?',
        options: [
          { label: 'Close obstacles', isCorrect: false, feedback: 'Close obstacles are always checked.' },
          { label: 'Empty quadrants outside the query radius', isCorrect: true, feedback: 'Correct! Distant empty boxes are pruned in one test.' },
          { label: 'Lane markings', isCorrect: false, feedback: 'Unrelated to spatial indexing.' },
          { label: 'Speed limits', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Think of looking only in the room where you dropped your keys.',
      },
      {
        type: 'predict',
        prompt: 'If traffic density increases by 10×, roughly how much slower does brute-force pairwise checking get?',
        options: [
          { label: '10× slower', isCorrect: false, feedback: 'Only linear loops grow 10×.' },
          { label: 'About 100× slower', isCorrect: true, feedback: 'Yes! Because 10² = 100.' },
          { label: 'No change', isCorrect: false, feedback: 'Checking every pair scales quadratically.' },
        ],
        hint: 'Square the factor 10.',
      },
    ],
    nextLessonBridge: 'Next, Lesson 3.2 puts 24 IDM cars in a ring to watch how one harmless brake tap spawns a backward phantom traffic jam.',
  },

  '3.2': {
    whyItMatters:
      'Have you ever sat in a standstill highway jam only to emerge into completely empty road with no crash? That backward shockwave is built right into human car-following math.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real 24-car Intelligent Driver Model (IDM) circular highway simulation.',
    startFromWhatYouKnow: [
      'When the car ahead taps its brakes slightly, a tailgater behind reacts slightly harder to stay safe.',
      'Each trailing car amplifies the slowdown until someone eventually comes to a complete stop.',
      'Even though every car drives forward, the red jam wave rolls backward around the ring!',
    ],
    animatedDiagramId: 'idm-wave',
    stepByStepTerms: [
      { simpleIdea: 'Preferred safe time gap (in seconds) behind the car ahead.', whyNeeded: 'Directly decides whether jams melt or explode.', everydayExample: 'Leaving a calm 2-second count vs. tailgating at 0.7 seconds.', formalName: 'Time Headway (T)' },
      { simpleIdea: 'A standstill queue that travels backward with zero accident.', whyNeeded: 'Explains why spacing beats racing in dense traffic.', everydayExample: 'The Silk Board accordion crawl.', formalName: 'Phantom Traffic Wave' },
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
      plainReading: 'Acceleration blends wanting to reach free speed v₀ minus braking pressure whenever actual gap s falls below desired gap s*.',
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
      { myth: '“Phantom jams always mean there was an accident ahead.”', reality: 'Short headway spacing alone amplifies tiny ripples into dead stops.' },
      { myth: '“The jam wave travels forward with the cars.”', reality: 'It travels *backward* against traffic flow.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'When a phantom traffic jam forms with no crash, which way does the jam wave move?',
        options: [
          { label: 'Forward faster than cars', isCorrect: false, feedback: 'Cars exit the front of a jam while new cars join the back.' },
          { label: 'Backward against traffic flow', isCorrect: true, feedback: 'Correct! The red slowdown ripples upstream behind the cars.' },
          { label: 'Sideways across lanes', isCorrect: false, feedback: 'It moves along the lane itself.' },
          { label: 'Frozen forever', isCorrect: false, feedback: 'Its edge moves upstream steadily.' },
        ],
        hint: 'Watch which way the red dots travel on the 24-car ring.',
      },
      {
        type: 'predict',
        prompt: 'What happens if drivers raise their following headway T from 0.8 s to 1.8 s?',
        options: [
          { label: 'The wave gets sharper and bigger', isCorrect: false, feedback: 'Extra gap absorbs disturbances instead of amplifying them.' },
          { label: 'The braking ripple dampens out into smooth green flow', isCorrect: true, feedback: 'Yes! Space acts like a highway shock absorber.' },
          { label: 'Cars drive backward', isCorrect: false, feedback: 'All cars still roll forward cleanly.' },
        ],
        hint: 'Think of leaving extra room to slow gently instead of slamming brakes.',
      },
    ],
    nextLessonBridge: 'Lesson 3.3 decides *when* to leave a slow lane politely using the MOBIL rule.',
  },

  '3.3': {
    whyItMatters:
      'Changing lanes to save 1 second for yourself while forcing a trailing bus into emergency braking makes the whole highway more dangerous. MOBIL quantifies courtesy explicitly.',
    fidelity: 'simplified-model',
    fidelityNote: 'Exact MOBIL incentive inequality comparing self gain against neighbor braking.',
    startFromWhatYouKnow: [
      'Before cutting into the next lane, a considerate driver asks two questions: “Do I gain much?” and “Will I make the car behind slam its brakes?”',
      'Politeness factor p sets how strongly you care about neighbors (0 = purely selfish, 0.5 = balanced, 1.0 = ultra courteous).',
    ],
    animatedDiagramId: 'mobil-courtesy',
    stepByStepTerms: [
      { simpleIdea: 'Extra speed-up you gain by moving into the faster lane.', whyNeeded: 'Stops pointless lane weaving for tiny benefits.', everydayExample: 'Escaping a crawling truck to resume cruising.', formalName: 'Self Gain (Δa_self)' },
      { simpleIdea: 'Dial weighing neighbor comfort against your own gain.', whyNeeded: 'Balances traffic flow and safety.', everydayExample: 'Yielding when a trailing car is closing fast.', formalName: 'Politeness Factor (p)' },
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
      plainReading: 'Change lanes only if your gain plus politeness times the impact on trailing neighbors beats a minimum threshold.',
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
      { myth: '“Higher politeness stops the car from ever overtaking.”', reality: 'When the adjacent lane is truly open, neighbor impact is ~0 so overtakes proceed freely.' },
      { myth: '“Changing lanes constantly is always faster.”', reality: 'Weaving triggers waves behind and increases collision exposure.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'In MOBIL, what happens when the politeness factor p is set to 0?',
        options: [
          { label: 'Car never changes lanes', isCorrect: false, feedback: 'Actually it changes lanes *more* aggressively.' },
          { label: 'Car ignores impact on trailing traffic', isCorrect: true, feedback: 'Correct! Neighbor terms multiply by zero.' },
          { label: 'Car reverses', isCorrect: false, feedback: 'Unrelated to driving direction.' },
          { label: 'Brakes lock', isCorrect: false, feedback: 'Safety limits remain separate.' },
        ],
        hint: 'Set p = 0 in the inequality and see which term disappears.',
      },
      {
        type: 'predict',
        prompt: 'Why is there a positive minimum threshold Δa_th on the right side?',
        options: [
          { label: 'To prevent jittery lane changes for tiny negligible gains', isCorrect: true, feedback: 'Yes — hysteresis keeps highway driving calm and decisive.' },
          { label: 'To increase fuel burn', isCorrect: false, feedback: 'Fewer unnecessary weaves actually save energy.' },
          { label: 'To double top speed', isCorrect: false, feedback: 'Threshold only filters marginal lane shifts.' },
        ],
        hint: 'Would you swerve across lanes just to go 0.1 km/h faster?',
      },
    ],
    nextLessonBridge: 'Lesson 3.4 turns lane changes into a rock-solid 5-node state machine with an emergency Abort Guard.',
  },

  '3.4': {
    whyItMatters:
      'What happens if a scooter speeds into your target gap halfway through a lane change? A naive car freezes straddling two lanes — a Finite State Machine aborts cleanly back to safety.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Live 5-node behavioral state machine with abort transition guard.',
    startFromWhatYouKnow: [
      'A traffic light is a simple state machine: Green → Yellow → Red. It never hovers randomly halfway between two states.',
      'Good lane-change code moves cleanly through CRUISE → PREPARE → CHANGE → HOLD.',
      'If a blind-spot vehicle suddenly shrinks the gap, the ABORT guard pulls Unit 404 right back into its safe starting lane.',
    ],
    animatedDiagramId: 'fsm-abort',
    stepByStepTerms: [
      { simpleIdea: 'Clear named modes with strict rules deciding when to switch.', whyNeeded: 'Stops tangled unreadable driving logic.', everydayExample: 'Cruise, Prepare, Change, Hold, Abort.', formalName: 'Finite State Machine (FSM)' },
      { simpleIdea: 'Waiting briefly before switching back so signals stop flickering.', whyNeeded: 'Eliminates nervous wheel hunting.', everydayExample: 'A thermostat that waits 1°C before clicking off.', formalName: 'Hysteresis' },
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
      plainReading: 'Abort immediately if side clearance shrinks below abort threshold; enter lane change only above the wider enter threshold; otherwise hold steady.',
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
      { myth: '“Using one exact threshold for start and abort is cleaner.”', reality: 'Noise near the line causes rapid flickering back and forth — hysteresis prevents it.' },
      { myth: '“Once a car starts shifting, it must finish.”', reality: 'Aborting safely saves collisions when traffic shifts unexpectedly.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does a lane-change state machine require a dedicated ABORT guard?',
        options: [
          { label: 'To draw prettier arrows', isCorrect: false, feedback: 'It is a critical safety transition.' },
          { label: 'To recover safely if a blind-spot vehicle closes the gap', isCorrect: true, feedback: 'Correct! Never stay trapped straddling two lanes.' },
          { label: 'To drive faster', isCorrect: false, feedback: 'Abort prioritizes safety over speed.' },
          { label: 'To mute audio', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Imagine a fast scooter appearing beside you right as you start shifting.',
      },
      {
        type: 'predict',
        prompt: 'If enter threshold is 10 m and abort threshold is 6 m, why is there a 4 m gap between them?',
        options: [
          { label: 'To stop sensor flicker from toggling lane changes on and off', isCorrect: true, feedback: 'Yes — that deadband is hysteresis!' },
          { label: 'A coding typo', isCorrect: false, feedback: 'It is deliberate control engineering.' },
          { label: 'To make turning wider', isCorrect: false, feedback: 'Unrelated to steering radius.' },
        ],
        hint: 'Think of how a home AC avoids clicking on and off every second.',
      },
    ],
    nextLessonBridge: 'Lesson 3.5 shows how A* uses a smart compass heuristic to slash grid search work around barricades.',
  },

  '3.5': {
    whyItMatters:
      'Blindly searching outward in all directions wastes huge time checking empty squares behind you. A* points a smart compass toward the goal while still guaranteeing the shortest path.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Real BFS, Dijkstra, and A* graph search running live on click-painted barricade grids.',
    startFromWhatYouKnow: [
      'Imagine flooding water outward from the start — that is BFS/Dijkstra: guaranteed shortest, yet explores tons of useless area.',
      'Now add a compass estimate pointing toward the goal. Explore squares with the best combined score first — that is A*.',
      'A Binary Min-Heap hands A* the lowest-cost square instantaneously every step.',
    ],
    animatedDiagramId: 'astar-heap',
    stepByStepTerms: [
      { simpleIdea: 'Actual distance already walked from the start.', whyNeeded: 'Keeps paths honestly short.', everydayExample: 'Steps already taken through a maze.', formalName: 'Cost-to-Come g(n)' },
      { simpleIdea: 'Smart straight-line guess of remaining distance to the goal.', whyNeeded: 'Steers search straight toward the exit.', everydayExample: 'Seeing the exit sign across a mall.', formalName: 'Heuristic h(n)' },
      { simpleIdea: 'Priority tray that always pops the smallest score first.', whyNeeded: 'Keeps A* blazingly fast on large maps.', everydayExample: 'Always grabbing the lowest-numbered ticket next.', formalName: 'Binary Min-Heap' },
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
      plainReading: 'Priority equals cost already paid plus weighted straight-line guess toward the goal.',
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
      { myth: '“A* skips obstacles to go faster.”', reality: 'It routes cleanly around walls — it only skips pointless backward cells.' },
      { myth: '“Bigger heuristic weight always gives the shortest route.”', reality: 'Weights > 1 can miss slightly shorter detours.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'How does A* typically visit far fewer cells than Dijkstra on open grids?',
        options: [
          { label: 'It walks through walls', isCorrect: false, feedback: 'Blocked cells remain strictly impassable.' },
          { label: 'It adds heuristic estimate h(n) guiding toward the goal', isCorrect: true, feedback: 'Correct! Focusing search forward avoids wasted flooding.' },
          { label: 'It guesses randomly', isCorrect: false, feedback: 'A* is completely deterministic.' },
          { label: 'It ignores g(n)', isCorrect: false, feedback: 'Ignoring g(n) becomes greedy search, not A*.' },
        ],
        hint: 'Look at the extra term inside f(n) = g(n) + h(n).',
      },
      {
        type: 'predict',
        prompt: 'Setting heuristic weight w = 0 inside A* turns it into which classic algorithm?',
        options: [
          { label: 'Dijkstra’s algorithm', isCorrect: true, feedback: 'Yes — f(n) reduces strictly to g(n)!' },
          { label: 'Random walk', isCorrect: false, feedback: 'It remains fully ordered by g(n).' },
          { label: 'Kalman filter', isCorrect: false, feedback: 'Different branch of robotics completely.' },
        ],
        hint: 'Remove h(n) from f(n) = g(n) + h(n).',
      },
    ],
    nextLessonBridge: 'Lesson 3.6 unrolls curvy highways into flat Frenet (s, d) ribbons so smooth lane-change curves become effortless.',
  },

  '3.6': {
    whyItMatters:
      'Solving smooth overtake arcs directly on twisting X/Y coastal roads is messy trigonometry. Unrolling the highway into straight (s, d) coordinates makes scoring 5 candidate lanes instant.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Live dual-view curved world (x, y) linked to flat Frenet (s, d) lattice arcs.',
    startFromWhatYouKnow: [
      'Imagine ironing a curved ribbon flat onto a table: along-the-ribbon is s, and left/right across lanes is d.',
      'Draft smooth candidate curves on the flat ribbon, pick the cheapest clear curve, then wrap it right back onto the curved road!',
    ],
    animatedDiagramId: 'frenet-unroll',
    stepByStepTerms: [
      { simpleIdea: 'Metres driven forward along the road centerline.', whyNeeded: 'Measures progress regardless of curves.', everydayExample: 'Highway kilometre stones.', formalName: 'Longitudinal Coordinate (s)' },
      { simpleIdea: 'Metres left or right from the painted center line.', whyNeeded: 'Turns lane choice into one simple number.', everydayExample: 'Lane 1 sits at d = −3.5 m, Lane 2 at d = 0 m.', formalName: 'Lateral Offset (d)' },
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
      plainReading: 'Total cost adds weighted jerk discomfort, straying from lane center, obstacle risk, and missing target speed.',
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
      { myth: '“Frenet d means compass East/West.”', reality: 'd always stays perpendicular to the local road direction.' },
      { myth: '“Collision checks only happen on the winning arc.”', reality: 'Every candidate arc gets scored before picking the winner.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What do the two coordinates (s, d) represent inside a Frenet highway frame?',
        options: [
          { label: 'Speed and direction', isCorrect: false, feedback: 'Those are velocity components.' },
          { label: 'Distance along the road (s) and sideways lane offset (d)', isCorrect: true, feedback: 'Correct! Unrolling curves simplifies lane planning massively.' },
          { label: 'Steering and drag', isCorrect: false, feedback: 'Unrelated.' },
          { label: 'Sensor and depth', isCorrect: false, feedback: 'Unrelated.' },
        ],
        hint: 'Picture unrolling a curved highway ribbon onto a straight desk.',
      },
      {
        type: 'predict',
        prompt: 'In the cost function J, if two arcs are both collision-free, which arc wins?',
        options: [
          { label: 'The one with the lowest combined jerk, offset, and speed error cost', isCorrect: true, feedback: 'Yes! Lower J means smoother, faster, better-centered driving.' },
          { label: 'The highest cost arc', isCorrect: false, feedback: 'We always minimize cost J.' },
          { label: 'Chosen randomly', isCorrect: false, feedback: 'Lattice scoring is deterministic.' },
        ],
        hint: 'Think of J like a penalty score — smaller is better.',
      },
    ],
    nextLessonBridge: 'Lesson 3.7 connects every layer into a 1.2 ms classical stack guarded by a hard TTC Safety Shield.',
  },

  '3.7': {
    whyItMatters:
      'What happens when two trucks box you in from both sides and the car ahead slams its brakes? Lane changes become illegal — a tiny deterministic Safety Shield must step in immediately.',
    fidelity: 'real-algorithm',
    fidelityNote: 'Full classical pipeline timing budget + deterministic box-in TTC override.',
    startFromWhatYouKnow: [
      'A smart planner normally steers around trouble gracefully.',
      'In a box-in ambush, both escape doors are locked — only hard straight braking protects you.',
      'Keeping a simple physics guardrail running *outside* the main planner guarantees a calm last line of defence.',
    ],
    animatedDiagramId: 'safety-shield',
    stepByStepTerms: [
      { simpleIdea: 'Independent physics brake check wrapping every planner.', whyNeeded: 'Catches sudden worst-case ambushes reliably.', everydayExample: 'An automatic fuse tripping before wires overheat.', formalName: 'Deterministic Safety Shield' },
      { simpleIdea: 'Total ms taken across Perception + Planning + Control.', whyNeeded: 'Must stay far under 16.6 ms for 60 Hz responsiveness.', everydayExample: 'Finishing every homework step before the bell rings.', formalName: 'Compute Budget' },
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
      plainReading: 'Apply maximum controlled braking if Time-to-Collision falls under 1.2 seconds with no open side lane; otherwise follow the planner.',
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
      { myth: '“Safety shields can never run alongside AI planners.”', reality: 'Real production stacks wrap *every* learned policy inside physics guardrails.' },
      { myth: '“Swerving blindly beats straight braking.”', reality: 'Blind swerves risk higher-energy side impacts into unseen vehicles.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'If cars block both adjacent lanes and the lead car slams its brakes, the TTC shield should:',
        options: [
          { label: 'Swerve blindly into left lane', isCorrect: false, feedback: 'Causes an immediate side collision.' },
          { label: 'Accelerate forward', isCorrect: false, feedback: 'Makes impact far harder.' },
          { label: 'Apply maximum controlled braking', isCorrect: true, feedback: 'Correct! Shedding energy straight ahead is safest when boxed in.' },
          { label: 'Shut off sensors', isCorrect: false, feedback: 'Never fly blind.' },
        ],
        hint: 'When both doors are locked, what reduces impact speed fastest?',
      },
      {
        type: 'predict',
        prompt: 'Why is keeping total stack latency around 1.2 ms instead of 15 ms so valuable?',
        options: [
          { label: 'Leaves huge safety margin and minimizes blind travel before braking', isCorrect: true, feedback: 'Yes — fast reactions act like extra free metres on the road!' },
          { label: 'Makes graphics brighter', isCorrect: false, feedback: 'Latency is about response time, not brightness.' },
          { label: 'Removes gravity', isCorrect: false, feedback: 'Physics stay unchanged.' },
        ],
        hint: 'Remember reaction distance d = v × t_lat.',
      },
    ],
    nextLessonBridge: 'Module 3 complete! You have built a full classical self-driving stack. In Module 4, you will teach and evolve digital neural minds.',
  },
};
