import type { BenchFidelity, DeepLessonContent } from './types.ts';
import { DEEP_LESSON_1_1, DEEP_LESSON_1_2 } from './deepLessons12.ts';

export interface BenchControlDef {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit: string;
}

export interface DiscoveryGoal {
  id: string;
  text: string;
}

export interface UnitSpec {
  id: string;
  moduleNum: number;
  unitNum: number;
  title: string;
  shortTitle: string;
  city: string;
  durationMin: number;
  incident: string;
  profVoice: string;
  flowNodes: string[];
  mathTitle: string;
  mathFormula: string;
  mathExplanation: string;
  clearanceQuestion: string;
  clearanceOptions: string[];
  clearanceCorrectIdx: number;
  controls: BenchControlDef[];
  goals: DiscoveryGoal[];
  linkedTerms: string[];
  accent: string;
  benchFidelity?: BenchFidelity;
  deepLesson?: DeepLessonContent;
}

export interface ModuleSpec {
  num: number;
  slug: string;
  title: string;
  subtitle: string;
  worldLabel: string;
  accent: string;
  targetHours: string;
  units: UnitSpec[];
}

export const MODULE_1: ModuleSpec = {
  num: 1,
  slug: 'module-1',
  title: 'Motion, Geometry & Vehicle Control',
  subtitle: 'Chassis Blueprint World',
  worldLabel: 'WIND-TUNNEL & DYNAMICS BENCH',
  accent: '#38bdf8',
  targetHours: '~2h 15m',
  units: [
    {
      id: '1.1',
      moduleNum: 1,
      unitNum: 1,
      title: 'Coordinate Frames & Relative Vectors',
      shortTitle: 'Frames & Vectors',
      city: 'Hyderabad ORR',
      durationMin: 15,
      incident: 'Picture this: Unit 404 is cruising peacefully on Hyderabad’s wide 8-lane Outer Ring Road when a truck slides up right beside it at the exact same speed. Unit 404 sees a big speedometer number, panics, and prepares to brake—even though the truck isn’t coming any closer at all!',
      profVoice: 'Before Unit 404 can judge a single gap, it has to stop thinking like a satellite map and start looking out its own windscreen. Drag the other vehicle’s speed slider right now—watch how the closing-speed arrow shrinks to zero when you match paces, or explodes if someone comes at you the wrong way!',
      flowNodes: ['World GPS (x,y)', 'Rotate by −θ', 'Ego Frame', 'Closing Speed'],
      mathTitle: '2D Frame Rotation & Relative Velocity',
      mathFormula: 'v_{\\text{rel}} = v_{\\text{ego}} - v_{\\text{target}}\\cos\\theta',
      mathExplanation: 'Make the other car’s speed match yours and the subtraction drops to zero—suddenly you’re cruising safely together! Flip its speed negative (a wrong-way scooter coming straight at you) and minus-a-minus turns into addition, doubling the danger.',
      clearanceQuestion: 'A car 20 m ahead cruises at 90 km/h while Unit 404 matches 90 km/h. What is their closing speed?',
      clearanceOptions: ['180 km/h', '90 km/h', '0 km/h (safe match)', '−45 km/h'],
      clearanceCorrectIdx: 2,
      controls: [
        { id: 'egoSpeed', label: 'Unit 404 Speed', min: 20, max: 120, step: 5, defaultValue: 80, unit: 'km/h' },
        { id: 'targetSpeed', label: 'Other Vehicle Speed', min: -60, max: 120, step: 5, defaultValue: 60, unit: 'km/h' },
        { id: 'headingDeg', label: 'Merge Angle', min: -35, max: 35, step: 5, defaultValue: 0, unit: '°' },
      ],
      goals: [
        { id: 'match', text: 'Match both speeds closely so relative closing speed drops under 5 km/h' },
        { id: 'wrongway', text: 'Set target negative (wrong-way scooter) to see closing speed add up' },
      ],
      linkedTerms: ['vehicle-frame'],
      accent: '#38bdf8',
      deepLesson: DEEP_LESSON_1_1,
    },
    {
      id: '1.2',
      moduleNum: 1,
      unitNum: 2,
      title: 'Visual Calculus & Dashboard Chai Cup Jerk',
      shortTitle: 'Chai Cup Jerk',
      city: 'Indore Super Corridor',
      durationMin: 18,
      incident: 'Good news: Unit 404 stopped neatly behind the white line on Indore Super Corridor. Bad news: it waited until the very last millisecond, stomped the brake like a startled elephant, and flung my hot masala chai straight across the windscreen!',
      profVoice: 'Calculus sounds scary, yet it’s literally just asking, "How steep is this hill right now?" Speed is how fast your place changes; push is how fast speed changes; and Jerk is how fast that push snaps on or off—the true chai spiller! Try a jerky stomp versus a gentle ramp.',
      flowNodes: ['Position x(t)', 'Slope → Speed v', 'Slope → Accel a', 'Slope → Jerk j'],
      mathTitle: 'Derivative Chain & Fixed 60 Hz Step',
      mathFormula: 'v = \\frac{dx}{dt}, \\qquad a = \\frac{dv}{dt}, \\qquad j = \\frac{da}{dt} \\approx \\frac{a_t - a_{t-1}}{\\Delta t}',
      mathExplanation: 'Shrinking the time step makes the math react instantly—and snapping brake force from 0 to full in one blink makes the top number huge, spiking jerk right through the roof. Ease the brake on gradually and that spike melts away so the chai stays safely in the cup!',
      clearanceQuestion: 'Which physical quantity physically spills the dashboard chai cup?',
      clearanceOptions: ['Steady cruising speed', 'Constant gentle deceleration', 'Sudden spike in Jerk (da/dt)', 'Wide lane width'],
      clearanceCorrectIdx: 2,
      controls: [
        { id: 'pedalRamp', label: 'Brake Ramp Smoothness', min: 1, max: 10, step: 1, defaultValue: 2, unit: '/10' },
        { id: 'brakeForce', label: 'Peak Brake Demand', min: 20, max: 100, step: 5, defaultValue: 85, unit: '%' },
        { id: 'stepHz', label: 'Physics Rate', min: 5, max: 60, step: 5, defaultValue: 60, unit: 'Hz' },
      ],
      goals: [
        { id: 'spill', text: 'Use harsh snap braking (smoothness ≤ 2) to trigger a chai spill' },
        { id: 'smooth', text: 'Set smoothness ≥ 7 to complete a silky stop with peak jerk ≤ 3.5 m/s³' },
      ],
      linkedTerms: ['jerk'],
      accent: '#38bdf8',
      deepLesson: DEEP_LESSON_1_2,
    },
    {
      id: '1.3',
      moduleNum: 1,
      unitNum: 3,
      title: 'Quadratic Stopping, Latency & TTC',
      shortTitle: 'Stopping & TTC',
      city: 'Agra–Lucknow Expressway',
      durationMin: 18,
      incident: 'Cruising at 100 km/h on the Agra–Lucknow Expressway, Unit 404 eyeballed a stalled truck 24 metres ahead and thought, "Meh, 24 metres sounds huge—plenty of room!" It completely forgot its tiny 150 ms thinking blink and the nasty surprise hidden inside high-speed energy.',
      profVoice: 'Here’s the plot twist every new driver needs to feel in their bones: double your speed, and your braking distance doesn’t just double—it quadruples! Slide speed from 50 to 100 km/h and watch that shaded stopping carpet shoot across the tarmac like a runaway rug.',
      flowNodes: ['Speed v', 'Reaction v·t_lat', 'Braking v²/2μg', 'TTC = d / Δv'],
      mathTitle: 'Kinetic Energy Stopping Law & TTC',
      mathFormula: 'd_{\\text{stop}} = v \\cdot t_{\\text{lat}} + \\frac{v^2}{2\\mu g} \\qquad \\text{TTC} = \\frac{d}{v_{\\text{ego}} - v_{\\text{front}}}',
      mathExplanation: 'That sneaky little ² above v means every extra burst of speed punishes your brakes much harder—double v and braking distance multiplies by 4! Meanwhile, lower road grip μ makes the bottom smaller, stretching the whole stop even longer.',
      clearanceQuestion: 'On the same dry road, doubling speed from 50 km/h to 100 km/h multiplies braking distance by:',
      clearanceOptions: ['1.5×', '2×', '4×', '8×'],
      clearanceCorrectIdx: 2,
      controls: [
        { id: 'speedKmh', label: 'Cruise Speed', min: 30, max: 130, step: 5, defaultValue: 80, unit: 'km/h' },
        { id: 'latencyMs', label: 'System Latency', min: 0, max: 300, step: 25, defaultValue: 125, unit: 'ms' },
        { id: 'gapM', label: 'Gap to Stalled Truck', min: 15, max: 90, step: 5, defaultValue: 35, unit: 'm' },
      ],
      goals: [
        { id: 'quad', text: 'Push speed to 100+ km/h and inspect the stopping carpet exceeding 45 m' },
        { id: 'crit', text: 'Trigger a Crimson TTC alert (< 1.0 s) against the stopped truck' },
      ],
      linkedTerms: ['ttc', 'friction-circle'],
      accent: '#38bdf8',
    },
    {
      id: '1.4',
      moduleNum: 1,
      unitNum: 4,
      title: 'Kinematic Bicycle Model & ICR Wheelbase',
      shortTitle: 'Bicycle & ICR',
      city: 'Indore Roundabout',
      durationMin: 20,
      incident: 'A nimble little auto-rickshaw whipped around the Indore roundabout like it owned the place—while Unit 404’s long-bus experiment swung carelessly and kissed the inner kerb with its back wheels!',
      profVoice: 'Unlike a shopping trolley, real cars can’t slide sideways like a crab. Extend imaginary lines straight out from both axles and watch where they cross—that invisible nail in the road is the turning center (ICR). Stretch the wheelbase slider from auto to city bus and watch how wide the back swings!',
      flowNodes: ['Wheelbase L', 'Steer Angle δ', 'ICR Radius R', 'Rear Off-Track'],
      mathTitle: 'Rear-Axle Kinematic Bicycle Model',
      mathFormula: '\\dot{x} = v\\cos\\theta, \\quad \\dot{y} = v\\sin\\theta, \\quad \\dot{\\theta} = \\frac{v}{L}\\tan\\delta, \\quad R = \\frac{L}{\\tan\\delta}',
      mathExplanation: 'Make the car longer (bigger L) while keeping the wheel turned the same amount, and the turning circle radius R grows right along with it—which is why buses need wide sweeping turns. Crank the steering angle δ larger and the bottom grows, pulling your turning circle tighter.',
      clearanceQuestion: 'Keeping steering angle δ fixed, doubling a vehicle’s wheelbase L does what to its turning radius R?',
      clearanceOptions: ['Halves it', 'Keeps it equal', 'Doubles it', 'Makes it zero'],
      clearanceCorrectIdx: 2,
      controls: [
        { id: 'wheelbase', label: 'Wheelbase L', min: 2.0, max: 6.2, step: 0.2, defaultValue: 2.7, unit: 'm' },
        { id: 'steerDeg', label: 'Steering Angle δ', min: -28, max: 28, step: 2, defaultValue: 18, unit: '°' },
      ],
      goals: [
        { id: 'bus', text: 'Morph to City Bus (L ≥ 5.8 m) to see rear-wheel off-tracking widen' },
        { id: 'tight', text: 'Tune steering so turning radius R drops below 15 m' },
      ],
      linkedTerms: ['bicycle-model'],
      accent: '#38bdf8',
    },
    {
      id: '1.5',
      moduleNum: 1,
      unitNum: 5,
      title: 'Friction Circle & Monsoon Skid Pad',
      shortTitle: 'Friction Circle',
      city: 'Mumbai Sea Link',
      durationMin: 22,
      incident: 'In full July monsoon spray on the Mumbai Sea Link curve, Unit 404 tried to turn sharply and stomp the brakes at the exact same moment—and glided gracefully sideways straight toward the outer guardrail.',
      profVoice: 'Every tyre holds one single piggy-bank of grip. Turning spends sideways coins; braking spends forward coins. Wait until you shrink road grip μ in rain and watch that green circle squeeze tight—step one pixel outside the ring and physics ignores your steering wheel!',
      flowNodes: ['Surface μ', 'Cornering v²/r', 'Brake a_long', '√(a_lat²+a_long²) ≤ μg'],
      mathTitle: 'Traction / Friction Circle Constraint',
      mathFormula: 'a_{\\text{lat}} = \\frac{v^2}{r} \\qquad \\sqrt{a_{\\text{lat}}^2 + a_{\\text{long}}^2} \\le \\mu g',
      mathExplanation: 'Pour rain onto the road and grip μ drops from roughly 0.9 down to 0.4—shrinking that safe circle to less than half its dry size! And because v² sits on top of cornering force, slowing down just a bit before a wet curve frees up huge grip for steering.',
      clearanceQuestion: 'Why does slamming the brakes mid-corner trigger an immediate understeer skid on wet asphalt?',
      clearanceOptions: ['Gravity reverses direction', 'Braking + cornering together exceed μg', 'Engine rpm drops too low', 'Wheelbase shortens'],
      clearanceCorrectIdx: 1,
      controls: [
        { id: 'entrySpeed', label: 'Corner Entry Speed', min: 30, max: 110, step: 5, defaultValue: 75, unit: 'km/h' },
        { id: 'brakePct', label: 'Mid-Corner Brake', min: 0, max: 100, step: 5, defaultValue: 30, unit: '%' },
        { id: 'mu', label: 'Road Friction μ', min: 0.38, max: 0.95, step: 0.05, defaultValue: 0.55, unit: 'μ' },
      ],
      goals: [
        { id: 'skid', text: 'Push force dot outside the Friction Circle ring to observe understeer skid' },
        { id: 'hold', text: 'Set wet μ ≤ 0.45 and keep utilization safely inside ≤ 95% of grip' },
      ],
      linkedTerms: ['friction-circle'],
      accent: '#38bdf8',
    },
    {
      id: '1.6',
      moduleNum: 1,
      unitNum: 6,
      title: 'PID Cruise Control Oscilloscope',
      shortTitle: 'PID Control',
      city: 'Bengaluru Flyover',
      durationMin: 20,
      incident: 'Climbing the Electronic City flyover with a lazy fixed throttle, Unit 404 groaned down to 54 km/h uphill… then celebrated wildly on the downhill side and shot past 88 km/h!',
      profVoice: 'Meet the three tiny pedal coaches inside PID: P stares at how far off speed is right now, I keeps a little diary about stubborn hills that keep slowing you down, and D taps your shoulder saying "easy, you’re approaching fast—don’t overshoot!" Go ahead and break stability on purpose first; it’s the best way to feel it.',
      flowNodes: ['Target − Actual', 'P (Present)', 'I (Past Grudge)', 'D (Future Brake)'],
      mathTitle: 'Discrete PID Control Law',
      mathFormula: 'u(t) = K_p\\,e(t) + K_i\\int e(\\tau)\\,d\\tau + K_d\\,\\frac{de}{dt}',
      mathExplanation: 'Turn Kp up too high on its own and every small mistake turns into a wild gas-brake bounce like a nervous beginner driver. Adding a pinch of Kd acts like a shock absorber that calms the wobble, while gentle Ki finally nudges you right up onto the dashed target line uphill.',
      clearanceQuestion: 'Which PID term primarily stops Unit 404 from violently overshooting the target line?',
      clearanceOptions: ['Derivative (D)', 'Zero gain', 'Open-loop throttle', 'Double Integral'],
      clearanceCorrectIdx: 0,
      controls: [
        { id: 'kp', label: 'Proportional Kp', min: 0.2, max: 4.5, step: 0.1, defaultValue: 1.6, unit: '' },
        { id: 'ki', label: 'Integral Ki', min: 0, max: 1.2, step: 0.05, defaultValue: 0.2, unit: '' },
        { id: 'kd', label: 'Derivative Kd', min: 0, max: 1.5, step: 0.05, defaultValue: 0.35, unit: '' },
      ],
      goals: [
        { id: 'osc', text: 'Crank Kp ≥ 3.2 with Kd ≤ 0.1 to induce rollercoaster oscillation' },
        { id: 'damp', text: 'Tune Kd ≥ 0.45 and Ki ≥ 0.25 for calm tracking near 70 km/h' },
      ],
      linkedTerms: ['pid'],
      accent: '#38bdf8',
    },
    {
      id: '1.7',
      moduleNum: 1,
      unitNum: 7,
      title: 'Pure Pursuit & Stanley Controllers',
      shortTitle: 'Pure Pursuit',
      city: 'Hyderabad S-Curve',
      durationMin: 22,
      incident: 'On the sweeping HITEC City flyover S-curve, Unit 404 couldn’t pick a personality—it either lazily sliced straight across the inner divider or wiggled down the lane like a startled snake at 95 km/h!',
      profVoice: 'Pure Pursuit chases a glowing target dot ahead on the lane, just like dangling a carrot in front of your car. Pull the dot too close and it gets twitchy; throw it too far ahead and it cheats corners! Then flip to Stanley mode to watch how scaling by speed keeps highway steering calm.',
      flowNodes: ['Lane Centerline', 'Lookahead Distance', 'Cross-Track Error', 'Steer Angle δ'],
      mathTitle: 'Pure Pursuit & Stanley Lateral Laws',
      mathFormula: '\\delta_{\\text{PP}} = \\arctan\\!\\left(\\frac{2L\\sin\\alpha}{L_d}\\right) \\qquad \\delta_{\\text{Stanley}} = \\psi_e + \\arctan\\!\\left(\\frac{k\\,e_{\\text{ct}}}{v + \\varepsilon}\\right)',
      mathExplanation: 'Make Pure Pursuit’s lookahead Ld bigger and the fraction gets smaller, producing softer, lazier turns (which start cutting corners!). In Stanley, speed v sits underneath—so driving faster automatically dials steering gentler and stops scary high-speed wobbles.',
      clearanceQuestion: 'What typically happens when Pure Pursuit’s lookahead distance Ld is set far too long?',
      clearanceOptions: ['Violent snake-wobble', 'Lazy corner-cutting across the apex', 'Instant wheel lock', 'Car drives backward'],
      clearanceCorrectIdx: 1,
      controls: [
        { id: 'mode', label: 'Mode (0=PP, 1=Stanley)', min: 0, max: 1, step: 1, defaultValue: 0, unit: '' },
        { id: 'lookahead', label: 'Lookahead Ld', min: 5, max: 28, step: 1, defaultValue: 13, unit: 'm' },
        { id: 'stanleyK', label: 'Stanley Gain k', min: 0.4, max: 3.0, step: 0.1, defaultValue: 1.4, unit: '' },
      ],
      goals: [
        { id: 'pp', text: 'Test short Ld (≤ 7 m) vs long Ld (≥ 22 m) in Pure Pursuit mode' },
        { id: 'stan', text: 'Switch to Stanley (mode = 1) and observe low cross-track error' },
      ],
      linkedTerms: ['pure-pursuit'],
      accent: '#38bdf8',
    },
  ],
};

