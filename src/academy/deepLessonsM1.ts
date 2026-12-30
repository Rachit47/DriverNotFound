import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M1: Record<string, DeepLessonContent> = {
  '1.3': {
    whyItMatters:
      'Knowing that a truck sits 25 metres ahead means almost nothing until you know your speed and how fast you react. At highway speed, doubling velocity quadruples the distance needed to stop.',
    fidelity: 'real-physics',
    fidelityNote: 'Exact kinetic-energy stopping distance equation plus reaction latency travel computed live.',
    startFromWhatYouKnow: [
      'A heavy bicycle going twice as fast does not take twice as far to stop — it takes four times as far because moving energy grows with speed squared.',
      'Before brakes even touch the tyres, Unit 404 keeps rolling forward during its sensor and computer delay.',
      'Measuring safety in seconds left (Time-to-Collision) works honestly at both 30 km/h and 120 km/h.',
    ],
    animatedDiagramId: 'stopping-carpet',
    stepByStepTerms: [
      { simpleIdea: 'Metres covered while sensors notice danger and send the brake command.', whyNeeded: 'Zero-delay braking does not exist in real hardware.', everydayExample: 'Rolling 4 metres past a crosswalk while your foot moves from gas to brake.', formalName: 'Reaction Distance' },
      { simpleIdea: 'Metres the tyres need to scrub speed down to zero once braking begins.', whyNeeded: 'Grows fourfold whenever speed doubles.', everydayExample: 'A cricket ball thrown twice as hard skids much farther across grass.', formalName: 'Braking Distance' },
      { simpleIdea: 'Seconds remaining before impact if neither car changes speed.', whyNeeded: 'Turns speed + gap into one urgent countdown.', everydayExample: 'Saying “I have 2 seconds left” feels clearer than “24 metres left.”', formalName: 'Time-to-Collision (TTC)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · 50 km/h City Approach',
        scenario: 'On dry asphalt (μ = 0.85), Unit 404 spots a stalled truck at 50 km/h (13.9 m/s) with 150 ms delay.',
        given: ['v = 13.9 m/s', 'Latency = 0.15 s', 'Dry grip μ = 0.85, g = 9.81 m/s²'],
        find: 'Total stopping distance.',
        steps: [
          { stepTitle: 'Reaction distance', explanation: 'Distance rolled while thinking.', mathLatex: 'd_{\\text{react}} = 13.9 \\times 0.15 \\approx 2.1\\text{ m}' },
          { stepTitle: 'Braking distance', explanation: 'Divide kinetic term by twice μg.', mathLatex: 'd_{\\text{brake}} = \\frac{13.9^2}{2 \\times 0.85 \\times 9.81} \\approx 11.6\\text{ m}' },
        ],
        result: '2.1 + 11.6 = 13.7 m total.',
        sanityCheck: 'A little under 3 car lengths — comfortable at calm city pace.',
      },
      {
        title: 'Example 2 · 100 km/h Expressway Approach (2× Speed)',
        scenario: 'Same road, same brakes, just double the speed to 100 km/h (27.8 m/s).',
        given: ['v = 27.8 m/s', 'Latency = 0.15 s', 'Dry grip μ = 0.85'],
        find: 'Total stopping distance now.',
        steps: [
          { stepTitle: 'Reaction doubles', explanation: 'Rolling twice as fast doubles delay travel.', mathLatex: 'd_{\\text{react}} = 27.8 \\times 0.15 \\approx 4.2\\text{ m}' },
          { stepTitle: 'Braking quadruples', explanation: 'Squaring 2 gives 4× braking distance!', mathLatex: 'd_{\\text{brake}} = \\frac{27.8^2}{2 \\times 0.85 \\times 9.81} \\approx 46.3\\text{ m}' },
        ],
        result: '4.2 + 46.3 = 50.5 m total — almost 4× farther!',
        sanityCheck: 'Never follow at 2× gap when driving 2× faster; energy grows as v².',
      },
    ],
    formula: {
      problemSolved: 'Combines computer delay travel and squared braking energy into total stopping metres.',
      latex: 'd_{\\text{stop}} = v \\cdot t_{\\text{lat}} + \\frac{v^2}{2\\mu g} \\qquad \\text{TTC} = \\frac{d}{v_{\\text{ego}} - v_{\\text{front}}}',
      plainReading: 'Stopping distance equals speed times reaction delay, plus speed squared divided by twice tyre grip and gravity.',
      symbols: [
        { symbolLatex: 'd_{\\text{stop}}', name: 'Total stopping distance', meaning: 'Combined reaction plus braking metres until rest.', unit: 'm', color: '#f5b982' },
        { symbolLatex: 'v', name: 'Forward speed', meaning: 'Convert km/h to m/s by dividing by 3.6.', unit: 'm/s', color: '#38bdf8' },
        { symbolLatex: 't_{\\text{lat}}', name: 'System latency', meaning: 'Time from seeing hazard to brake clamp.', unit: 's', color: '#d98a4a' },
        { symbolLatex: '\\mu', name: 'Road friction', meaning: 'Dry ~0.85–0.95, wet ~0.55, puddle ~0.38.', unit: 'ratio', color: '#34d399' },
        { symbolLatex: 'g', name: 'Gravity', meaning: 'Standard Earth gravitational acceleration (9.81 m/s²).', unit: 'm/s²', color: '#b6c2d4' },
        { symbolLatex: '\\text{TTC}', name: 'Time-to-Collision', meaning: 'Seconds left until contact if speed stays fixed.', unit: 's', color: '#f43f5e' },
        { symbolLatex: 'd', name: 'Current gap', meaning: 'Clear longitudinal metres to the vehicle ahead.', unit: 'm', color: '#7dd3fc' },
        { symbolLatex: 'v_{\\text{ego}}', name: 'Unit 404 speed', meaning: 'Our car’s forward speed along the lane (km/h ÷ 3.6).', unit: 'm/s', color: '#38bdf8' },
        { symbolLatex: 'v_{\\text{front}}', name: 'Lead vehicle speed', meaning: 'Speed of the vehicle ahead in the same lane (0 if stalled).', unit: 'm/s', color: '#f59e0b' },
      ],
      assumptions: 'Flat straight road with constant tyre friction during full braking.',
      liveLinkNote: 'Slide speed from 50 to 100 km/h on the bench and watch the carpet quadruple past 45 m.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'speedKmh', effect: 'Shows reaction growing linearly while braking explodes as v².' },
        { controlId: 'latencyMs', effect: 'Simulates slower perception computers.' },
        { controlId: 'gapM', effect: 'Moves the stalled truck closer or farther ahead.' },
      ],
      whatToWatch: 'Compare the amber reaction strip against the cyan braking carpet as speed rises.',
      takeaway: 'Keep distance scaled to stopping time, never a fixed metre guess.',
    },
    commonMistakes: [
      { myth: '“Doubling speed doubles stopping distance.”', reality: 'Only reaction distance doubles. Braking distance quadruples (4×) because energy scales with v².' },
      { myth: '“25 metres gap is always plenty.”', reality: 'At 100 km/h on wet asphalt, you need over 70 metres — 25 m guarantees a crash.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'On the same dry road, doubling speed from 50 km/h to 100 km/h multiplies braking distance by:',
        options: [
          { label: '1.5×', isCorrect: false, feedback: 'Braking grows with speed squared, far faster than 1.5×.' },
          { label: '2×', isCorrect: false, feedback: 'Reaction travel doubles, but braking energy scales with v².' },
          { label: '4×', isCorrect: true, feedback: 'Correct! 2² = 4, which is why high-speed gaps must grow rapidly.' },
          { label: '8×', isCorrect: false, feedback: 'Speed is squared, not cubed — doubling multiplies by 4, not 8.' },
        ],
        hint: 'Look at the exponent on v in v² / (2μg).',
      },
      {
        type: 'predict',
        prompt: 'If a car travels 30 m/s (108 km/h) and its sensors lag by 200 ms (0.2 s), how far does it travel blind before braking starts?',
        options: [
          { label: '0.6 m', isCorrect: false, feedback: 'Check the decimal: 30 × 0.2 is 6.0 m, not 0.6 m.' },
          { label: '6.0 m', isCorrect: true, feedback: 'Yes! Over a full car length rolled blind before the brake even begins.' },
          { label: '15.0 m', isCorrect: false, feedback: '15 m would require a 500 ms (half-second) delay.' },
        ],
        hint: 'Multiply speed (30 m/s) by delay time (0.2 s).',
      },
    ],
    nextLessonBridge: 'Next, Lesson 1.4 shows why long buses cannot turn as tightly as auto-rickshaws — the Kinematic Bicycle Model.',
  },

  '1.4': {
    whyItMatters:
      'A planner that draws sharp 90-degree corners asks the impossible. Real cars have a fixed rear axle and turn smoothly along circular arcs defined by wheelbase length and steering angle.',
    fidelity: 'real-physics',
    fidelityNote: 'Exact rear-axle bicycle kinematics and Instantaneous Centre of Rotation (ICR) radius.',
    startFromWhatYouKnow: [
      'A supermarket trolley can spin on the spot. A real car cannot — its rear wheels only roll straight forward.',
      'Extend imaginary lines straight sideways from both front and rear axles; the point where they cross is the pivot point (ICR).',
      'Longer buses stretch the distance between axles (wheelbase), forcing a wider turning circle.',
    ],
    animatedDiagramId: 'bicycle-icr',
    stepByStepTerms: [
      { simpleIdea: 'Distance between front and rear wheel axles.', whyNeeded: 'Directly controls how wide a turn the vehicle needs.', everydayExample: 'An auto-rickshaw pivots inside a lane where a city bus needs three lanes.', formalName: 'Wheelbase (L)' },
      { simpleIdea: 'The single point in space the whole car swings around during a turn.', whyNeeded: 'Shows where the rear bumper will cut inside the curve.', everydayExample: 'Holding one end of a compass pinned to paper while drawing an arc.', formalName: 'Instantaneous Centre of Rotation (ICR)' },
      { simpleIdea: 'How tightly the path bends (1 divided by turning radius).', whyNeeded: 'Makes curved-road steering maths compact.', everydayExample: 'A tight roundabout has high curvature; a straight highway has zero.', formalName: 'Curvature (κ)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Hatchback vs. City Bus',
        scenario: 'Both turn their front wheels to δ = 20° (tan 20° ≈ 0.364).',
        given: ['Hatchback wheelbase L = 2.7 m', 'City bus wheelbase L = 5.4 m', 'Steering angle δ = 20°'],
        find: 'Compare both turning radii.',
        steps: [
          { stepTitle: 'Hatchback radius', explanation: 'Divide wheelbase by tan(δ).', mathLatex: 'R_{\\text{car}} = \\frac{2.7}{\\tan(20^\\circ)} \\approx 7.4\\text{ m}' },
          { stepTitle: 'Bus radius', explanation: 'Double wheelbase doubles the arc!', mathLatex: 'R_{\\text{bus}} = \\frac{5.4}{\\tan(20^\\circ)} \\approx 14.8\\text{ m}' },
        ],
        result: 'The bus needs twice the radius (14.8 m vs 7.4 m).',
        sanityCheck: 'Watch a bus swing wide before turning into a narrow Indore lane — that clears the rear off-track.',
      },
      {
        title: 'Example 2 · Gentle Highway Lane Bend',
        scenario: 'On a highway sweep, Unit 404 (L = 2.7 m) only steers δ = 2° (tan 2° ≈ 0.0349).',
        given: ['L = 2.7 m', 'δ = 2°'],
        find: 'Turning radius R.',
        steps: [
          { stepTitle: 'Compute tangent ratio', explanation: 'Tiny angles produce huge smooth circles.', mathLatex: 'R = \\frac{2.7}{0.0349} \\approx 77.4\\text{ m}' },
        ],
        result: 'A gentle 77 m sweeping curve.',
        sanityCheck: 'Small steering inputs already bend highway trajectories substantially at speed.',
      },
    ],
    formula: {
      problemSolved: 'Connects steering wheel angle and vehicle length to turning circle radius and heading change.',
      latex: '\\dot{x} = v\\cos\\theta \\qquad \\dot{y} = v\\sin\\theta \\qquad \\dot{\\theta} = \\frac{v}{L}\\tan\\delta \\qquad R = \\frac{L}{\\tan\\delta}',
      plainReading: 'Heading spins faster with more speed or sharper steering, and slower when wheelbase L gets longer.',
      symbols: [
        { symbolLatex: 'L', name: 'Wheelbase', meaning: 'Distance between rear and front axles.', unit: 'm', color: '#38bdf8' },
        { symbolLatex: '\\delta', name: 'Steering angle', meaning: 'Front wheel angle relative to body.', unit: 'rad or °', color: '#d98a4a' },
        { symbolLatex: 'R', name: 'Turning radius', meaning: 'Radius of the arc traced around the ICR.', unit: 'm', color: '#34d399' },
        { symbolLatex: '\\theta', name: 'Heading angle', meaning: 'Direction the car nose points.', unit: 'rad', color: '#a78bfa' },
      ],
      assumptions: 'Low-to-moderate lateral slip so tyres track cleanly along their rolling direction.',
      liveLinkNote: 'Morph wheelbase up to 6.0 m on the bench to watch the rear track sweep inside the front arc.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'wheelbase', effect: 'Stretches the chassis from compact car (2.0 m) to city bus (6.2 m).' },
        { controlId: 'steerDeg', effect: 'Turns the front tyre angle left or right.' },
      ],
      whatToWatch: 'Follow the intersection where the two dotted perpendicular lines meet.',
      takeaway: 'Every valid path planner must respect wheelbase and maximum steering angle.',
    },
    commonMistakes: [
      { myth: '“A car can pivot in place around its center.”', reality: 'With fixed rear wheels, every turn happens around a distant ICR outside the rear axle.' },
      { myth: '“Rear wheels follow the exact front wheel track.”', reality: 'Rear wheels always cut closer to the inside of a curve (off-tracking).' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Keeping steering angle δ fixed, doubling a vehicle’s wheelbase L does what to turning radius R?',
        options: [
          { label: 'Halves it', isCorrect: false, feedback: 'Longer vehicles turn wider, never tighter.' },
          { label: 'Keeps it the same', isCorrect: false, feedback: 'L sits in the numerator of R = L / tan(δ).' },
          { label: 'Doubles it', isCorrect: true, feedback: 'Spot on! Twice the wheelbase needs twice the turning radius.' },
          { label: 'Drops it to zero', isCorrect: false, feedback: 'Zero radius would mean spinning on the spot.' },
        ],
        hint: 'Check where L sits in R = L / tan(δ).',
      },
      {
        type: 'spot-mistake',
        prompt: 'A student plans a sharp 90° corner inside a 2 m box for a 6 m city bus. Why will this fail?',
        options: [
          { label: 'The required turning radius violates the bus’s wheelbase and steering limits.', isCorrect: true, feedback: 'Exactly! Kinematics forbid teleporting sideways around a tight corner.' },
          { label: 'Buses cannot brake on corners.', isCorrect: false, feedback: 'Braking is separate — geometry itself blocks the turn.' },
          { label: 'The formula only works in reverse.', isCorrect: false, feedback: 'Kinematic geometry applies in both forward and reverse.' },
        ],
        hint: 'Compare the bus length (6 m) with the tiny 2 m box.',
      },
    ],
    nextLessonBridge: 'Geometry tells you where a car wants to go — Lesson 1.5 shows the tyre grip budget deciding whether the road actually holds it.',
  },

  '1.5': {
    whyItMatters:
      'Every tyre has one shared grip budget. Turning hard uses sideways grip; braking hard uses forward grip. Combine both on a wet Mumbai bend and the car glides straight toward the barrier.',
    fidelity: 'real-physics',
    fidelityNote: 'Exact friction-circle traction bound comparing combined acceleration against μg.',
    startFromWhatYouKnow: [
      'Imagine holding a fixed Rs. 100 grip budget. On dry roads you spend it on turning or braking freely.',
      'Monsoon water slashes that budget to roughly Rs. 45 — the exact same turn + brake suddenly overspends.',
      'When you overspend grip, tyres slide (understeer) instead of following the steering wheel.',
    ],
    animatedDiagramId: 'friction-circle',
    stepByStepTerms: [
      { simpleIdea: 'How strongly rubber bites the road surface.', whyNeeded: 'Wet tarmac and puddles drastically lower bite.', everydayExample: 'Running sneakers on dry concrete vs. wet marble tiles.', formalName: 'Friction Coefficient (μ)' },
      { simpleIdea: 'Sideways pull needed to bend your path around a curve.', whyNeeded: 'Grows with speed squared divided by curve radius.', everydayExample: 'Leaning toward the door during a fast roundabout turn.', formalName: 'Lateral Acceleration' },
      { simpleIdea: 'A circle showing the maximum combined push tyres can deliver safely.', whyNeeded: 'Warns planners when braking mid-corner causes skids.', everydayExample: 'Sharing one battery between fast driving and loud AC.', formalName: 'Friction / Traction Circle' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Dry vs. Monsoon Budget',
        scenario: 'Compare maximum safe combined force on dry road (μ = 0.90) vs. monsoon puddle (μ = 0.38).',
        given: ['Dry μ = 0.90', 'Puddle μ = 0.38', 'g = 9.81 m/s²'],
        find: 'Maximum grip acceleration μg.',
        steps: [
          { stepTitle: 'Dry limit', explanation: 'Multiply μ by gravity.', mathLatex: 'a_{\\max,\\text{dry}} = 0.90 \\times 9.81 \\approx 8.8\\text{ m/s}^2' },
          { stepTitle: 'Puddle limit', explanation: 'Same calculation on standing water.', mathLatex: 'a_{\\max,\\text{wet}} = 0.38 \\times 9.81 \\approx 3.7\\text{ m/s}^2' },
        ],
        result: 'Puddles wipe out nearly 58% of available tyre grip!',
        sanityCheck: 'That is why cars hydroplane cleanly across puddles when drivers keep highway speed.',
      },
      {
        title: 'Example 2 · Mid-Corner Brake Trap',
        scenario: 'Cornering requires 3.5 m/s² sideways on a wet road (limit 5.0 m/s²). The driver adds 4.5 m/s² braking.',
        given: ['Sideways pull = 3.5 m/s²', 'Braking pull = 4.5 m/s²', 'Wet limit = 5.0 m/s²'],
        find: 'Combined force magnitude.',
        steps: [
          { stepTitle: 'Combine at right angles', explanation: 'Use Pythagoras on sideways + forward forces.', mathLatex: '\\sqrt{3.5^2 + 4.5^2} = \\sqrt{12.25 + 20.25} \\approx 5.7\\text{ m/s}^2' },
        ],
        result: '5.7 m/s² exceeds the 5.0 m/s² grip ring — tyres break traction and slide wide!',
        sanityCheck: 'Brake straight *before* the turn so the whole grip budget stays free for steering.',
      },
    ],
    formula: {
      problemSolved: 'Guarantees turning and braking together never exceed available road friction.',
      latex: '\\sqrt{a_{\\text{lat}}^2 + a_{\\text{long}}^2} \\le \\mu g \\qquad a_{\\text{lat}} = \\frac{v^2}{r}',
      plainReading: 'The combined sideways and forward acceleration must stay at or below tyre friction times gravity.',
      symbols: [
        { symbolLatex: 'a_{\\text{lat}}', name: 'Cornering pull', meaning: 'Sideways force bending the car around a turn.', unit: 'm/s²', color: '#38bdf8' },
        { symbolLatex: 'a_{\\text{long}}', name: 'Brake / gas push', meaning: 'Forward or backward force along the road.', unit: 'm/s²', color: '#d98a4a' },
        { symbolLatex: '\\mu', name: 'Road grip', meaning: 'Dry ~0.92, wet ~0.56, standing puddle ~0.38.', unit: 'ratio', color: '#34d399' },
        { symbolLatex: 'g', name: 'Gravity', meaning: 'Earth gravitational pull (~9.81 m/s²).', unit: 'm/s²', color: '#b6c2d4' },
      ],
      assumptions: 'Assumes uniform circular grip limit across all tyres (simplified isotropic model).',
      liveLinkNote: 'Lower μ on the bench and push mid-corner brake to watch the dot punch outside the ring.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'entrySpeed', effect: 'Raises cornering demand as v².' },
        { controlId: 'brakePct', effect: 'Adds forward braking pull inside the turn.' },
        { controlId: 'mu', effect: 'Shrinks or widens the available grip circle.' },
      ],
      whatToWatch: 'Keep the live vector dot strictly inside the coloured ring.',
      takeaway: 'Slow down straight before a wet bend, then steer gently through the curve.',
    },
    commonMistakes: [
      { myth: '“You can brake at 100% AND steer at 100% at the same time.”', reality: 'They share one grip budget — using 100% braking leaves 0% for turning.' },
      { myth: '“ABS makes wet roads grip as hard as dry roads.”', reality: 'ABS prevents wheel lock, but water still lowers μ sharply.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does slamming the brakes mid-corner trigger an understeer skid on wet asphalt?',
        options: [
          { label: 'Gravity reverses direction', isCorrect: false, feedback: 'Gravity stays constant downward.' },
          { label: 'Combined braking + cornering exceed the μg grip ring', isCorrect: true, feedback: 'Correct! Forces stack via Pythagoras past what wet tarmac holds.' },
          { label: 'Wheelbase shrinks', isCorrect: false, feedback: 'Chassis length never changes under braking.' },
          { label: 'Engine rpm falls too low', isCorrect: false, feedback: 'Tyre friction, not rpm, sets the sliding limit.' },
        ],
        hint: 'Remember the shared grip circle budget.',
      },
      {
        type: 'predict',
        prompt: 'On a dry curve requiring 6 m/s² sideways, you hit a standing rain puddle limiting grip to 3.7 m/s². What happens?',
        options: [
          { label: 'The car snaps tighter inside the curve', isCorrect: false, feedback: 'Low grip never increases turning bite.' },
          { label: 'The nose pushes wide toward the outside edge', isCorrect: true, feedback: 'Yes — without enough lateral grip, momentum carries the car straighter.' },
          { label: 'Nothing changes until speed exceeds 120 km/h', isCorrect: false, feedback: 'Exceeding μg triggers slip at any speed.' },
        ],
        hint: 'Compare 6 m/s² demanded against 3.7 m/s² available.',
      },
    ],
    nextLessonBridge: 'Now that you know what the tyres can hold, Lesson 1.6 teaches Unit 404 to hold speed smoothly up and down flyovers with PID.',
  },

  '1.6': {
    whyItMatters:
      'Fixed throttle works only on perfectly flat windless roads. Real flyovers, slopes, and headwinds constantly knock speed off target — feedback loops keep Unit 404 steady automatically.',
    fidelity: 'real-physics',
    fidelityNote: 'Discrete closed-loop PID controller running live with anti-windup clamping.',
    startFromWhatYouKnow: [
      'When you climb a hill on a bike, you notice yourself slowing and pedal harder — that is Proportional (P).',
      'If a steady headwind keeps you slightly slow, a stubborn memory builds up to add extra push — that is Integral (I).',
      'When you near your target speed fast, you ease off early so you do not overshoot — that is Derivative (D).',
    ],
    animatedDiagramId: 'pid-osc',
    stepByStepTerms: [
      { simpleIdea: 'Gap between target speed and actual speed right now.', whyNeeded: 'Tells the car whether to push or brake.', everydayExample: 'Wanting 70 km/h while the dial reads 64 km/h gives +6 error.', formalName: 'Error e(t)' },
      { simpleIdea: 'Pushes in proportion to how far off target you are right now.', whyNeeded: 'Fast immediate reaction.', everydayExample: 'Pressing gas harder when very slow.', formalName: 'Proportional (P)' },
      { simpleIdea: 'Accumulates persistent leftover error to beat hills and wind.', whyNeeded: 'Eliminates stubborn uphill droop.', everydayExample: 'Holding slightly more throttle all the way up a long ramp.', formalName: 'Integral (I)' },
      { simpleIdea: 'Damps sudden change so the needle settles without bouncing.', whyNeeded: 'Stops wild rollercoaster oscillation.', everydayExample: 'Easing off the brake just before coming to a gentle stop.', formalName: 'Derivative (D)' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · P-Only Uphill Droop',
        scenario: 'Target is 70 km/h. Kp = 0.5, Ki = 0, Kd = 0. Measured speed settles at 64 km/h.',
        given: ['Target = 70 km/h', 'Actual = 64 km/h', 'Kp = 0.5'],
        find: 'Current error and P output.',
        steps: [
          { stepTitle: 'Find error', explanation: 'Subtract actual from target.', mathLatex: 'e = 70 - 64 = +6\\text{ km/h}' },
          { stepTitle: 'Multiply by Kp', explanation: 'Output scales proportionally.', mathLatex: 'u_P = 0.5 \\times 6 = 3.0' },
        ],
        result: 'P alone needs a permanent gap (droop) just to hold nonzero uphill push!',
        sanityCheck: 'If speed hit 70 exactly, e = 0 so P output would vanish and the car would slow right back down.',
      },
      {
        title: 'Example 2 · Derivative Damping Saves Overshoot',
        scenario: 'Speed climbs quickly toward target so error drops from 6 to 4 in 0.2 s.',
        given: ['Previous error = 6', 'New error = 4', 'Δt = 0.2 s', 'Kd = 0.4'],
        find: 'Derivative damping term.',
        steps: [
          { stepTitle: 'Slope of error', explanation: 'Negative slope because error is shrinking.', mathLatex: '\\frac{de}{dt} = \\frac{4 - 6}{0.2} = -10' },
          { stepTitle: 'Multiply by Kd', explanation: 'Produces a calming negative pull.', mathLatex: 'u_D = 0.4 \\times (-10) = -4.0' },
        ],
        result: 'D pulls back before hitting 70 km/h, preventing overshoot.',
        sanityCheck: 'Just like feathering a shower knob right before the temperature turns scalding.',
      },
    ],
    formula: {
      problemSolved: 'Combines present error, past accumulated error, and future trend into one smooth control command.',
      latex: 'u(t) = K_p\\,e(t) + K_i\\int e(\\tau)\\,d\\tau + K_d\\,\\frac{de}{dt}',
      plainReading: 'Command equals proportional push on today’s error, plus integral memory of past error, plus derivative damping on how fast error changes.',
      symbols: [
        { symbolLatex: 'e(t)', name: 'Tracking error', meaning: 'Target value minus measured value.', unit: 'km/h or m', color: '#38bdf8' },
        { symbolLatex: 'K_p', name: 'Proportional gain', meaning: 'Strength of immediate response.', unit: 'gain', color: '#d98a4a' },
        { symbolLatex: 'K_i', name: 'Integral gain', meaning: 'Removes stubborn steady offset on hills.', unit: 'gain', color: '#34d399' },
        { symbolLatex: 'K_d', name: 'Derivative gain', meaning: 'Calms overshoot and wobble.', unit: 'gain', color: '#a78bfa' },
      ],
      assumptions: 'Small discrete timestep and anti-windup clamping so actuators cannot saturate forever.',
      liveLinkNote: 'Crank Kp high with Kd near zero on the oscilloscope to induce wobble, then raise Kd to calm it.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'kp', effect: 'Strengthens immediate snap toward the 70 km/h line.' },
        { controlId: 'ki', effect: 'Erases steady uphill sag over time.' },
        { controlId: 'kd', effect: 'Acts like a shock absorber stopping overshoot.' },
      ],
      whatToWatch: 'Look for a fast rise that settles smoothly onto the dashed target line.',
      takeaway: 'Good control balances quickness (P), zero droop (I), and calm damping (D).',
    },
    commonMistakes: [
      { myth: '“More P gain always makes cruise control better.”', reality: 'Too much P without D causes violent oscillation.' },
      { myth: '“Derivative makes the car faster.”', reality: 'Derivative opposes fast changes to keep tracking stable.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Which PID term primarily stops Unit 404 from violently overshooting the target line?',
        options: [
          { label: 'Derivative (D)', isCorrect: true, feedback: 'Correct! D acts like a brake whenever error closes rapidly.' },
          { label: 'Zero gain', isCorrect: false, feedback: 'Zero gain means no control at all.' },
          { label: 'Open-loop throttle', isCorrect: false, feedback: 'Open-loop ignores actual speed completely.' },
          { label: 'Double Integral', isCorrect: false, feedback: 'Extra integral makes overshoot even worse.' },
        ],
        hint: 'Think of the shock absorber that senses rate of change.',
      },
      {
        type: 'predict',
        prompt: 'Unit 404 uses pure P control (Ki = 0) climbing a steep flyover. What happens?',
        options: [
          { label: 'It stabilizes slightly below target speed (steady droop).', isCorrect: true, feedback: 'Yes! Some nonzero error is needed to keep generating extra uphill push.' },
          { label: 'It reaches exact target speed instantaneously.', isCorrect: false, feedback: 'Only I (or feedforward) removes steady slope droop completely.' },
          { label: 'It reverses down the hill.', isCorrect: false, feedback: 'P still pushes forward — just not quite enough to hit target exactly.' },
        ],
        hint: 'Ask: if error became 0, what would Kp × 0 equal?',
      },
    ],
    nextLessonBridge: 'With smooth speed solved, Lesson 1.7 finishes Module 1 by teaching Unit 404 how to steer along curvy S-bends using Pure Pursuit and Stanley.',
  },

  '1.7': {
    whyItMatters:
      'Following a curved highway without cutting inside the lane or wobbling like a snake requires choosing the right steering reference point ahead of the bumper.',
    fidelity: 'real-physics',
    fidelityNote: 'Real kinematic Pure Pursuit and Stanley front-axle steering controllers running live.',
    startFromWhatYouKnow: [
      'When you ride a bike fast, you look farther down the road — not straight at your front tyre.',
      'Looking too close makes you jerk left and right constantly. Looking too far makes you lazily cut inside sharp curves.',
      'Stanley solves high-speed wobble by dividing lane-offset error by your current speed.',
    ],
    animatedDiagramId: 'lookahead-steer',
    stepByStepTerms: [
      { simpleIdea: 'Imaginary carrot dot ahead on the lane centerline that the car chases.', whyNeeded: 'Turns a curve into a simple steering arc.', everydayExample: 'Aiming your eyes 3 seconds down the highway lane.', formalName: 'Lookahead Distance (Ld)' },
      { simpleIdea: 'Sideways distance between the car and the center of its lane.', whyNeeded: 'Measures how far off-line the car drifted.', everydayExample: 'Being 0.6 m too close to the painted lane divider.', formalName: 'Cross-Track Error' },
      { simpleIdea: 'Front-axle controller that scales sideways steering down automatically at high speed.', whyNeeded: 'Prevents nervous highway hunting.', everydayExample: 'Making gentler wheel movements at 100 km/h than while parking.', formalName: 'Stanley Controller' },
    ],
    workedExamples: [
      {
        title: 'Example 1 · Pure Pursuit Short vs. Long Lookahead',
        scenario: 'Car (L = 2.7 m) faces target offset angle α = 15° (sin 15° ≈ 0.259). Compare Ld = 6 m vs. 18 m.',
        given: ['L = 2.7 m', 'sin α = 0.259', 'Ld = 6 m or 18 m'],
        find: 'Steering angle δ in both cases.',
        steps: [
          { stepTitle: 'Short lookahead (6 m)', explanation: 'Aggressive correction.', mathLatex: '\\delta_{\\text{short}} = \\arctan\\!\\left(\\frac{2 \\times 2.7 \\times 0.259}{6}\\right) \\approx 13.1^\\circ' },
          { stepTitle: 'Long lookahead (18 m)', explanation: 'Gentle lazy arc.', mathLatex: '\\delta_{\\text{long}} = \\arctan\\!\\left(\\frac{2 \\times 2.7 \\times 0.259}{18}\\right) \\approx 4.4^\\circ' },
        ],
        result: 'Tripling lookahead cuts steering angle by 3×!',
        sanityCheck: 'Short feels twitchy; long glides smoothly but cuts inside sharp S-curves.',
      },
      {
        title: 'Example 2 · Stanley Speed Scaling',
        scenario: 'Car is 0.5 m right of lane center (k = 1.4, ε = 1.5, heading error 0). Compare v = 5 m/s vs. 25 m/s.',
        given: ['Cross-track = 0.5 m', 'Gain k = 1.4', 'Softening ε = 1.5'],
        find: 'Corrective steering angle.',
        steps: [
          { stepTitle: 'City pace (5 m/s)', explanation: 'Strong pull back to lane center.', mathLatex: '\\arctan\\!\\left(\\frac{1.4 \\times 0.5}{5 + 1.5}\\right) \\approx 6.1^\\circ' },
          { stepTitle: 'Highway pace (25 m/s)', explanation: 'Calm small nudge.', mathLatex: '\\arctan\\!\\left(\\frac{1.4 \\times 0.5}{25 + 1.5}\\right) \\approx 1.5^\\circ' },
        ],
        result: 'High speed automatically calms steering aggression by 4×.',
        sanityCheck: 'That mimics exactly how experienced drivers hold the wheel calmly on expressways.',
      },
    ],
    formula: {
      problemSolved: 'Turns lane offset and curve direction into smooth, stable steering wheel angles.',
      latex: '\\delta_{\\text{PP}} = \\arctan\\!\\left(\\frac{2L\\sin\\alpha}{L_d}\\right) \\qquad \\delta_{\\text{Stanley}} = \\psi_e + \\arctan\\!\\left(\\frac{k\\,e_{\\text{ct}}}{v + \\varepsilon}\\right)',
      plainReading: 'Pure Pursuit arcs smoothly toward a lookahead dot; Stanley aligns heading and nudges sideways error scaled inversely by speed.',
      symbols: [
        { symbolLatex: 'L_d', name: 'Lookahead distance', meaning: 'How far ahead Pure Pursuit aims.', unit: 'm', color: '#38bdf8' },
        { symbolLatex: 'e_{\\text{ct}}', name: 'Cross-track error', meaning: 'Sideways distance from the lane center.', unit: 'm', color: '#d98a4a' },
        { symbolLatex: '\\psi_e', name: 'Heading error', meaning: 'Angle difference between car and lane.', unit: 'rad', color: '#34d399' },
        { symbolLatex: 'v', name: 'Forward speed', meaning: 'Scales Stanley correction down when fast.', unit: 'm/s', color: '#a78bfa' },
      ],
      assumptions: 'Moderate road curvature with accurate lane centerline estimate.',
      liveLinkNote: 'Flip mode between 0 (Pure Pursuit) and 1 (Stanley) on the bench to compare wobble vs. corner cutting.',
    },
    experimentGuide: {
      whatControlsDo: [
        { controlId: 'mode', effect: 'Switches between Pure Pursuit (0) and Stanley (1).' },
        { controlId: 'lookahead', effect: 'Moves the glowing carrot dot closer or farther along the S-curve.' },
        { controlId: 'stanleyK', effect: 'Adjusts how firmly Stanley snaps back onto the center.' },
      ],
      whatToWatch: 'Compare cross-track error readout while sweeping Ld from 6 m to 25 m.',
      takeaway: 'Good lateral controllers pair lookahead anticipation with speed-aware damping.',
    },
    commonMistakes: [
      { myth: '“A huge lookahead distance is always safest.”', reality: 'Too long cuts lazily straight across inner lane dividers on tight S-curves.' },
      { myth: '“Steering sensitivity should stay constant at all speeds.”', reality: 'Highway speed needs smaller wheel angles for the same sideways shift.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What typically happens when Pure Pursuit’s lookahead distance Ld is set far too long?',
        options: [
          { label: 'Violent snake-wobble', isCorrect: false, feedback: 'Snake-wobble happens when lookahead is too short.' },
          { label: 'Lazy corner-cutting across the apex', isCorrect: true, feedback: 'Yes! Aiming far past the curve draws a straight chord cutting the inside.' },
          { label: 'Instant wheel lock', isCorrect: false, feedback: 'Steering angles actually get smaller, not locked.' },
          { label: 'Car drives backward', isCorrect: false, feedback: 'Lookahead only steers forward.' },
        ],
        hint: 'Imagine drawing a straight string between two distant points on an S-bend.',
      },
      {
        type: 'predict',
        prompt: 'Why does Stanley add a small positive ε to speed in the denominator (v + ε)?',
        options: [
          { label: 'To prevent dividing by zero when the car stops at a red light', isCorrect: true, feedback: 'Spot on! Softening keeps low-speed parking steering smooth and finite.' },
          { label: 'To turn off headlights at night', isCorrect: false, feedback: 'ε is purely a mathematical safety softening term.' },
          { label: 'To double top speed', isCorrect: false, feedback: 'It only affects steering angle scaling.' },
        ],
        hint: 'Test plugging v = 0 into k · e / v without ε.',
      },
    ],
    nextLessonBridge: 'Module 1 complete! Unit 404 can move and steer smoothly — Module 2 gives it eyes in the storm.',
  },
};
