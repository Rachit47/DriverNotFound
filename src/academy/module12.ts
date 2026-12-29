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
      incident: 'On the fast 8-lane Hyderabad Outer Ring Road, Unit 404 panicked at a truck moving right beside it—confusing map speed with relative closing speed.',
      profVoice: 'Before Unit 404 can judge a single gap, it must separate the city map (World Frame) from its own bumper view (Ego Frame). Drag the target speed and watch how the relative arrow shrinks or flips.',
      flowNodes: ['World GPS (x,y)', 'Rotate by −θ', 'Ego Frame', 'Closing Speed'],
      mathTitle: '2D Frame Rotation & Relative Velocity',
      mathFormula: 'v_{\\text{rel}} = v_{\\text{ego}} - v_{\\text{target}}\\cos\\theta',
      mathExplanation: 'Rotating the map by −yaw locks Unit 404 straight ahead. Same-lane closing speed shrinks when speeds match, while head-on wrong-way traffic adds together.',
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
      incident: 'Unit 404 stopped cleanly at a red light on Indore Super Corridor—yet flung Professor Easimov’s hot masala chai straight across the dashboard.',
      profVoice: 'Calculus is just asking "how steep is the hill right now?" Position slope is speed. Speed slope is push. Acceleration slope is Jerk—the chai spiller! Test a snap stop versus a smooth pedal.',
      flowNodes: ['Position x(t)', 'Slope → Speed v', 'Slope → Accel a', 'Slope → Jerk j'],
      mathTitle: 'Derivative Chain & Fixed 60 Hz Step',
      mathFormula: 'v = \\frac{dx}{dt}, \\qquad a = \\frac{dv}{dt}, \\qquad j = \\frac{da}{dt} \\approx \\frac{a_t - a_{t-1}}{\\Delta t}',
      mathExplanation: 'At 60 Hz (Δt = 1/60 s), snapping brake demand from 0 to −9 m/s² spikes jerk massively. Ramping deceleration gently keeps jerk under 3.0 m/s³.',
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
      incident: 'At 100 km/h, Unit 404 trusted raw metres ("24 m looks plenty!"). It failed to notice its own 150 ms thinking blink and squared braking energy.',
      profVoice: 'Doubling speed does not double stopping distance—it quadruples it! Push speed up from 50 to 100 km/h and watch the shaded stopping carpet stretch explosively ahead.',
      flowNodes: ['Speed v', 'Reaction v·t_lat', 'Braking v²/2μg', 'TTC = d / Δv'],
      mathTitle: 'Kinetic Energy Stopping Law & TTC',
      mathFormula: 'd_{\\text{stop}} = v \\cdot t_{\\text{lat}} + \\frac{v^2}{2\\mu g} \\qquad \\text{TTC} = \\frac{d}{v_{\\text{ego}} - v_{\\text{front}}}',
      mathExplanation: 'Because kinetic energy grows with v², braking distance scales fourfold whenever speed doubles. TTC converts metres into seconds left to react.',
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
      incident: 'A tiny auto-rickshaw zipped cleanly around the Indore roundabout, while Unit 404’s long-bus prototype clipped the inner kerb with its rear bumper.',
      profVoice: 'Real cars cannot crab-walk sideways! Extend lines perpendicular to both axles and watch them meet at the Instantaneous Centre of Rotation (ICR). Morph wheelbase L live.',
      flowNodes: ['Wheelbase L', 'Steer Angle δ', 'ICR Radius R', 'Rear Off-Track'],
      mathTitle: 'Rear-Axle Kinematic Bicycle Model',
      mathFormula: '\\dot{x} = v\\cos\\theta, \\quad \\dot{y} = v\\sin\\theta, \\quad \\dot{\\theta} = \\frac{v}{L}\\tan\\delta, \\quad R = \\frac{L}{\\tan\\delta}',
      mathExplanation: 'Curvature κ = 1/R drops as wheelbase L grows. Longer buses require noticeably larger steering angles or wider outer swings to clear tight kerbs.',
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
      incident: 'During July monsoon spray on the Mumbai Sea Link ramp, Unit 404 braked hard mid-corner and slid straight toward the outer guardrail.',
      profVoice: 'Every tyre holds ONE shared grip budget of μg. Turning eats sideways grip; braking eats forward grip. Cross that shrinking wet ring and physics takes over!',
      flowNodes: ['Surface μ', 'Cornering v²/r', 'Brake a_long', '√(a_lat²+a_long²) ≤ μg'],
      mathTitle: 'Traction / Friction Circle Constraint',
      mathFormula: 'a_{\\text{lat}} = \\frac{v^2}{r} \\qquad \\sqrt{a_{\\text{lat}}^2 + a_{\\text{long}}^2} \\le \\mu g',
      mathExplanation: 'Standing rain puddles cut μ from 0.92 down to 0.38—shrinking the usable grip circle by nearly 60%. Always brake straight before entering a wet curve.',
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
      incident: 'Climbing the Electronic City flyover, Unit 404’s naive fixed throttle sagged to 54 km/h uphill and surged past 88 km/h downhill.',
      profVoice: 'PID is three everyday instincts: P pushes on present error, I remembers a stubborn uphill grudge, and D eases off before you overshoot! Try breaking stability first, then tame it.',
      flowNodes: ['Target − Actual', 'P (Present)', 'I (Past Grudge)', 'D (Future Brake)'],
      mathTitle: 'Discrete PID Control Law',
      mathFormula: 'u(t) = K_p\\,e(t) + K_i\\int e(\\tau)\\,d\\tau + K_d\\,\\frac{de}{dt}',
      mathExplanation: 'Pure P leaves steady-state droop on hills. Too much Kp without Kd triggers wild oscillation. Derivative damping calms overshoot while gentle Ki erases hill droop.',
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
      incident: 'On the HITEC City flyover S-curve, Unit 404 either cut straight across the inner divider or snake-wobbled violently at 95 km/h.',
      profVoice: 'Pure Pursuit chases a carrot dot on a glowing lookahead ring. Too short = nervous snake wobble. Too long = lazy corner cutting. Flip to Stanley to see speed-scaled front-axle tracking!',
      flowNodes: ['Lane Centerline', 'Lookahead Distance', 'Cross-Track Error', 'Steer Angle δ'],
      mathTitle: 'Pure Pursuit & Stanley Lateral Laws',
      mathFormula: '\\delta_{\\text{PP}} = \\arctan\\!\\left(\\frac{2L\\sin\\alpha}{L_d}\\right) \\qquad \\delta_{\\text{Stanley}} = \\psi_e + \\arctan\\!\\left(\\frac{k\\,e_{\\text{ct}}}{v + \\varepsilon}\\right)',
      mathExplanation: 'Dividing cross-track error by speed v+ε automatically calms Stanley steering at highway pace, preventing high-speed hunting.',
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
      incident: 'A tall BMTC bus paused at an informal bay on Bengaluru ORR. A scooter darted from its blind corner—invisible to lasers until it was 6 metres away.',
      profVoice: 'No laser sees through steel! Flip between Camera, Radar, and LiDAR rays and move the hidden scooter straight inside the pitch-black shadow wedge behind the bus.',
      flowNodes: ['Sensor Modality', 'Raycasting', 'Shadow Wedge', 'Safe Speed Cap'],
      mathTitle: 'Geometric Occlusion Cone Speed Limit',
      mathFormula: 'v_{\\text{safe}} = \\sqrt{2\\mu g\\,d_{\\text{blind}}} - \\mu g\\,t_{\\text{lat}}',
      mathExplanation: 'If an object can emerge from a shadow edge d metres away, Unit 404 must cap speed so stopping distance never exceeds visible clearance.',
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
      incident: 'Thick December fog on the Agra–Lucknow Expressway smeared laser returns by ±2 m and dropped 18% of frames—triggering phantom emergency braking.',
      profVoice: 'Real sensors deliver messy guesses, not clean exact numbers. Watch every shaky reading drop onto the histogram and assemble a live Gaussian Bell Curve!',
      flowNodes: ['Raw Echo', 'Noise σ Jitter', 'Dropouts %', '68–95–99.7% Rule'],
      mathTitle: 'Gaussian Probability Density Function',
      mathFormula: 'p(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}}\\exp\\!\\left(-\\frac{(x - \\mu)^2}{2\\sigma^2}\\right)',
      mathExplanation: 'Roughly 68% of readings land inside ±1σ, 95% inside ±2σ, and 99.7% inside ±3σ. Pipeline latency shifts the whole mean behind reality.',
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
      incident: 'An unlabelled overturned barricade and brick pile appeared on Indore Market Road—a classifier looking only for "cars" drove blind.',
      profVoice: 'Click or tap any cell directly on the grid to place unknown debris! Every laser hit shifts cell belief smoothly using Bayesian log-odds instead of brittle on/off flags.',
      flowNodes: ['Cell Grid', 'Laser Hit / Miss', 'Log-Odds Update', 'Occupancy Map'],
      mathTitle: 'Bayesian Log-Odds Grid Update',
      mathFormula: 'l_t(m) = l_{t-1}(m) + \\log\\frac{p}{1-p} \\qquad p = \\frac{1}{1 + e^{-l}}',
      mathExplanation: 'Working in log-odds turns slow probability multiplications into simple, fast additions—perfect for 60 Hz robotics maps.',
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
      incident: 'Heavy Mumbai rain scattered radar pings wildly left and right. Raw detections jerked steering every frame while the Kalman Filter glided calmly.',
      profVoice: 'Drag the glowing Split-Vision Curtain left and right directly across the canvas! Wipe stormy raw sensor chaos into Unit 404’s calm Emerald Kalman lock.',
      flowNodes: ['Predict (Physics)', 'Noisy Reading', 'Kalman Gain K', 'Calm Estimate'],
      mathTitle: 'Kalman Gain & Covariance Balance',
      mathFormula: 'K = \\frac{P}{P + R} \\qquad \\hat{x} = x_{\\text{pred}} + K\\,(z - x_{\\text{pred}})',
      mathExplanation: 'When sensor variance R skyrockets in rain, Kalman Gain K shrinks automatically—trusting smooth motion physics over wild outlier pings.',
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
      incident: 'Sun glare blinded the camera while curves bent linear Kalman predictions sideways off the lane.',
      profVoice: 'Remember Module 1’s tangent slope? The Extended Kalman Filter (EKF) bends predictions around curves using local tangent slopes while fusing Camera + Radar covariances.',
      flowNodes: ['Camera σ_cam', 'Radar σ_rad', 'Fused Ellipse', 'EKF Tangent'],
      mathTitle: 'Inverse-Variance Fusion & Jacobian',
      mathFormula: 'x_{\\text{fused}} = \\frac{x_1 / \\sigma_1^2 + x_2 / \\sigma_2^2}{1 / \\sigma_1^2 + 1 / \\sigma_2^2}',
      mathExplanation: 'Fusing two independent sensors always shrinks uncertainty smaller than either sensor alone—unless one sensor fails silently with bias.',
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
      incident: 'Inside a GPS-dead Mumbai tunnel, wet wheel slip made odometry drift 14 metres into the adjacent concrete wall.',
      profVoice: 'Instead of putting all bets on one guess, deploy 140 weighted particle hypotheses! The moment a tunnel pillar flashes past, matching particles survive and snap the cloud tight.',
      flowNodes: ['140 Particles', 'Motion + Slip', 'Pillar Match', 'Resample Cloud'],
      mathTitle: 'Sequential Monte Carlo Weighting',
      mathFormula: 'w_i \\leftarrow w_i \\cdot p\\!\\left(z_t \\mid x_t^{(i)}\\right) \\qquad \\text{ESS} = \\frac{1}{\\sum_i w_i^2}',
      mathExplanation: 'Effective Sample Size (ESS) triggers systematic resampling so particles never collapse permanently during long GPS outages.',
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
      incident: 'Two scooters crossed tightly at Hebbal flyover; naive nearest-neighbor swapped their IDs and erased Unit 404’s predicted brake path.',
      profVoice: 'Mahalanobis gating wraps every track in a statistical gate so crossing targets stop stealing IDs—and lets us roll calm 1.5 s future ghost footprints.',
      flowNodes: ['Track IDs', 'Mahalanobis Gate', 'ID Association', '1.5s Ghost Path'],
      mathTitle: 'Mahalanobis Gating Distance',
      mathFormula: 'd_M = \\sqrt{(z - \\hat{x})^\\top S^{-1} (z - \\hat{x})} \\le \\chi_{\\text{gate}}',
      mathExplanation: 'Scaling distance by uncertainty ellipse S avoids false swaps when crossing vehicles momentarily pass close by.',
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