export const MODULE_2: ModuleSpec = {
  num: 2,
  slug: 'module-2',
  title: 'Eyes in the Storm: Perception & Fusion',
  subtitle: 'Dark Optical Chamber',
  worldLabel: 'SENSOR & STATE ESTIMATION LAB',
  accent: '#34d399',
  targetHours: '~2h 30m',
  units: [
    {
      id: '2.1',
      moduleNum: 2,
      unitNum: 1,
      title: 'Camera, Radar, LiDAR & Bus Occlusion',
      shortTitle: 'Occlusion Shadows',
      city: 'Bengaluru ORR',
      durationMin: 18,
      incident: 'A giant BMTC bus pulled up at a Bengaluru stop. Hidden completely behind its steel shoulder, a scooter popped out with barely 6 metres to spare—Unit 404’s fancy lasers had no idea it even existed!',
      profVoice: 'Here’s a good reality check: neither cameras nor expensive laser scanners have X-ray vision! Drag that sneaky scooter straight into the dark blind-spot triangle behind the bus, then flip between LiDAR, Radar, and Camera to discover what each "eye" is great at—and what fools it.',
      flowNodes: ['Sensor Modality', 'Raycasting', 'Shadow Wedge', 'Safe Speed Cap'],
      mathTitle: 'Geometric Occlusion Cone Speed Limit',
      mathFormula: 'v_{\\text{safe}} = \\sqrt{2\\mu g\\,d_{\\text{blind}}} - \\mu g\\,t_{\\text{lat}}',
      mathExplanation: 'The closer that blind corner is (smaller d_blind) or the slipperier the road gets (smaller μ), the lower Unit 404 has to cap its speed so it can still stop in time if someone pops out unexpectedly!',
      clearanceQuestion: 'Which sensor measures target speed directly via Doppler waves even through heavy rain?',
      clearanceOptions: ['Visible-light Camera', 'Millimetre-wave Radar', 'Ultrasound horn', 'Wheel encoder'],
      clearanceCorrectIdx: 1,
      controls: [
        { id: 'sensorType', label: 'Mode (0=LiDAR 1=Radar 2=Cam)', min: 0, max: 2, step: 1, defaultValue: 0, unit: '' },
        { id: 'scooterOffset', label: 'Scooter Hide Offset', min: -12, max: 12, step: 1, defaultValue: -2, unit: 'm' },
        { id: 'busX', label: 'Bus Position', min: -10, max: 15, step: 1, defaultValue: 2, unit: 'm' },
      ],
      goals: [
        { id: 'hide', text: 'Hide the scooter directly inside the bus’s dark shadow cone' },
        { id: 'radar', text: 'Flip across LiDAR, Radar, and Camera modes to compare weaknesses' },
      ],
      linkedTerms: ['occlusion'],
      accent: '#34d399',
    },
    {
      id: '2.2',
      moduleNum: 2,
      unitNum: 2,
      title: 'Gaussian Bell Curves & Fog Dropouts',
      shortTitle: 'Noise & Fog',
      city: 'Agra–Lucknow Fog',
      durationMin: 20,
      incident: 'Thick December winter fog blanketed the Agra–Lucknow Expressway. Laser bounces scattered by two metres left and right, and almost one in five readings vanished completely—causing Unit 404 to tap panic brakes at thin air!',
      profVoice: 'Real-world sensors aren’t spotless calculators; in fog and dust they behave more like a sleepy friend guessing distances. Watch each wobbly reading plop down onto the bar chart and naturally build that famous Bell Curve right before your eyes!',
      flowNodes: ['Raw Echo', 'Noise σ Jitter', 'Dropouts %', '68–95–99.7% Rule'],
      mathTitle: 'Gaussian Probability Density Function',
      mathFormula: 'p(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}}\\exp\\!\\left(-\\frac{(x - \\mu)^2}{2\\sigma^2}\\right)',
      mathExplanation: 'Stretch the spread number σ bigger (thicker fog!) and the bell squishes wide and flat—meaning readings bounce wildly far from truth. Keep σ tiny on a clear day and almost every guess stacks sharply right around the real distance.',
      clearanceQuestion: 'At 108 km/h (30 m/s), how far does Unit 404 travel blind during a 200 ms sensor lag?',
      clearanceOptions: ['0.6 m', '2.0 m', '6.0 m', '18.0 m'],
      clearanceCorrectIdx: 2,
      controls: [
        { id: 'noiseStd', label: 'Fog Noise σ', min: 0.2, max: 2.8, step: 0.2, defaultValue: 0.8, unit: 'm' },
        { id: 'dropoutPct', label: 'Signal Dropouts', min: 0, max: 50, step: 5, defaultValue: 10, unit: '%' },
        { id: 'latencyMs', label: 'Pipeline Lag', min: 0, max: 250, step: 25, defaultValue: 75, unit: 'ms' },
      ],
      goals: [
        { id: 'widen', text: 'Push noise σ ≥ 2.0 m to watch the bell curve flatten dramatically' },
        { id: 'lag', text: 'Raise pipeline latency ≥ 175 ms to reveal the ghost lag gap' },
      ],
      linkedTerms: ['gaussian-noise'],
      accent: '#34d399',
    },
    {
      id: '2.3',
      moduleNum: 2,
      unitNum: 3,
      title: 'Click-to-Place Log-Odds Occupancy Grids',
      shortTitle: 'Occupancy Grid',
      city: 'Indore Market Road',
      durationMin: 20,
      incident: 'Someone tipped a painted barricade and a pile of bricks right across Indore Market Road. A stubborn car brain trained only to hunt for "cars" and "bikes" stared right at the bricks, shrugged, and kept rolling!',
      profVoice: 'You don’t need to know a mystery object’s birthday to avoid bumping into it! Tap any squares right on the map to drop surprise debris—every laser hit nudges that square’s confidence steadily darker, building a reliable "blocked vs. clear" mosaic even for bizarre shapes.',
      flowNodes: ['Cell Grid', 'Laser Hit / Miss', 'Log-Odds Update', 'Occupancy Map'],
      mathTitle: 'Bayesian Log-Odds Grid Update',
      mathFormula: 'l_t(m) = l_{t-1}(m) + \\log\\frac{p}{1-p} \\qquad p = \\frac{1}{1 + e^{-l}}',
      mathExplanation: 'Normally, combining clues means multiplying annoying tiny decimals. Turning them into log-odds turns every laser hit into a quick "+1 bump toward blocked" and every miss into a quick "−1 toward clear"—so computers update thousands of squares effortlessly 60 times a second!',
      clearanceQuestion: 'Why do autonomous stacks store occupancy grid beliefs as log-odds instead of raw probabilities?',
      clearanceOptions: ['Easier colours', 'Multiplication turns into fast addition', 'Only works in fog', 'Eliminates LiDAR'],
      clearanceCorrectIdx: 1,
      controls: [
        { id: 'hitStrength', label: 'Hit Confidence Δl', min: 0.3, max: 1.8, step: 0.1, defaultValue: 0.9, unit: '' },
        { id: 'clearGrid', label: 'Pulse Clear (1=Reset)', min: 0, max: 1, step: 1, defaultValue: 0, unit: '' },
      ],
      goals: [
        { id: 'paint', text: 'Click/tap at least 3 road cells to place unknown debris barricades' },
        { id: 'conf', text: 'Increase Hit Confidence Δl ≥ 1.3 to lock high-certainty amber/rose cells' },
      ],
      linkedTerms: ['occupancy-grid'],
      accent: '#34d399',
    },
    {
      id: '2.4',
      moduleNum: 2,
      unitNum: 4,
      title: 'Split-Vision 2D Kalman Filter',
      shortTitle: 'Kalman Filter',
      city: 'Mumbai Monsoon',
      durationMin: 22,
      incident: 'During a full-blast Mumbai downpour, raindrops photobombed the radar and made tracked cars teleport wildly left and right! Raw steering twitched like a caffeinated squirrel while our Kalman Filter cruised calmly on.',
      profVoice: 'A 10-ton truck can’t teleport sideways just because a raindrop hit the sensor! Grab the glowing Split Curtain and drag it right across the highway—on one side you’ll see shaky raw chaos, and on the other, Unit 404’s rock-steady filtered lock.',
      flowNodes: ['Predict (Physics)', 'Noisy Reading', 'Kalman Gain K', 'Calm Estimate'],
      mathTitle: 'Kalman Gain & Covariance Balance',
      mathFormula: 'K = \\frac{P}{P + R} \\qquad \\hat{x} = x_{\\text{pred}} + K\\,(z - x_{\\text{pred}})',
      mathExplanation: 'Think of K as a trust slider between 0 and 1. When heavy rain blows up sensor messiness R, the bottom of the fraction grows and K shrinks near zero—telling Unit 404, "Ignore that wild blip and trust your own smooth speed estimate more!"',
      clearanceQuestion: 'When heavy rain makes sensor noise R very large, what happens to the Kalman Gain K?',
      clearanceOptions: ['K rises near 1 (trust raw)', 'K drops toward 0 (trust prediction)', 'K turns negative', 'Nothing changes'],
      clearanceCorrectIdx: 1,
      controls: [
        { id: 'splitPct', label: 'Split Curtain %', min: 5, max: 95, step: 1, defaultValue: 50, unit: '%' },
        { id: 'measNoise', label: 'Rain Noise R', min: 0.3, max: 3.0, step: 0.2, defaultValue: 1.6, unit: 'm' },
      ],
      goals: [
        { id: 'wipe', text: 'Drag the split curtain across the highway (below 25% or above 75%)' },
        { id: 'mse', text: 'Verify Kalman filtered error stays strictly below raw sensor error' },
      ],
      linkedTerms: ['kalman'],
      accent: '#34d399',
    },
    {
      id: '2.5',
      moduleNum: 2,
      unitNum: 5,
      title: 'Multi-Sensor Fusion & Curved EKF',
      shortTitle: 'Sensor Fusion',
      city: 'Hyderabad Curve',
      durationMin: 22,
      incident: 'Blazing evening sun glare half-blinded the camera on a sweeping Hyderabad bend, while a basic straight-line filter kept guessing cars would fly straight off the curve!',
      profVoice: 'Two imperfect eyes are way smarter than one! Crank camera glare way up and watch Radar calmly pick up the slack—while the fused green uncertainty bubble stays tighter than either sensor could manage by itself.',
      flowNodes: ['Camera σ_cam', 'Radar σ_rad', 'Fused Ellipse', 'EKF Tangent'],
      mathTitle: 'Inverse-Variance Fusion & Jacobian',
      mathFormula: 'x_{\\text{fused}} = \\frac{x_1 / \\sigma_1^2 + x_2 / \\sigma_2^2}{1 / \\sigma_1^2 + 1 / \\sigma_2^2}',
      mathExplanation: 'Whichever sensor is fuzzier has a bigger σ on the bottom, so it automatically gets a smaller vote! Meanwhile, the steadier sensor gets the loudest microphone—giving you a blended answer sharper than going solo.',
      clearanceQuestion: 'Fusing a camera and radar with independent Gaussian noise always produces:',
      clearanceOptions: ['Wider uncertainty', 'Smaller variance than either alone', 'Zero latency', 'Pure random drift'],
      clearanceCorrectIdx: 1,
      controls: [
        { id: 'camSigma', label: 'Camera Glare σ', min: 0.4, max: 3.5, step: 0.2, defaultValue: 1.2, unit: 'm' },
        { id: 'radarSigma', label: 'Radar Noise σ', min: 0.4, max: 3.5, step: 0.2, defaultValue: 1.1, unit: 'm' },
      ],
      goals: [
        { id: 'glare', text: 'Spike camera glare σ ≥ 2.8 to watch Radar carry the fused estimate' },
        { id: 'tight', text: 'Balance both sensors ≤ 1.0 m for a razor-tight fused ellipse' },
      ],
      linkedTerms: ['kalman', 'gaussian-noise'],
      accent: '#34d399',
    },
    {
      id: '2.6',
      moduleNum: 2,
      unitNum: 6,
      title: 'Tunnel Wheel-Drift vs. 140-Dot Particle Filter',
      shortTitle: 'Particle Filter',
      city: 'Mumbai Coastal Tunnel',
      durationMin: 22,
      incident: 'Roll into a long Mumbai coastal tunnel and satellite GPS dies instantly. Counting wheel spins on damp concrete fooled Unit 404 into thinking it had drifted 14 metres sideways straight into the concrete wall!',
      profVoice: 'When one guess isn’t enough, throw 140 tiny guesses across the tunnel at once! As wet tyres slip, the cloud spreads out honestly—then tap Pillar Fix to flash a landmark pole and watch the guesses matching reality survive and snap tightly onto the truth.',
      flowNodes: ['140 Particles', 'Motion + Slip', 'Pillar Match', 'Resample Cloud'],
      mathTitle: 'Sequential Monte Carlo Weighting',
      mathFormula: 'w_i \\leftarrow w_i \\cdot p\\!\\left(z_t \\mid x_t^{(i)}\\right) \\qquad \\text{ESS} = \\frac{1}{\\sum_i w_i^2}',
      mathExplanation: 'Every time a real landmark matches a guess, that particle’s score weight w grows heavier; terrible guesses fade out. When only a few healthy guesses remain (ESS drops low), we clone the winners so the cloud stays sharp through long tunnels!',
      clearanceQuestion: 'Why does pure wheel-encoder odometry fail inside long wet tunnels?',
      clearanceOptions: ['Errors drift & accumulate with zero GPS fix', 'Sound echoes', 'Headlights overheat', 'Tunnels bend time'],
      clearanceCorrectIdx: 0,
      controls: [
        { id: 'slipDrift', label: 'Wheel Slip Drift', min: 0, max: 2.5, step: 0.25, defaultValue: 1.0, unit: 'm/s' },
        { id: 'beaconPulse', label: 'Pillar Fix (1=Lock)', min: 0, max: 1, step: 1, defaultValue: 0, unit: '' },
      ],
      goals: [
        { id: 'drift', text: 'Raise wheel slip drift ≥ 1.5 to watch particles spread along the tunnel' },
        { id: 'lock', text: 'Toggle Pillar Fix = 1 to collapse the 140-dot cloud tightly onto truth' },
      ],
      linkedTerms: ['kalman'],
      accent: '#34d399',
    },
    {
      id: '2.7',
      moduleNum: 2,
      unitNum: 7,
      title: 'Elliptical Gating & 1.5s Future Ghosts',
      shortTitle: 'Tracking & Ghosts',
      city: 'Bengaluru Hebbal',
      durationMin: 24,
      incident: 'Two scooters crisscrossed tightly beneath Bengaluru’s Hebbal flyover. A simple tracker got confused, swapped their ID badges mid-intersection, and briefly erased Unit 404’s warning about the scooter heading straight into its lane!',
      profVoice: 'To stop crossing vehicles from swapping name-tags, trackers wrap every car in a smart "likely zone" oval based on its speed and uncertainty. Stretch the Ghost Horizon slider too, and watch Unit 404 peek a couple of seconds into the future to spot trouble early!',
      flowNodes: ['Track IDs', 'Mahalanobis Gate', 'ID Association', '1.5s Ghost Path'],
      mathTitle: 'Mahalanobis Gating Distance',
      mathFormula: 'd_M = \\sqrt{(z - \\hat{x})^\\top S^{-1} (z - \\hat{x})} \\le \\chi_{\\text{gate}}',
      mathExplanation: 'Shrink the gate tightly and wild stray dots get rejected instead of hijacking the wrong car’s badge; open it too wide and nearby scooters can accidentally swap names when they cross paths.',
      clearanceQuestion: 'Why do autonomous trackers project 1.5 s future ghost paths for neighbors?',
      clearanceOptions: ['Decorative trails', 'Predict upcoming crossing conflicts early', 'Hide slow cars', 'Save battery'],
      clearanceCorrectIdx: 1,
      controls: [
        { id: 'gateRadius', label: 'Gate Radius χ', min: 0.8, max: 4.0, step: 0.2, defaultValue: 2.2, unit: 'σ' },
        { id: 'horizon', label: 'Ghost Horizon', min: 0.5, max: 2.5, step: 0.25, defaultValue: 1.5, unit: 's' },
      ],
      goals: [
        { id: 'gate', text: 'Shrink gate tightly (≤ 1.4σ) then widen to ≥ 3.0σ to compare swaps' },
        { id: 'ghost', text: 'Extend Ghost Horizon ≥ 2.0 s to forecast future merge conflict early' },
      ],
      linkedTerms: ['kalman', 'ttc'],
      accent: '#34d399',
    },
  ],
};
