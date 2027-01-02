import {
  computeChaiJerk,
  computeClosingSpeed,
  computeStoppingDistance,
  computeTtc,
  turningRadius,
} from '../core/physics.ts';

/**
 * Phase 2B — Crisp 6-step interactive loop for ALL Chapter 1 units (1.1–1.7):
 *   Situation → Guess → Try → See why → Name it → Check
 *
 * Pure TypeScript data (zero React/DOM) so unit tests verify word budget (<= 60 words),
 * exact step ordering, zero developer jargon, and control-ID alignment with module12.ts.
 */
export type LessonStepId = 'situation' | 'guess' | 'try' | 'see-why' | 'name-it' | 'check';
export type LessonStepTitle = 'Situation' | 'Guess' | 'Try' | 'See why' | 'Name it' | 'Check';

export interface LessonFlowStepMeta {
  id: LessonStepId;
  title: LessonStepTitle;
  headline: string;
  body: string;
}

export interface LessonFlowOption {
  id: 'a' | 'b' | 'c';
  label: string;
  correct: boolean;
  feedback: string;
}

export interface LessonFlowControlSpec {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  accent?: string;
  kind?: 'range' | 'toggle';
  toggleLabels?: [string, string];
}

export interface LessonFlowSeeWhyCard {
  title: string;
  detail: string;
  tone: 'good' | 'warn' | 'bad' | 'neutral';
}

export interface LessonFlowTerm {
  name: string;
  meaning: string;
}

export interface LessonFlowNameIt {
  terms: LessonFlowTerm[];
  formulaLatex: string;
  formulaCaption: string;
  goDeeperLabel: string;
}

export interface UnitGuidedFlow {
  unitId: string;
  city: string;
  steps: LessonFlowStepMeta[];
  guessOptions: LessonFlowOption[];
  tryControls: LessonFlowControlSpec[];
  getLiveReadout: (params: Record<string, number>) => {
    label: string;
    value: string;
    tone: 'good' | 'warn' | 'bad';
  };
  getSeeWhyCards: (params: Record<string, number>) => [LessonFlowSeeWhyCard, LessonFlowSeeWhyCard];
  nameIt: LessonFlowNameIt;
  quizOptions: LessonFlowOption[];
  nextUnitId: string | null;
  nextButtonLabel: string;
}

export const CHAPTER1_UNIT_IDS = ['1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7'] as const;
export type Chapter1UnitId = (typeof CHAPTER1_UNIT_IDS)[number];

