import type { DeepLessonContent } from './types.ts';

export const DEEP_LESSON_1_1: DeepLessonContent = {
  whyItMatters:
    'A car driving 90 km/h on a highway is NOT automatically in danger. What actually causes crashes is how quickly the gap between two vehicles is shrinking—and whether the other vehicle is coming straight toward you or cruising beside you.',
  fidelity: 'real-physics',
  fidelityNote: 'Exact 2D frame rotation and relative velocity vectors computed live from your sliders.',
  startFromWhatYouKnow: [
    'Imagine sitting inside a moving train. A cup on your tray table looks completely still to you—even though someone outside sees it flying past at 100 km/h.',
    'That is the whole idea behind a "frame of reference": speed depends on where you stand when you measure it.',
    'On a highway, Unit 404 cares most about its own bumper view (Ego Frame), not the city map speed.',
    'When another car moves in the same direction, you subtract speeds to find how fast you close the gap. When a scooter comes the wrong way, the speeds add together.',
  ],
  animatedDiagramId: 'relative-frames',
  stepByStepTerms: [
    {
      simpleIdea: 'Speed shown on a drone map looking down at the whole road.',
      whyNeeded: 'Useful for city speed limits and route maps.',
      everydayExample: 'Google Maps telling you traffic is moving at 60 km/h.',
      formalName: 'World Frame Velocity',
    },
    {
      simpleIdea: 'Speed seen from inside Unit 404’s windshield, treating Unit 404 as standing still.',
      whyNeeded: 'Decides whether to relax, slow down, or brake hard right now.',
      everydayExample: 'A car pacing you in the next lane feels almost parked beside your window.',
      formalName: 'Ego Frame Velocity',
    },
    {
      simpleIdea: 'A speed paired with a direction arrow (forward, backward, or angled across lanes).',
      whyNeeded: 'Two scooters at 40 km/h are completely different if one goes with you and one comes head-on.',
      everydayExample: 'Wind pushing you sideways versus straight into your face.',
      formalName: 'Velocity Vector',
    },
  ],
  workedExamples: [
    {
      title: 'Example 1 · Same-Lane Highway Pass',
      scenario: 'On Hyderabad ORR, Unit 404 cruises at 90 km/h behind a sedan moving at 70 km/h in the same lane.',
      given: ['Unit 404 speed = 90 km/h', 'Sedan speed = +70 km/h (same direction)', 'Merge angle = 0° (straight ahead)'],
      find: 'How fast is the gap shrinking (closing speed)?',
      steps: [
        {
          stepTitle: 'Check direction first',
          explanation: 'Both vehicles head in the exact same direction, so the sedan keeps moving away from Unit 404 while Unit 404 catches up.',
        },
        {
          stepTitle: 'Subtract the target speed',
          explanation: 'Because the angle is 0°, the full 70 km/h counts along the lane.',
          mathLatex: 'v_{\\text{rel}} = 90 - 70 = 20\\text{ km/h}',
        },
        {
          stepTitle: 'Convert to metres per second if helpful',
          explanation: 'Dividing km/h by 3.6 tells you how many metres of gap disappear every second.',
          mathLatex: '20 \\div 3.6 \\approx 5.6\\text{ m/s}',
        },
      ],
      result: 'Closing speed is just 20 km/h (5.6 m/s)—gentle and very manageable.',
      sanityCheck: 'Think of jogging behind a friend who walks fast: you only slowly close the distance between you.',
    },
    {
      title: 'Example 2 · Wrong-Way Scooter Surprise',
      scenario: 'Unit 404 cruises at 60 km/h and spots a wrong-way scooter riding toward it at 30 km/h.',
      given: ['Unit 404 speed = 60 km/h', 'Scooter speed = −30 km/h (negative means opposite direction)', 'Merge angle = 0°'],
      find: 'How fast are the two vehicles rushing toward each other?',
      steps: [
        {
          stepTitle: 'Use a minus sign for opposite direction',
          explanation: 'Opposite direction flips the sign of the scooter speed to −30 km/h.',
        },
        {
          stepTitle: 'Subtract the negative number',
          explanation: 'Subtracting a negative adds the two speeds together.',
          mathLatex: 'v_{\\text{rel}} = 60 - (-30) = 60 + 30 = 90\\text{ km/h}',
        },
        {
          stepTitle: 'Check metres lost every second',
          explanation: 'Almost 25 metres disappear in a single second!',
          mathLatex: '90 \\div 3.6 = 25\\text{ m/s}',
        },
      ],
      result: 'Closing speed jumps to 90 km/h (25 m/s)—even though both vehicles looked "slow" on a map.',
      sanityCheck: 'Two cars approaching each other cover the gap together, so their meeting speed is the sum of both.',
    },
  ],
  formula: {
    problemSolved: 'Turns two map speeds and an approach angle into one honest closing speed.',
    latex: 'v_{\\text{rel}} = v_{\\text{ego}} - v_{\\text{target}}\\cos(\\theta)',
    plainReading:
      'Closing speed equals Unit 404’s speed minus the portion of the other vehicle’s speed pointing along our lane.',
    symbols: [
      {
        symbolLatex: 'v_{\\text{rel}}',
        name: 'Relative closing speed',
        meaning: 'How fast the gap shrinks (positive) or widens (negative).',
        unit: 'km/h or m/s',
        color: '#f59e0b',
      },
      {
        symbolLatex: 'v_{\\text{ego}}',
        name: 'Unit 404 speed',
        meaning: 'How fast our self-driving car moves forward over the road.',
        unit: 'km/h or m/s',
        color: '#38bdf8',
      },
      {
        symbolLatex: 'v_{\\text{target}}',
        name: 'Other vehicle speed',
        meaning: 'Positive if moving the same way; negative if coming wrong-way.',
        unit: 'km/h or m/s',
        color: '#d98a4a',
      },
      {
        symbolLatex: '\\theta',
        name: 'Merge angle',
        meaning: '0° means straight ahead in our lane; larger angles mean cutting in sideways.',
        unit: 'degrees',
        color: '#a78bfa',
      },
    ],
    assumptions: 'Measures instantaneous straight-line closing along Unit 404’s forward bumper axis right now.',
    liveLinkNote: 'Watch the live substituted values below update the instant you drag any slider on the bench.',
  },
  experimentGuide: {
    whatControlsDo: [
      { controlId: 'egoSpeed', effect: 'Changes how fast Unit 404 drives over the asphalt.' },
      { controlId: 'targetSpeed', effect: 'Positive moves with you; drag left of 0 for a wrong-way scooter.' },
      { controlId: 'headingDeg', effect: 'Tilts the other vehicle to mimic a diagonal lane merge.' },
    ],
    whatToWatch: 'Keep your eye on the relative arrow length in the right-hand windshield panel and check when it flips from green to red.',
    takeaway: 'Never judge danger from map speed alone—judge it by the relative vector pointing straight at your bumper.',
  },
  commonMistakes: [
    {
      myth: '“Speed and velocity mean the exact same thing.”',
      reality: 'Speed is just a number (like 60 km/h). Velocity adds direction (+60 forward vs −60 wrong-way), which completely changes crash risk.',
    },
    {
      myth: '“For a wrong-way scooter, the car should subtract the two speeds.”',
      reality: 'No! Subtracting a negative speed adds them together—two 40 km/h vehicles close at 80 km/h.',
    },
  ],
  checks: [
    {
      type: 'mcq',
      prompt: 'Unit 404 cruises at 90 km/h behind a car also moving at 90 km/h in the same lane. What is the closing speed?',
      options: [
        { label: '180 km/h', isCorrect: false, feedback: 'You added the speeds—that only happens if the car drives straight toward you head-on.' },
        { label: '90 km/h', isCorrect: false, feedback: '90 km/h is the map speed on a drone camera, not how fast the gap shrinks.' },
        { label: '0 km/h (gap stays constant)', isCorrect: true, feedback: 'Spot on! Both cars cover the same metres every second, so their gap stays steady.' },
        { label: '−45 km/h', isCorrect: false, feedback: 'A negative closing speed would mean the car ahead is pulling away faster than Unit 404.' },
      ],
      hint: 'Ask yourself: if both runners keep the exact same pace, does the distance between them change?',
    },
    {
      type: 'spot-mistake',
      prompt: 'A student writes: “My car is at 50 km/h and a wrong-way auto comes at 30 km/h, so closing speed is 50 − 30 = 20 km/h.” What went wrong?',
      options: [
        { label: 'They forgot to give the wrong-way auto a minus sign (−30), so it should be 50 − (−30) = 80 km/h.', isCorrect: true, feedback: 'Exactly right! Opposite directions reinforce each other and cut reaction time sharply.' },
        { label: 'They should have multiplied 50 × 30 instead.', isCorrect: false, feedback: 'Multiplying speeds mixes up the units—relative motion only adds or subtracts velocity components.' },
        { label: 'Nothing is wrong; the answer is 20 km/h.', isCorrect: false, feedback: 'Test dragging target speed to −30 on the bench—you will see the gap shrink much faster than 20 km/h!' },
      ],
      hint: 'Both vehicles are actively eating away the empty road between them at the same time.',
    },
  ],
  nextLessonBridge: 'Now that you can judge how fast a gap shrinks, Lesson 1.2 asks a human question: how smoothly can Unit 404 slow down without spilling your morning chai?',
};

