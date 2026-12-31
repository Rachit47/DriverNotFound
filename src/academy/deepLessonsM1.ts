import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSONS_M1: Record<string, DeepLessonContent> = {
  '1.3': {
    whyItMatters:
      'Saying "Don’t worry, there’s 25 metres left!" sounds comforting in a slow traffic crawl—yet at highway speed, 25 metres disappears in a heartbeat. Doubling your speed doesn’t just double your stopping distance; it quadruples it, because moving energy grows like speed times itself!',
    fidelity: 'real-physics',
    fidelityNote: 'Exact kinetic-energy stopping distance equation plus reaction latency travel computed live.',
    startFromWhatYouKnow: [
      'Imagine pedalling a heavy bicycle twice as fast down a slight hill—does it take twice as far to stop? Nope! It takes four times as far, because moving energy grows like speed times itself.',
      'Even before a brake pad squeezes a single wheel, Unit 404 keeps rolling forward during its tiny "Wait, let me think!" sensor delay.',
      'That’s why pros measure safety in seconds left (Time-to-Collision) instead of raw metres—2 seconds feels honest whether you’re crawling in city traffic or cruising down an expressway!',
    ],
    animatedDiagramId: 'stopping-carpet',
    stepByStepTerms: [
      { simpleIdea: 'The "oops, still thinking!" metres Unit 404 rolls before the brakes even start squeezing.', whyNeeded: 'Zero-delay magic brakes don’t exist—every camera and chip takes a brief blink.', everydayExample: 'Drifting 4 metres forward while your foot jumps from gas to brake.', formalName: 'Reaction Distance' },
      { simpleIdea: 'How many extra metres tyres need to scrub speed down to zero once braking actually starts.', whyNeeded: 'Hides a nasty surprise: double your speed and this stretch jumps 4× longer!', everydayExample: 'A cricket ball bowled twice as hard skids way farther across the outfield grass.', formalName: 'Braking Distance' },
      { simpleIdea: 'A live countdown clock: seconds remaining before bumpers kiss if nobody slows down.', whyNeeded: 'Packs both distance and speed into one super-clear warning number.', everydayExample: '"I have 1.0 second left!" warns your brain way faster than "I have 20 metres left."', formalName: 'Time-to-Collision (TTC)' },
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
      plainReading: 'First add the "thinking roll" while Unit 404 blinks (speed × delay). Then add the real braking skid—and notice that sneaky little ² above v! Double your speed and braking distance jumps 4×; cut road grip μ in half during rain and your stop stretches twice as long.',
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
      { myth: '“Doubling speed just doubles your stopping distance.”', reality: 'Only the tiny "thinking roll" doubles! Real braking distance quadruples (4×) because moving energy grows with speed squared—so going 2× faster needs way more room.' },
      { myth: '“25 metres of empty road is always plenty.”', reality: 'At 25 km/h in market traffic, 25 m feels huge. At 100 km/h on wet asphalt, you need over 70 m—so 25 m turns into a guaranteed bumper crunch!' },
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
      'Ever watched a video-game car spin neatly on the spot like a fidget spinner? Real cars can’t do that! With rear wheels fixed pointing straight ahead, Unit 404 has to swing around graceful curved arcs—and forgetting that length causes a long bus to clip the kerb every single time.',
    fidelity: 'real-physics',
    fidelityNote: 'Exact rear-axle bicycle kinematics and Instantaneous Centre of Rotation (ICR) radius.',
    startFromWhatYouKnow: [
      'A supermarket shopping trolley happily spins on the spot. Real cars can’t do that—their back wheels only roll forward, never sideways like a crab!',
      'Picture sticking one end of an invisible giant compass into the road beside the car: wherever lines pointing out from the front and back axles cross, that’s your turning center (ICR).',
      'Stretch the distance between front and back wheels (like jumping from a cute auto-rickshaw to a giant city bus) and the turning circle balloons way wider!',
    ],
    animatedDiagramId: 'bicycle-icr',
    stepByStepTerms: [
      { simpleIdea: 'The length separating the front wheels from the back wheels.', whyNeeded: 'Decides straight away how wide a loop the car needs to make a U-turn.', everydayExample: 'An auto zips around a tight lane corner while a long city bus swings across half the street.', formalName: 'Wheelbase (L)' },
      { simpleIdea: 'That invisible nail pinned in the tarmac that the whole car swings around during a turn.', whyNeeded: 'Predicts whether the rear bumper will accidentally kiss the kerb inside a bend.', everydayExample: 'Pinning one compass point on your notebook page while swinging a pencil in an arc.', formalName: 'Instantaneous Centre of Rotation (ICR)' },
      { simpleIdea: 'How sharply the road bends—big for tight circles, zero for dead-straight highways.', whyNeeded: 'Gives Unit 404 one tidy number telling it how much steering wheel to twist.', everydayExample: 'A mini roundabout bends sharply; a straight expressway has zero bend at all.', formalName: 'Curvature (κ)' },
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
      plainReading: 'Turn the steering wheel angle δ bigger and the bottom grows, pulling your turning circle tighter and spinning the nose faster. Stretch the car longer (bigger wheelbase L) and the circle swells wider—that’s why auto-rickshaws zip around corners where city buses swing wide!',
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
      { myth: '“A car can pivot smoothly around its own middle like a toy tank.”', reality: 'Nope—with fixed rear tyres pointing straight, every real turn swings around an invisible point way outside the side door.' },
      { myth: '“Back tyres always trace the exact same line as the front tyres.”', reality: 'They sneak closer to the inside of every bend! That’s why long buses sometimes clip kerbs with their rear wheel if they turn too tightly.' },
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
          { label: 'It violates wheelbase and steering limits.', isCorrect: true, feedback: 'Exactly! Kinematics forbid teleporting sideways around a tight corner.' },
          { label: 'Buses cannot brake safely while turning.', isCorrect: false, feedback: 'Braking is separate — geometry itself blocks the turn.' },
          { label: 'The bicycle formula only works in reverse.', isCorrect: false, feedback: 'Kinematic geometry applies in both forward and reverse.' },
        ],
        hint: 'Compare the bus length (6 m) with the tiny 2 m box.',
      },
    ],
    nextLessonBridge: 'Geometry tells you where a car wants to go — Lesson 1.5 shows the tyre grip budget deciding whether the road actually holds it.',
  },

  '1.5': {
    whyItMatters:
      'Every tyre carries one single piggy-bank of grip coins. Turning sideways spends coins; hitting the brakes spends coins from the exact same pile! Try both at once on a wet Mumbai Sea Link bend and your wallet hits zero—suddenly the steering wheel feels disconnected from the road.',
    fidelity: 'real-physics',
    fidelityNote: 'Exact friction-circle traction bound comparing combined acceleration against μg.',
    startFromWhatYouKnow: [
      'Imagine handing each tyre a single Rs. 100 wallet of grip coins. On a warm dry day, you spend coins freely on turning or braking.',
      'Now dump Mumbai monsoon rain across the road—poof, half your wallet vanishes! Ask for a hard turn and a hard brake at the exact same moment and you overspend the rest.',
      'The second you cross that limit, the rubber gives up and glides straight ahead—even while your steering wheel begs it to turn!',
    ],
    animatedDiagramId: 'friction-circle',
    stepByStepTerms: [
      { simpleIdea: 'How stubbornly rubber bites the road surface instead of slipping like soap.', whyNeeded: 'Monsoon water and puddles slash that bite dramatically.', everydayExample: 'Sprinting in sneakers on dry concrete versus running barefoot on wet bathroom tiles.', formalName: 'Friction Coefficient (μ)' },
      { simpleIdea: 'The sideways tug needed to bend your car cleanly around a curve.', whyNeeded: 'Grows fast with speed squared—go slightly slower and turning gets way easier.', everydayExample: 'Feeling yourself lean gently toward the door during a fast roundabout swing.', formalName: 'Lateral Acceleration' },
      { simpleIdea: 'One shared circle boundary showing the total turning + braking your tyres can safely hold.', whyNeeded: 'Warns Unit 404 before braking mid-corner turns into a barrier-kissing skid.', everydayExample: 'Sharing one phone battery between max brightness and loud games—spend it all on one, nothing’s left for the other!', formalName: 'Friction / Traction Circle' },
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
        sanityCheck: 'Brake straight before the turn so the whole grip budget stays free for steering.',
      },
    ],
    formula: {
      problemSolved: 'Guarantees turning and braking together never exceed available road friction.',
      latex: '\\sqrt{a_{\\text{lat}}^2 + a_{\\text{long}}^2} \\le \\mu g \\qquad a_{\\text{lat}} = \\frac{v^2}{r}',
      plainReading: 'Sideways pull and forward pull team up together inside one circle limit: road grip μ times gravity. Pour monsoon rain onto tarmac to shrink μ, and the safe circle shrinks sharply—and because speed v is squared in a_lat, easing off speed just a little before a curve frees up tons of grip!',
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
      { myth: '“You can slam 100% brake AND turn 100% sharp at the same instant.”', reality: 'Not on this planet! Both draw from one shared grip wallet—spend 100% on stopping and you’ve got 0% left for steering.' },
      { myth: '“Modern ABS brakes make wet roads grip just like dry summer tarmac.”', reality: 'ABS smartly stops your wheels from locking solid, yet standing water still wipes out over half your tyre bite.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'Why does slamming the brakes mid-corner trigger an understeer skid on wet asphalt?',
        options: [
          { label: 'Gravity reverses direction on wet road', isCorrect: false, feedback: 'Gravity stays constant downward.' },
          { label: 'Combined forces exceed the μg grip limit', isCorrect: true, feedback: 'Correct! Forces stack via Pythagoras past what wet tarmac holds.' },
          { label: 'The car wheelbase shrinks under load', isCorrect: false, feedback: 'Chassis length never changes under braking.' },
          { label: 'Engine rpm drops below idle speed', isCorrect: false, feedback: 'Tyre friction, not rpm, sets the sliding limit.' },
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
      'Holding steady gas works great—right up until you hit a Bengaluru flyover, a gust of wind, or a downhill dip! A smart feedback loop notices tiny speed mistakes the instant they start and nudges the pedal smoothly, just like a calm human driver.',
    fidelity: 'real-physics',
    fidelityNote: 'Discrete closed-loop PID controller running live with anti-windup clamping.',
    startFromWhatYouKnow: [
      'When you pedal uphill on a bicycle and feel yourself slowing, you naturally push harder—that instant reaction is P.',
      'If a cheeky headwind keeps holding you 5 km/h slow for half a minute, a stubborn little memory builds up saying "Okay, give extra steady push!"—that’s I.',
      'And when you zoom back toward your target speed, you ease off slightly before hitting it so you don’t shoot way past—that’s D!',
    ],
    animatedDiagramId: 'pid-osc',
    stepByStepTerms: [
      { simpleIdea: 'How far off your desired speed you are right this moment.', whyNeeded: 'Tells the pedal brain whether to push harder or ease off.', everydayExample: 'Wanting 70 km/h while the dial reads 64 km/h leaves a +6 gap to close.', formalName: 'Error e(t)' },
      { simpleIdea: 'Immediate push scaled to today’s gap—bigger gap, stronger push.', whyNeeded: 'Gets you moving briskly toward the target.', everydayExample: 'Pressing the gas harder when the car feels sluggish.', formalName: 'Proportional (P)' },
      { simpleIdea: 'A patient memory tracking stubborn leftover gaps caused by hills or wind.', whyNeeded: 'Erases that annoying "always stuck 5 km/h slow uphill" droop.', everydayExample: 'Keeping slightly extra gas pedal pressure the whole way up a long flyover.', formalName: 'Integral (I)' },
      { simpleIdea: 'A calm shock absorber that eases off whenever speed rushes toward the target too fast.', whyNeeded: 'Stops wild rollercoaster bouncing past the line.', everydayExample: 'Turning the shower tap back slightly before the water turns too hot.', formalName: 'Derivative (D)' },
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
      plainReading: 'Three simple pedal coaches add their votes together: P pushes on how far off speed is right now, I nudges harder if a stubborn hill lingers, and D eases off as you rush toward the line. Crank P without D and speed bounces wildly like a pogo stick; add D and the curve settles silky smooth!',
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
      { myth: '“Cranking P way up makes cruise control laser-accurate.”', reality: 'Without D to calm it down, huge P turns every small speed dip into a wild gas-brake bouncy castle!' },
      { myth: '“Derivative is there to make the car accelerate faster.”', reality: 'Opposite! D is the calm coach tapping your shoulder to slow down right before you overshoot the target.' },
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
          { label: 'It settles slightly below target speed.', isCorrect: true, feedback: 'Yes! Some nonzero error is needed to keep generating extra uphill push.' },
          { label: 'It holds exact target speed immediately.', isCorrect: false, feedback: 'Only I (or feedforward) removes steady slope droop completely.' },
          { label: 'It loses power and rolls back downhill.', isCorrect: false, feedback: 'P still pushes forward — just not quite enough to hit target exactly.' },
        ],
        hint: 'Ask: if error became 0, what would Kp × 0 equal?',
      },
    ],
    nextLessonBridge: 'With smooth speed solved, Lesson 1.7 finishes Module 1 by teaching Unit 404 how to steer along curvy S-bends using Pure Pursuit and Stanley.',
  },

  '1.7': {
    whyItMatters:
      'Staring straight down at your own front bumper makes steering a zig-zag nightmare! Picking a smart spot ahead on the lane—neither too close nor lazily too far—is how Unit 404 glides through sweeping S-curves like a seasoned chauffeur.',
    fidelity: 'real-physics',
    fidelityNote: 'Real kinematic Pure Pursuit and Stanley front-axle steering controllers running live.',
    startFromWhatYouKnow: [
      'When you zoom fast on a bicycle, you naturally stare far down the road—not straight down at your front tyre!',
      'Stare too close and your handlebars wobble wildly left and right like a nervous snake. Stare lazily too far past a bend and you end up taking a sneaky shortcut right over the inside line.',
      'Stanley adds one extra street-smart trick: it gently softens steering corrections as your speed rises, so highway lanes feel silky calm!',
    ],
    animatedDiagramId: 'lookahead-steer',
    stepByStepTerms: [
      { simpleIdea: 'A glowing imaginary carrot dangling ahead on the lane that Unit 404 chases smoothly.', whyNeeded: 'Turns a tricky bend into one calm steering arc.', everydayExample: 'Aiming your eyes 3 seconds ahead down the lane instead of staring at the bonnet.', formalName: 'Lookahead Distance (Ld)' },
      { simpleIdea: 'How many metres left or right of the lane’s middle line the car drifted.', whyNeeded: 'Tells the steering wheel which way (and how urgently) to nudge back home.', everydayExample: 'Noticing your tyres creeping half a metre too close to the painted lane stripe.', formalName: 'Cross-Track Error' },
      { simpleIdea: 'A smarter steering helper that gently calms wheel twists whenever speed climbs.', whyNeeded: 'Stops scary high-speed twitchiness on expressways.', everydayExample: 'Making tiny smooth wheel tweaks at 100 km/h instead of big parking-lot spins.', formalName: 'Stanley Controller' },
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
      plainReading: 'In Pure Pursuit, stretching lookahead distance Ld bigger shrinks the steering turn—super calm on straights, yet lazy around tight bends! In Stanley, putting speed v underneath automatically makes steering gentler as you go faster, stopping scary highway wobbles.',
      symbols: [
        { symbolLatex: '\\delta', name: 'Steering angle', meaning: 'How sharply the front wheels turn left or right.', unit: 'rad', color: '#7dd3fc' },
        { symbolLatex: 'L', name: 'Wheelbase', meaning: 'Distance between the front and back axles (longer car turns wider).', unit: 'm', color: '#9fb0c4' },
        { symbolLatex: '\\alpha', name: 'Angle to aim dot', meaning: 'How far left or right the lookahead dot sits from the car’s nose.', unit: 'rad', color: '#f5b982' },
        { symbolLatex: 'L_d', name: 'Lookahead distance', meaning: 'How far ahead Pure Pursuit aims along the lane.', unit: 'm', color: '#38bdf8' },
        { symbolLatex: '\\psi_e', name: 'Heading error', meaning: 'Angle difference between the car direction and the lane direction.', unit: 'rad', color: '#34d399' },
        { symbolLatex: 'k', name: 'Stanley gain', meaning: 'How firmly Stanley pulls the front wheels back toward lane center.', unit: '1/s', color: '#fcd34d' },
        { symbolLatex: 'e_{\\text{ct}}', name: 'Cross-track error', meaning: 'Sideways distance from the front wheels to the lane center.', unit: 'm', color: '#d98a4a' },
        { symbolLatex: 'v', name: 'Forward speed', meaning: 'Scales Stanley correction down when driving fast so steering stays calm.', unit: 'm/s', color: '#a78bfa' },
        { symbolLatex: '\\varepsilon', name: 'Softening constant', meaning: 'Tiny positive number added to speed so parking (v = 0) never divides by zero.', unit: 'm/s', color: '#6ee7b7' },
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
      { myth: '“Looking super far ahead is always safest around curves.”', reality: 'Nope—look way past a sharp S-bend and the car tries to draw a lazy straight shortcut right across the inner divider!' },
      { myth: '“The wheel should react just as aggressively at 100 km/h as at 10 km/h.”', reality: 'At highway speed, even a tiny jerk sends you slamming sideways—smart steering always scales gentler as speed climbs.' },
    ],
    checks: [
      {
        type: 'mcq',
        prompt: 'What typically happens when Pure Pursuit’s lookahead distance Ld is set far too long?',
        options: [
          { label: 'Violent snake-wobble in the lane', isCorrect: false, feedback: 'Snake-wobble happens when lookahead is too short.' },
          { label: 'Cutting lazily inside the curve', isCorrect: true, feedback: 'Yes! Aiming far past the curve draws a straight chord cutting the inside.' },
          { label: 'Steering locks at full angle', isCorrect: false, feedback: 'Steering angles actually get smaller, not locked.' },
          { label: 'The car slows down and stops', isCorrect: false, feedback: 'Lookahead only steers forward.' },
        ],
        hint: 'Imagine drawing a straight string between two distant points on an S-bend.',
      },
      {
        type: 'predict',
        prompt: 'Why does Stanley add a small positive ε to speed in the denominator (v + ε)?',
        options: [
          { label: 'To avoid dividing by zero when stopped', isCorrect: true, feedback: 'Spot on! Softening keeps low-speed parking steering smooth and finite.' },
          { label: 'To dim the headlights in slow traffic', isCorrect: false, feedback: 'ε is purely a mathematical safety softening term.' },
          { label: 'To increase top speed on the highway', isCorrect: false, feedback: 'It only affects steering angle scaling.' },
        ],
        hint: 'Test plugging v = 0 into k · e / v without ε.',
      },
    ],
    nextLessonBridge: 'Module 1 complete! Unit 404 can move and steer smoothly — Module 2 gives it eyes in the storm.',
  },
};