export const CHAPTER1_FLOWS: Record<Chapter1UnitId, UnitGuidedFlow> = {
  '1.1': {
    unitId: '1.1',
    city: 'Hyderabad ORR',
    steps: [
      {
        id: 'situation',
        title: 'Situation',
        headline: 'Two cars cruise at 90 km/h — is it risky?',
        body: 'On Hyderabad ORR, Unit 404 rolls at 90 km/h beside a friend’s car matching its speed. Ahead, a slow scooter rides the wrong way at 30 km/h. High speed alone is not the real danger — closing speed is.',
      },
      {
        id: 'guess',
        title: 'Guess',
        headline: 'Which gap disappears faster?',
        body: 'Pick your guess before moving the sliders.',
      },
      {
        id: 'try',
        title: 'Try',
        headline: 'Slide the speeds and watch the gap',
        body: 'Drag Other Vehicle Speed below zero for a wrong-way scooter, then try matching Unit 404’s speed to freeze the gap.',
      },
      {
        id: 'see-why',
        title: 'See why',
        headline: 'Direction flips subtraction into addition',
        body: 'Same direction subtracts speeds. Wrong way adds them. Your car always judges danger from its own bumper.',
      },
      {
        id: 'name-it',
        title: 'Name it',
        headline: 'Relative velocity & Ego Frame',
        body: 'Measuring speed from Unit 404’s own bumper is the Ego Frame. How fast the lane gap shrinks is relative closing speed.',
      },
      {
        id: 'check',
        title: 'Check',
        headline: 'Quick check before moving on',
        body: 'Unit 404 rolls at 60 km/h. A scooter comes straight toward it at 30 km/h. What is the closing speed?',
      },
    ],
    guessOptions: [
      {
        id: 'a',
        label: '90 km/h car matching your speed',
        correct: false,
        feedback: 'Good instinct to check speed first — but matching speeds keep the gap steady (0 km/h closing)!',
      },
      {
        id: 'b',
        label: '30 km/h scooter riding wrong-way',
        correct: true,
        feedback: 'Spot on! Opposite speeds add together, so the gap vanishes fast.',
      },
      {
        id: 'c',
        label: 'Both vanish at the same rate',
        correct: false,
        feedback: 'Direction matters! Same-way traffic subtracts speeds; wrong-way traffic adds them.',
      },
    ],
    tryControls: [
      { id: 'egoSpeed', label: 'Unit 404 Speed', min: 20, max: 120, step: 5, unit: 'km/h', accent: '#0c6b45' },
      {
        id: 'targetSpeed',
        label: 'Other Vehicle Speed (− means wrong way)',
        min: -40,
        max: 100,
        step: 5,
        unit: 'km/h',
        accent: '#d98a4a',
      },
    ],
    getLiveReadout: (p) => {
      const ego = p.egoSpeed ?? 80;
      const tgt = p.targetSpeed ?? 60;
      const deg = p.headingDeg ?? 0;
      const closing = computeClosingSpeed(ego, tgt, deg);
      return {
        label: 'Closing Speed',
        value: `${closing.toFixed(0)} km/h (${(closing / 3.6).toFixed(1)} m/s)`,
        tone: closing > 60 ? 'bad' : Math.abs(closing) <= 5 ? 'good' : 'warn',
      };
    },
    getSeeWhyCards: (p) => {
      const ego = p.egoSpeed ?? 80;
      const tgt = p.targetSpeed ?? 60;
      const deg = p.headingDeg ?? 0;
      const liveClosing = computeClosingSpeed(ego, tgt, deg);
      return [
        {
          title: 'Your bench right now',
          detail: `${ego} − (${tgt}) = ${liveClosing.toFixed(0)} km/h closing`,
          tone: liveClosing > 60 ? 'bad' : Math.abs(liveClosing) <= 5 ? 'good' : 'warn',
        },
        {
          title: 'Wrong-way flip',
          detail: '60 − (−30) = 90 km/h (25 m lost per sec)',
          tone: 'bad',
        },
      ];
    },
    nameIt: {
      terms: [
        { name: 'Ego Frame', meaning: 'Measuring the road straight from your car’s own bumper.' },
        { name: 'Relative Closing Speed', meaning: 'How fast the bumper gap shrinks each second.' },
      ],
      formulaLatex: 'v_{\\text{rel}} = v_{\\text{ego}} - v_{\\text{target}}\\cos\\theta',
      formulaCaption: 'Same direction subtracts; opposite direction flips the minus into addition.',
      goDeeperLabel: 'Go Deeper: Worked examples & myths',
    },
    quizOptions: [
      {
        id: 'a',
        label: '30 km/h (60 − 30)',
        correct: false,
        feedback: 'That would be true if the scooter moved the SAME way as you. Head-on flips the sign!',
      },
      {
        id: 'b',
        label: '60 km/h (scooter ignored)',
        correct: false,
        feedback: 'The scooter is also covering distance toward you, so its speed counts too.',
      },
      {
        id: 'c',
        label: '90 km/h (60 − (−30))',
        correct: true,
        feedback: 'Exact! Opposite directions add together: 25 metres disappear every second.',
      },
    ],
    nextUnitId: '1.2',
    nextButtonLabel: 'Next: Unit 1.2 →',
  },

  '1.2': {
    unitId: '1.2',
    city: 'Indore Super Corridor',
    steps: [
      {
        id: 'situation',
        title: 'Situation',
        headline: 'It stopped safely — so why did the chai fly?',
        body: 'On Indore Super Corridor, Unit 404 spots a red light late and slams the brakes to stop in time. No crash — yet hot masala chai flies straight onto the windshield!',
      },
      {
        id: 'guess',
        title: 'Guess',
        headline: 'What actually spills the dashboard chai?',
        body: 'Pick your guess before touching the brake slider.',
      },
      {
        id: 'try',
        title: 'Try',
        headline: 'Snap stop vs. gentle feathering',
        body: 'Pull Brake Ramp Smoothness down to 2 to spill the cup, then slide it up to 10 (or ease Peak Brake Demand) to keep the chai calm.',
      },
      {
        id: 'see-why',
        title: 'See why',
        headline: 'Same stop force, totally different snap',
        body: 'Spreading the brake ramp over more time slashes the jerk spike. Passengers feel how fast push snaps on, not speed alone.',
      },
      {
        id: 'name-it',
        title: 'Name it',
        headline: 'Rate of change & Jerk',
        body: 'Speed is change in place. Acceleration is change in speed. Jerk is how abruptly acceleration itself snaps on or off.',
      },
      {
        id: 'check',
        title: 'Check',
        headline: 'Quick check before moving on',
        body: 'Two cars slow by the exact same amount. Car A brakes over 0.4 s; Car B eases in over 4.0 s. How does Car B’s jerk compare?',
      },
    ],
    guessOptions: [
      {
        id: 'a',
        label: 'Cruising steadily at 80 km/h',
        correct: false,
        feedback: 'Steady speed feels completely calm — you can sip chai smoothly on a straight highway.',
      },
      {
        id: 'b',
        label: 'Slamming the brake force on in one blink',
        correct: true,
        feedback: 'Yes! That sudden snap in push launches the chai right out of the cup.',
      },
      {
        id: 'c',
        label: 'Having a wide, empty lane ahead',
        correct: false,
        feedback: 'Lane width helps visibility, not how hard passengers jerk forward in their seats.',
      },
    ],
    tryControls: [
      { id: 'pedalRamp', label: 'Brake Ramp Smoothness', min: 1, max: 10, step: 1, unit: '/10', accent: '#0c6b45' },
      { id: 'brakeForce', label: 'Peak Brake Demand', min: 20, max: 100, step: 5, unit: '%', accent: '#d98a4a' },
    ],
    getLiveReadout: (p) => {
      const { peakJerk, spilled } = computeChaiJerk(p.brakeForce ?? 85, p.pedalRamp ?? 5);
      return {
        label: 'Peak Jerk',
        value: `${peakJerk.toFixed(1)} m/s³ · ${spilled ? 'SPILLED' : 'SAFE'}`,
        tone: spilled ? 'bad' : peakJerk <= 3.5 ? 'good' : 'warn',
      };
    },
    getSeeWhyCards: (p) => {
      const { rampTimeSec, peakJerk, spilled } = computeChaiJerk(p.brakeForce ?? 85, p.pedalRamp ?? 5);
      return [
        {
          title: 'Your ramp right now',
          detail: `${rampTimeSec.toFixed(2)} s ramp → ${peakJerk.toFixed(1)} m/s³ (${spilled ? 'spills!' : 'calm'})`,
          tone: spilled ? 'bad' : 'good',
        },
        {
          title: 'Comfort limit',
          detail: 'Keep jerk ≤ 3.5 m/s³ so masala chai stays put',
          tone: 'neutral',
        },
      ];
    },
    nameIt: {
      terms: [
        { name: 'Acceleration (a)', meaning: 'How fast your speed climbs or drops each second.' },
        { name: 'Jerk (j)', meaning: 'How abruptly braking or throttle push snaps on or off.' },
      ],
      formulaLatex: 'j = \\frac{da}{dt} \\approx \\frac{a_t - a_{t-1}}{\\Delta t}',
      formulaCaption: 'Stretching the same stop over more time (bigger Δt) drops the jerk spike sharply.',
      goDeeperLabel: 'Go Deeper: Derivative chain & examples',
    },
    quizOptions: [
      {
        id: 'a',
        label: '10× smaller jerk (much smoother)',
        correct: true,
        feedback: 'Spot on! Spreading the same braking change over 10× more time cuts jerk to one-tenth.',
      },
      {
        id: 'b',
        label: '10× larger jerk (much harsher)',
        correct: false,
        feedback: 'Longer ramp time sits on the bottom of Δa/Δt, so jerk shrinks instead of growing.',
      },
      {
        id: 'c',
        label: 'Exact same jerk either way',
        correct: false,
        feedback: 'Total speed change matches, yet how quickly you apply the brake completely changes jerk.',
      },
    ],
    nextUnitId: '1.3',
    nextButtonLabel: 'Next: Unit 1.3 →',
  },

  '1.3': {
    unitId: '1.3',
    city: 'Agra–Lucknow Expressway',
    steps: [
      {
        id: 'situation',
        title: 'Situation',
        headline: 'Double the speed — does braking room just double?',
        body: 'On the Agra–Lucknow Expressway, Unit 404 doubles its speed from 50 to 100 km/h behind a stalled truck. You might expect twice the braking room, yet the stopping zone jumps far longer.',
      },
      {
        id: 'guess',
        title: 'Guess',
        headline: 'At 2× speed on dry tarmac, braking distance becomes…',
        body: 'Make a quick prediction before sliding Cruise Speed.',
      },
      {
        id: 'try',
        title: 'Try',
        headline: 'Compare 50 km/h against 100 km/h',
        body: 'Slide Cruise Speed up past 100 km/h and shorten the gap to watch the stopping carpet shoot past the stalled truck.',
      },
      {
        id: 'see-why',
        title: 'See why',
        headline: 'Speed gets squared inside braking energy',
        body: 'Rolling during sensor delay doubles when speed doubles, while the blue braking carpet grows 4× longer because energy scales with v².',
      },
      {
        id: 'name-it',
        title: 'Name it',
        headline: 'Stopping distance & TTC',
        body: 'Time-to-Collision (TTC) packs gap and closing speed into seconds left — a cleaner alarm than metres alone.',
      },
      {
        id: 'check',
        title: 'Check',
        headline: 'Quick check before moving on',
        body: 'A car moving at 30 m/s takes 0.2 s to react before touching the brake. How far does it roll blind?',
      },
    ],
    guessOptions: [
      {
        id: 'a',
        label: '2× longer braking distance',
        correct: false,
        feedback: 'Close! Only the reaction blink doubles — actual tyre braking grows much faster.',
      },
      {
        id: 'b',
        label: '4× longer braking distance',
        correct: true,
        feedback: 'Nailed it! Moving energy grows with speed squared (2² = 4), so braking distance quadruples.',
      },
      {
        id: 'c',
        label: 'Almost the same length',
        correct: false,
        feedback: 'High speed carries far more energy, so the tyres need dramatically more road to shed it.',
      },
    ],
    tryControls: [
      { id: 'speedKmh', label: 'Cruise Speed', min: 30, max: 130, step: 5, unit: 'km/h', accent: '#0c6b45' },
      { id: 'gapM', label: 'Gap to Stalled Truck', min: 15, max: 90, step: 5, unit: 'm', accent: '#d98a4a' },
      { id: 'latencyMs', label: 'System Latency', min: 0, max: 300, step: 25, unit: 'ms', accent: '#38bdf8' },
    ],
    getLiveReadout: (p) => {
      const vMs = (p.speedKmh ?? 80) / 3.6;
      const latS = (p.latencyMs ?? 125) / 1000;
      const gapM = p.gapM ?? 35;
      const sd = computeStoppingDistance(vMs, 0.85, latS);
      const ttc = computeTtc(gapM, vMs);
      return {
        label: 'Stop / TTC',
        value: `${sd.total.toFixed(1)} m · ${Number.isFinite(ttc) ? ttc.toFixed(2) : '∞'} s`,
        tone: sd.total > gapM || ttc < 1.0 ? 'bad' : ttc < 2.4 ? 'warn' : 'good',
      };
    },
    getSeeWhyCards: (p) => {
      const vMs = (p.speedKmh ?? 80) / 3.6;
      const latS = (p.latencyMs ?? 125) / 1000;
      const gapM = p.gapM ?? 35;
      const sd = computeStoppingDistance(vMs, 0.85, latS);
      const margin = gapM - sd.total;
      return [
        {
          title: 'Reaction + braking',
          detail: `${sd.reaction.toFixed(1)} m think + ${sd.braking.toFixed(1)} m skid = ${sd.total.toFixed(1)} m`,
          tone: margin < 0 ? 'bad' : 'good',
        },
        {
          title: 'Gap vs. stop carpet',
          detail: margin < 0 ? `Short by ${Math.abs(margin).toFixed(1)} m — crash zone!` : `${margin.toFixed(1)} m spare room`,
          tone: margin < 0 ? 'bad' : 'good',
        },
      ];
    },
    nameIt: {
      terms: [
        { name: 'Stopping Distance', meaning: 'Reaction travel while thinking plus quadratic braking skid.' },
        { name: 'Time-to-Collision (TTC)', meaning: 'Seconds left before contact if current speed holds.' },
      ],
      formulaLatex: 'd_{\\text{stop}} = v\\cdot t_{\\text{lat}} + \\frac{v^2}{2\\mu g}',
      formulaCaption: 'The v² term punishes high speed brutally; lower grip μ stretches stopping even more.',
      goDeeperLabel: 'Go Deeper: 50 vs. 100 km/h math',
    },
    quizOptions: [
      {
        id: 'a',
        label: '0.6 m before braking',
        correct: false,
        feedback: 'Watch the decimal place: 30 × 0.2 equals 6.0, not 0.6 metres.',
      },
      {
        id: 'b',
        label: '6.0 m before braking',
        correct: true,
        feedback: 'Exact! Over a full car length rolled blind during just a tiny 200 ms delay.',
      },
      {
        id: 'c',
        label: '15.0 m before braking',
        correct: false,
        feedback: '15 m would take a full half-second (0.5 s) delay at 30 m/s.',
      },
    ],
    nextUnitId: '1.4',
    nextButtonLabel: 'Next: Unit 1.4 →',
  },

  '1.4': {
    unitId: '1.4',
    city: 'Indore Roundabout',
    steps: [
      {
        id: 'situation',
        title: 'Situation',
        headline: 'Why can’t a long bus copy an auto’s tight turn?',
        body: 'At a tight Indore roundabout, an auto-rickshaw zips neatly around the curve with room to spare. When Unit 404 stretches into a long city bus, its rear wheels clip the inner kerb.',
      },
      {
        id: 'guess',
        title: 'Guess',
        headline: 'If you double wheelbase length at the same steering angle…',
        body: 'Predict what happens to the turning circle before stretching the chassis.',
      },
      {
        id: 'try',
        title: 'Try',
        headline: 'Stretch from compact car to city bus',
        body: 'Drag Wheelbase L past 5.8 m to watch the circle widen, then crank Steering Angle δ to pull the turning arc tighter.',
      },
      {
        id: 'see-why',
        title: 'See why',
        headline: 'Fixed rear tyres force a bigger arc',
        body: 'Both axle lines meet at one turning center (ICR). Longer wheelbase pushes that center twice as far away, sweeping the rear wheel closer inside.',
      },
      {
        id: 'name-it',
        title: 'Name it',
        headline: 'Bicycle Model & ICR',
        body: 'Engineers simplify left/right tyres into a bicycle model pivoting around an Instantaneous Centre of Rotation (ICR).',
      },
      {
        id: 'check',
        title: 'Check',
        headline: 'Quick check before moving on',
        body: 'A planner tries to turn a 6 m city bus cleanly inside a tiny 2 m square corner. Why does physics reject it?',
      },
    ],
    guessOptions: [
      {
        id: 'a',
        label: 'Turning circle stays the same',
        correct: false,
        feedback: 'Length matters! Front and rear axles sit farther apart, so the arc must widen.',
      },
      {
        id: 'b',
        label: 'Turning circle doubles in radius',
        correct: true,
        feedback: 'Spot on! Twice the wheelbase needs twice the turning radius at the same wheel angle.',
      },
      {
        id: 'c',
        label: 'Turning circle shrinks in half',
        correct: false,
        feedback: 'Longer vehicles swing wider, never tighter — think of a bus vs. an auto-rickshaw.',
      },
    ],
    tryControls: [
      { id: 'wheelbase', label: 'Wheelbase L', min: 2.0, max: 6.2, step: 0.2, unit: 'm', accent: '#0c6b45' },
      { id: 'steerDeg', label: 'Steering Angle δ', min: -28, max: 28, step: 2, unit: '°', accent: '#d98a4a' },
    ],
    getLiveReadout: (p) => {
      const L = p.wheelbase ?? 2.7;
      const deg = p.steerDeg ?? 6;
      const R = turningRadius(L, (deg * Math.PI) / 180);
      return {
        label: 'Turn Radius R',
        value: Number.isFinite(R) ? `${Math.abs(R).toFixed(1)} m` : 'Straight (∞)',
        tone: Math.abs(R) < 15 ? 'good' : Math.abs(R) > 30 ? 'warn' : 'good',
      };
    },
    getSeeWhyCards: (p) => {
      const L = p.wheelbase ?? 2.7;
      const deg = p.steerDeg ?? 6;
      const R = turningRadius(L, (deg * Math.PI) / 180);
      const busR = turningRadius(5.8, (Math.max(6, Math.abs(deg)) * Math.PI) / 180);
      return [
        {
          title: 'Your chassis right now',
          detail: Number.isFinite(R) ? `L = ${L.toFixed(1)} m → R = ${Math.abs(R).toFixed(1)} m` : `L = ${L.toFixed(1)} m → straight line`,
          tone: 'neutral',
        },
        {
          title: 'City bus (5.8 m) compare',
          detail: `Needs ${Math.abs(busR).toFixed(1)} m radius at ${Math.max(6, Math.abs(deg))}° steer`,
          tone: Math.abs(busR) > 25 ? 'warn' : 'good',
        },
      ];
    },
    nameIt: {
      terms: [
        { name: 'Wheelbase (L)', meaning: 'Distance between rear and front axles.' },
        { name: 'ICR (Turning Center)', meaning: 'The road point where both axle lines cross during a turn.' },
      ],
      formulaLatex: 'R = \\frac{L}{\\tan\\delta}',
      formulaCaption: 'Longer wheelbase L widens R; larger steering angle δ pulls R tighter.',
      goDeeperLabel: 'Go Deeper: Hatchback vs. bus math',
    },
    quizOptions: [
      {
        id: 'a',
        label: 'Fixed rear tyres cannot slide sideways inside 2 m',
        correct: true,
        feedback: 'Exact! Wheelbase and max steering angle forbid tank-like spinning on the spot.',
      },
      {
        id: 'b',
        label: 'Buses have softer brakes on left turns',
        correct: false,
        feedback: 'Braking is separate — the turning geometry itself blocks a 2 m corner.',
      },
      {
        id: 'c',
        label: 'The steering angle only works in reverse',
        correct: false,
        feedback: 'Turning radius geometry applies moving forward and backward alike.',
      },
    ],
    nextUnitId: '1.5',
    nextButtonLabel: 'Next: Unit 1.5 →',
  },

  '1.5': {
    unitId: '1.5',
    city: 'Mumbai Sea Link',
    steps: [
      {
        id: 'situation',
        title: 'Situation',
        headline: 'Why did braking mid-turn push the car straight?',
        body: 'In July monsoon rain on the Mumbai Sea Link, Unit 404 enters a bend and slams the brakes mid-turn. Instead of steering smoothly inside the lane, the nose glides wide toward the barrier.',
      },
      {
        id: 'guess',
        title: 'Guess',
        headline: 'When wet tarmac shrinks tyre grip, what happens if you brake hard mid-turn?',
        body: 'Pick your guess before lowering road grip.',
      },
      {
        id: 'try',
        title: 'Try',
        headline: 'Spend grip coins until the dot pops outside',
        body: 'Drop Road Friction μ to 0.40 and raise Mid-Corner Brake to see the red dot escape the grip ring.',
      },
      {
        id: 'see-why',
        title: 'See why',
        headline: 'Turning and braking share one grip wallet',
        body: 'Cornering force and braking force combine at right angles inside a single μg limit. Rain shrinks that circle drastically — ease off before the curve.',
      },
      {
        id: 'name-it',
        title: 'Name it',
        headline: 'Friction Circle (μg limit)',
        body: 'Every tyre holds one combined traction budget. Asking for more than μg breaks grip and triggers an understeer skid.',
      },
      {
        id: 'check',
        title: 'Check',
        headline: 'Quick check before moving on',
        body: 'A wet bend holds 5.0 m/s² total grip. Steering needs 3.5 m/s² sideways and you add 4.5 m/s² braking. What happens?',
      },
    ],
    guessOptions: [
      {
        id: 'a',
        label: 'The car turns even tighter inside',
        correct: false,
        feedback: 'Braking eats away grip coins needed for steering, so turning bite drops instead of rising.',
      },
      {
        id: 'b',
        label: 'Turning + braking exceed grip, causing a wide slide',
        correct: true,
        feedback: 'Spot on! Both share one traction budget — spend past μg and the tyres let go.',
      },
      {
        id: 'c',
        label: 'Nothing changes at highway speeds',
        correct: false,
        feedback: 'Sideways demand grows with speed squared, so wet curves run out of grip very fast.',
      },
    ],
    tryControls: [
      { id: 'mu', label: 'Road Friction μ (rain = lower)', min: 0.38, max: 0.95, step: 0.05, unit: 'μ', accent: '#0c6b45' },
      { id: 'brakePct', label: 'Mid-Corner Brake', min: 0, max: 100, step: 5, unit: '%', accent: '#d98a4a' },
      { id: 'entrySpeed', label: 'Corner Entry Speed', min: 30, max: 110, step: 5, unit: 'km/h', accent: '#38bdf8' },
    ],
    getLiveReadout: (p) => {
      const vMs = (p.entrySpeed ?? 55) / 3.6;
      const mu = p.mu ?? 0.55;
      const aLat = (vMs * vMs) / 68;
      const aLong = ((p.brakePct ?? 15) / 100) * 7.8;
      const usedPct = (Math.hypot(aLat, aLong) / (mu * 9.81)) * 100;
      const skid = usedPct > 100;
      return {
        label: 'Grip Used',
        value: `${usedPct.toFixed(0)}% · ${skid ? 'SKIDDING' : 'GRIPPED'}`,
        tone: skid ? 'bad' : usedPct > 85 ? 'warn' : 'good',
      };
    },
    getSeeWhyCards: (p) => {
      const vMs = (p.entrySpeed ?? 55) / 3.6;
      const mu = p.mu ?? 0.55;
      const aLat = (vMs * vMs) / 68;
      const aLong = ((p.brakePct ?? 15) / 100) * 7.8;
      const total = Math.hypot(aLat, aLong);
      const cap = mu * 9.81;
      return [
        {
          title: 'Combined pull',
          detail: `${aLat.toFixed(1)} turn + ${aLong.toFixed(1)} brake → ${total.toFixed(1)} m/s²`,
          tone: total > cap ? 'bad' : 'good',
        },
        {
          title: 'Wet tarmac limit',
          detail: `μ = ${mu.toFixed(2)} holds at most ${cap.toFixed(1)} m/s²`,
          tone: total > cap ? 'bad' : 'neutral',
        },
      ];
    },
    nameIt: {
      terms: [
        { name: 'Friction Coefficient (μ)', meaning: 'How strongly rubber bites dry tarmac (~0.9) vs. rain (~0.4).' },
        { name: 'Friction Circle', meaning: 'Shared limit holding combined turning and braking inside μg.' },
      ],
      formulaLatex: '\\sqrt{a_{\\text{lat}}^2 + a_{\\text{long}}^2} \\le \\mu g',
      formulaCaption: 'Slow down straight before a wet bend so the full circle stays open for steering.',
      goDeeperLabel: 'Go Deeper: Dry vs. monsoon budget',
    },
    quizOptions: [
      {
        id: 'a',
        label: 'Combined force is 5.7 m/s² — past 5.0, so tyres slide wide',
        correct: true,
        feedback: 'Exact! Pythagoras stacks 3.5 and 4.5 to 5.7 m/s², breaking wet tarmac grip.',
      },
      {
        id: 'b',
        label: 'Forces stay separate, so both remain completely safe',
        correct: false,
        feedback: 'Tyres only have one contact patch — turning and braking spend from the exact same grip limit.',
      },
      {
        id: 'c',
        label: 'The wheels lock and instantly pull the car inward',
        correct: false,
        feedback: 'Losing grip reduces turning force, letting forward momentum push the nose straight.',
      },
    ],
    nextUnitId: '1.6',
    nextButtonLabel: 'Next: Unit 1.6 →',
  },

  '1.6': {
    unitId: '1.6',
    city: 'Bengaluru Flyover',
    steps: [
      {
        id: 'situation',
        title: 'Situation',
        headline: 'How do you hold 70 km/h without wobbling?',
        body: 'Climbing a Bengaluru flyover on steady gas, Unit 404 slows to 54 km/h uphill, then shoots past 88 km/h going down. Turning the throttle up too hard only makes it wobble left and right of the target.',
      },
      {
        id: 'guess',
        title: 'Guess',
        headline: 'Which coach stops the car from overshooting and bouncing?',
        body: 'Pick your guess before tuning the gains.',
      },
      {
        id: 'try',
        title: 'Try',
        headline: 'Cause a wobble, then calm it down',
        body: 'Push Kp above 3.2 with Kd at 0 to make waves, then raise Kd ≥ 0.45 and Ki ≥ 0.25 to lock smoothly onto 70 km/h.',
      },
      {
        id: 'see-why',
        title: 'See why',
        headline: 'Three pedal coaches balance speed and calm',
        body: 'P reacts to today’s gap. I remembers stubborn hills so speed never sags. D acts like a shock absorber easing off before overshoot.',
      },
      {
        id: 'name-it',
        title: 'Name it',
        headline: 'PID Feedback Control',
        body: 'Proportional, Integral, and Derivative terms add together to nudge throttle smoothly against hills and wind.',
      },
      {
        id: 'check',
        title: 'Check',
        headline: 'Quick check before moving on',
        body: 'With P control only (Ki = 0) climbing a steady uphill flyover, where does Unit 404 settle?',
      },
    ],
    guessOptions: [
      {
        id: 'a',
        label: 'Cranking P even higher',
        correct: false,
        feedback: 'Big P reacts faster but actually makes the bouncing swings even taller!',
      },
      {
        id: 'b',
        label: 'Adding Derivative damping (D)',
        correct: true,
        feedback: 'Yes! D senses how fast error is closing and eases off right before you overshoot.',
      },
      {
        id: 'c',
        label: 'Locking the gas pedal completely fixed',
        correct: false,
        feedback: 'Fixed throttle ignores hills completely, so speed sags uphill and races downhill.',
      },
    ],
    tryControls: [
      { id: 'kp', label: 'Proportional Kp (present push)', min: 0.2, max: 4.5, step: 0.1, unit: '', accent: '#0c6b45' },
      { id: 'kd', label: 'Derivative Kd (calm damper)', min: 0, max: 1.5, step: 0.05, unit: '', accent: '#38bdf8' },
      { id: 'ki', label: 'Integral Ki (hill memory)', min: 0, max: 1.2, step: 0.05, unit: '', accent: '#d98a4a' },
    ],
    getLiveReadout: (p) => {
      const kp = p.kp ?? 1.6;
      const kd = p.kd ?? 0.35;
      const ki = p.ki ?? 0.2;
      const bouncy = kp >= 3.2 && kd <= 0.15;
      const calm = kd >= 0.45 && ki >= 0.25;
      return {
        label: 'Tuning Feel',
        value: bouncy ? 'Wobbly / Oscillating' : calm ? 'Calm & Locked' : 'Balanced',
        tone: bouncy ? 'bad' : calm ? 'good' : 'warn',
      };
    },
    getSeeWhyCards: (p) => {
      const kp = p.kp ?? 1.6;
      const kd = p.kd ?? 0.35;
      const ki = p.ki ?? 0.2;
      const bouncy = kp >= 3.2 && kd <= 0.15;
      return [
        {
          title: 'Present & damper',
          detail: `Kp = ${kp.toFixed(1)}, Kd = ${kd.toFixed(2)} (${bouncy ? 'too bouncy!' : 'damped'})`,
          tone: bouncy ? 'bad' : 'good',
        },
        {
          title: 'Hill memory (I)',
          detail: ki < 0.08 ? 'Ki near 0 → uphill speed sag lingers' : `Ki = ${ki.toFixed(2)} → erases steady hill sag`,
          tone: ki < 0.08 ? 'warn' : 'good',
        },
      ];
    },
    nameIt: {
      terms: [
        { name: 'Proportional & Integral', meaning: 'P reacts to the current gap; I removes stubborn hill sag.' },
        { name: 'Derivative (D)', meaning: 'Shock absorber that calms fast approaches before overshoot.' },
      ],
      formulaLatex: 'u(t) = K_p e(t) + K_i \\int e(\\tau)\\,d\\tau + K_d \\frac{de}{dt}',
      formulaCaption: 'Balance P for speed, I for zero droop, and D for calm settling.',
      goDeeperLabel: 'Go Deeper: Uphill droop & damping math',
    },
    quizOptions: [
      {
        id: 'a',
        label: 'Slightly below target — it needs some gap to keep pushing',
        correct: true,
        feedback: 'Spot on! If error reached zero, Kp × 0 would vanish and gravity would slow it right back down.',
      },
      {
        id: 'b',
        label: 'Exactly on 70 km/h with zero effort',
        correct: false,
        feedback: 'Without I (or hill feedforward), P alone always leaves a small uphill droop.',
      },
      {
        id: 'c',
        label: 'Rolling backwards down the flyover',
        correct: false,
        feedback: 'P still pushes forward whenever speed drops — it just stops slightly short of target.',
      },
    ],
    nextUnitId: '1.7',
    nextButtonLabel: 'Next: Unit 1.7 →',
  },

  '1.7': {
    unitId: '1.7',
    city: 'Hyderabad S-Curve',
    steps: [
      {
        id: 'situation',
        title: 'Situation',
        headline: 'Stare at the bumper — or look down the bend?',
        body: 'On a sweeping Bengaluru ring-road bend, staring right in front of the bumper makes Unit 404 snake across the lane. Aiming way down the road feels calmer — until it starts cutting across the inside corner.',
      },
      {
        id: 'guess',
        title: 'Guess',
        headline: 'What happens if the car chases a point set far too far ahead?',
        body: 'Pick your guess before moving the lookahead dot.',
      },
      {
        id: 'try',
        title: 'Try',
        headline: 'Compare short lookahead, long lookahead, and Stanley',
        body: 'Slide Lookahead Ld down to 6 m for twitchy steering, up to 24 m for lazy corner-cutting, then flip to Stanley mode.',
      },
      {
        id: 'see-why',
        title: 'See why',
        headline: 'Distance sets turn smoothness; speed scales Stanley',
        body: 'Longer lookahead shrinks steering corrections, calming straights yet slicing bends. Stanley puts speed underneath so highway corrections soften automatically.',
      },
      {
        id: 'name-it',
        title: 'Name it',
        headline: 'Pure Pursuit & Stanley Steering',
        body: 'Pure Pursuit chases a carrot dot ahead on the lane. Stanley combines heading angle with speed-scaled cross-track error.',
      },
      {
        id: 'check',
        title: 'Check',
        headline: 'Final Chapter 1 check',
        body: 'Why does Stanley steering feel calmer than fixed gain when Unit 404 speeds up on a highway?',
      },
    ],
    guessOptions: [
      {
        id: 'a',
        label: 'Violent snake-like wobbles',
        correct: false,
        feedback: 'That happens when lookahead is way too SHORT — chasing right at the bumper is twitchy.',
      },
      {
        id: 'b',
        label: 'Smooth, lazy turns that cut the inside corner',
        correct: true,
        feedback: 'Spot on! Aiming too far ahead shortcuts straight across the bend apex.',
      },
      {
        id: 'c',
        label: 'The wheels lock straight forever',
        correct: false,
        feedback: 'The car still turns — just far too lazily to hug a tight curve.',
      },
    ],
    tryControls: [
      {
        id: 'mode',
        label: 'Steering Mode',
        min: 0,
        max: 1,
        step: 1,
        unit: '',
        kind: 'toggle',
        toggleLabels: ['Pure Pursuit', 'Stanley'],
      },
      { id: 'lookahead', label: 'Lookahead Distance Ld', min: 5, max: 28, step: 1, unit: 'm', accent: '#0c6b45' },
      { id: 'stanleyK', label: 'Stanley Gain k', min: 0.4, max: 3.0, step: 0.1, unit: '', accent: '#38bdf8' },
    ],
    getLiveReadout: (p) => {
      const isStanley = (p.mode ?? 0) >= 0.5;
      const ld = p.lookahead ?? 13;
      const sk = p.stanleyK ?? 1.4;
      if (isStanley) {
        return {
          label: 'Active Law',
          value: `Stanley (k = ${sk.toFixed(1)})`,
          tone: 'good',
        };
      }
      return {
        label: 'Pure Pursuit',
        value: ld <= 7 ? `Ld ${ld} m · Twitchy` : ld >= 22 ? `Ld ${ld} m · Cuts apex` : `Ld ${ld} m · Sweet spot`,
        tone: ld <= 7 || ld >= 22 ? 'warn' : 'good',
      };
    },
    getSeeWhyCards: (p) => {
      const isStanley = (p.mode ?? 0) >= 0.5;
      const ld = p.lookahead ?? 13;
      const sk = p.stanleyK ?? 1.4;
      return [
        {
          title: 'Active steering law',
          detail: isStanley ? `Stanley pulls gently (k = ${sk.toFixed(1)})` : `Pure Pursuit chases ${ld} m ahead`,
          tone: isStanley ? 'good' : ld <= 7 || ld >= 22 ? 'warn' : 'good',
        },
        {
          title: 'Trade-off',
          detail: ld <= 7 ? 'Short Ld → twitchy corrections' : ld >= 22 ? 'Long Ld → cuts inside corner' : 'Balanced lane tracking',
          tone: ld <= 7 || ld >= 22 ? 'warn' : 'neutral',
        },
      ];
    },
    nameIt: {
      terms: [
        { name: 'Lookahead Distance (Ld)', meaning: 'How far ahead Pure Pursuit aims along the lane centerline.' },
        { name: 'Stanley Controller', meaning: 'Softens steering fixes automatically as forward speed climbs.' },
      ],
      formulaLatex: '\\delta_{\\text{PP}} = \\arctan\\!\\left(\\frac{2L\\sin\\alpha}{L_d}\\right)',
      formulaCaption: 'Bigger Ld shrinks steering turns; Stanley divides cross-track error by speed for highway calm.',
      goDeeperLabel: 'Go Deeper: Pure Pursuit & Stanley math',
    },
    quizOptions: [
      {
        id: 'a',
        label: 'It divides lane error by speed, softening fast turns',
        correct: true,
        feedback: 'Exact! High speed sits on the bottom of the fraction, making tiny calm corrections automatically.',
      },
      {
        id: 'b',
        label: 'It ignores lane lines above 60 km/h',
        correct: false,
        feedback: 'Stanley keeps tracking the lane centerline closely — it just scales gain by speed.',
      },
      {
        id: 'c',
        label: 'It multiplies wheel twists by 10 at highway pace',
        correct: false,
        feedback: 'Stronger wheel twists at high speed would trigger violent snake wobbles!',
      },
    ],
    nextUnitId: null,
    nextButtonLabel: 'Start Chapter 2 →',
  },
};

export function getChapter1Flow(unitId: string): UnitGuidedFlow | null {
  if (unitId in CHAPTER1_FLOWS) {
    return CHAPTER1_FLOWS[unitId as Chapter1UnitId];
  }
  return null;
}

export const LESSON_1_1_FLOW = CHAPTER1_FLOWS['1.1'];

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}