export const DEEP_LESSON_1_2: DeepLessonContent = {
  whyItMatters:
    'A self-driving car that stops safely but throws passengers forward at every red light feels terrifying. Real comfort—and keeping tyres glued to wet roads—comes from controlling how smoothly acceleration changes.',
  fidelity: 'teaching-model',
  fidelityNote: 'Simplified 1D longitudinal braking ramp with a live chai-cup slosh indicator at your chosen physics rate.',
  startFromWhatYouKnow: [
    'On a highway cruising steadily at 100 km/h, you can calmly sip hot tea without spilling a single drop.',
    'What actually sloshes your tea is not fast speed—it is a sudden push forward or backward.',
    'Even steady braking leans the tea cleanly to the front rim and holds it there. What makes it splash out is stomping or releasing the pedal in an instant.',
    'Engineers have a wonderfully honest name for that sudden snap: Jerk.',
  ],
  animatedDiagramId: 'chai-calculus',
  stepByStepTerms: [
    {
      simpleIdea: 'How fast your position moves along the road.',
      whyNeeded: 'Tells you how soon you will arrive or reach an obstacle.',
      everydayExample: 'The speedometer needle reading 60 km/h.',
      formalName: 'Velocity (First Derivative)',
    },
    {
      simpleIdea: 'How quickly your speed changes—pushing you into or out of your seat.',
      whyNeeded: 'Measures how strongly the engine or brakes are working.',
      everydayExample: 'Gentle slowdown at a yellow light vs. hard braking.',
      formalName: 'Acceleration (Second Derivative)',
    },
    {
      simpleIdea: 'How suddenly the push itself snaps on or off.',
      whyNeeded: 'High jerk spills chai, scares passengers, and unsettles tyre grip.',
      everydayExample: 'That sharp head-nod right when a driver slams the brake at the last moment.',
      formalName: 'Jerk (Third Derivative)',
    },
  ],
  workedExamples: [
    {
      title: 'Example 1 · Panic Slam Stop (0.4 s)',
      scenario: 'A driver taps the brake lightly, then slams it from 0 to −8 m/s² in just 0.4 seconds.',
      given: ['Starting push = 0 m/s²', 'Peak brake push = −8 m/s²', 'Time taken to ramp = 0.4 s'],
      find: 'How sharp is the jerk spike?',
      steps: [
        {
          stepTitle: 'Measure the change in braking push',
          explanation: 'The acceleration jumped downward by 8 m/s².',
          mathLatex: '\\Delta a = -8 - 0 = -8\\text{ m/s}^2',
        },
        {
          stepTitle: 'Divide by how fast it happened',
          explanation: 'Squeezing that jump into 0.4 seconds magnifies it sharply.',
          mathLatex: 'j = \\frac{\\Delta a}{\\Delta t} = \\frac{-8}{0.4} = -20\\text{ m/s}^3',
        },
      ],
      result: 'Magnitude of jerk is 20 m/s³—massive! Your masala chai flies onto the dashboard.',
      sanityCheck: 'Most comfortable passenger cars aim to keep everyday jerk under 2–3 m/s³.',
    },
    {
      title: 'Example 2 · Calm Early Stop (4.0 s)',
      scenario: 'Unit 404 spots the red light early and smoothly ramps to the exact same −8 m/s² over 4.0 seconds.',
      given: ['Starting push = 0 m/s²', 'Same peak brake push = −8 m/s²', 'Time taken to ramp = 4.0 s'],
      find: 'How calm is the jerk now?',
      steps: [
        {
          stepTitle: 'Same change in push',
          explanation: 'We still reach the exact same strong braking power.',
          mathLatex: '\\Delta a = -8 - 0 = -8\\text{ m/s}^2',
        },
        {
          stepTitle: 'Spread it over 10× more time',
          explanation: 'Dividing by 4.0 s instead of 0.4 s slashes the spike tenfold.',
          mathLatex: 'j = \\frac{-8}{4.0} = -2.0\\text{ m/s}^3',
        },
      ],
      result: 'Magnitude of jerk drops to just 2.0 m/s³—silky smooth, zero spill!',
      sanityCheck: 'Good drivers feather the pedal in and out smoothly so you barely notice the car coming to rest.',
    },
  ],
  formula: {
    problemSolved: 'Measures how abruptly braking or throttle changes from one tiny moment to the next.',
    latex: 'j = \\frac{\\Delta a}{\\Delta t} = \\frac{a_t - a_{t-1}}{\\Delta t}',
    plainReading: 'Jerk equals the change in acceleration divided by the short time slice between moments.',
    symbols: [
      {
        symbolLatex: 'j',
        name: 'Jerk',
        meaning: 'How violently the seat-push snaps (the chai spiller).',
        unit: 'm/s³',
        color: '#f43f5e',
      },
      {
        symbolLatex: 'a_t',
        name: 'Current acceleration',
        meaning: 'How hard the car is pushing or braking right now.',
        unit: 'm/s²',
        color: '#d98a4a',
      },
      {
        symbolLatex: 'a_{t-1}',
        name: 'Previous acceleration',
        meaning: 'The acceleration one tick earlier.',
        unit: 'm/s²',
        color: '#38bdf8',
      },
      {
        symbolLatex: '\\Delta t',
        name: 'Time slice (step)',
        meaning: 'At 60 Hz physics, each slice is 1/60 ≈ 0.017 seconds.',
        unit: 's',
        color: '#34d399',
      },
    ],
    assumptions: 'Computes straight-line braking jerk along the lane using a fixed discrete step rate.',
    liveLinkNote: 'Slide "Brake Ramp Smoothness" from 1 to 10 on the bench and watch how fast Δt spreads out the same brake force.',
  },
  experimentGuide: {
    whatControlsDo: [
      { controlId: 'pedalRamp', effect: 'Controls how gently Unit 404 presses the brake (1 = instant stomp, 10 = feather-soft).' },
      { controlId: 'brakeForce', effect: 'Sets the maximum stopping push required at the red light.' },
      { controlId: 'stepHz', effect: 'Changes how many times per second Unit 404 updates its brake reading.' },
    ],
    whatToWatch: 'Watch both the Chai Cup tilt and the Peak Jerk readout as you keep brake force high but raise smoothness.',
    takeaway: 'You do not need weak brakes to stay comfortable—you need gradual pedal transitions.',
  },
  commonMistakes: [
    {
      myth: '“Fast steady highway speed spills your chai cup.”',
      reality: 'At steady speed, acceleration is zero and jerk is zero—your tea stays completely flat.',
    },
    {
      myth: '“Strong constant braking has high jerk the whole time.”',
      reality: 'Once braking holds steady, Δa is zero so jerk returns to zero. Jerk only spikes during the sudden start or release!',
    },
  ],
  checks: [
    {
      type: 'mcq',
      prompt: 'Which physical quantity is most directly responsible for sloshing and spilling the dashboard chai cup?',
      options: [
        { label: 'Steady cruising speed at 90 km/h', isCorrect: false, feedback: 'Cruising at steady speed exerts zero net forward/backward push on the cup.' },
        { label: 'Constant gentle braking held perfectly steady', isCorrect: false, feedback: 'Constant braking tilts the liquid slightly to one angle, where it settles calmly.' },
        { label: 'A sudden spike in Jerk (how fast acceleration snaps)', isCorrect: true, feedback: 'Correct! Sudden changes in acceleration whip the liquid surface back and forth.' },
        { label: 'Driving on a wider highway lane', isCorrect: false, feedback: 'Lane width changes steering margin, not sudden longitudinal forces.' },
      ],
      hint: 'Compare holding a tray steady on a train versus someone suddenly yanking the tray sideways.',
    },
    {
      type: 'predict',
      prompt: 'Suppose Unit 404 still needs a firm −8 m/s² stop, but starts braking earlier so it takes 4× longer to press the pedal down. What happens to peak jerk?',
      options: [
        { label: 'It stays the exact same because peak braking is still −8 m/s².', isCorrect: false, feedback: 'Peak braking is the numerator (Δa). Making the ramp time 4× larger changes the ratio!' },
        { label: 'It drops to about one quarter (4× gentler).', isCorrect: true, feedback: 'Yes! Stretching the same acceleration change over 4× more time cuts jerk by 4×.' },
        { label: 'It becomes 4× harsher.', isCorrect: false, feedback: 'More ramp time makes the pedal softer, never harsher.' },
      ],
      hint: 'Look at the denominator Δt in j = Δa / Δt.',
    },
  ],
  nextLessonBridge: 'Now that you understand closing speed and smooth braking, Lesson 1.3 reveals why doubling your highway speed makes stopping distance jump fourfold.',
};
