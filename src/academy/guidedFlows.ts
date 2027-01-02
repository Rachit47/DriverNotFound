import type { DeepLessonContent } from './types.ts';
import type { UnitSpec } from './module12.ts';
import {
  CHAPTER1_FLOWS,
  type Chapter1UnitId,
  type LessonFlowControlSpec,
  type LessonFlowOption,
  type UnitGuidedFlow,
  countWords,
} from './chapter1Flows.ts';

export interface GuidedUnitMeta {
  situationHeadline: string;
  situation: string;
  guessHeadline: string;
  guessOptions: [LessonFlowOption, LessonFlowOption, LessonFlowOption];
  tryControlId: string;
  tryPrompt: string;
}

export interface ModuleEndBridge {
  title: string;
  primaryLabel: string;
  primaryTo: string;
  secondaryLabel: string;
  secondaryTo: string;
}

export const MODULE_END_BRIDGES: Record<string, ModuleEndBridge> = {
  '1.7': {
    title: 'Chapter 1 Complete! Unit 404 can move & steer.',
    primaryLabel: 'Proving Ground →',
    primaryTo: '/play?preset=hyderabad-orr',
    secondaryLabel: 'Chapter 2: Sensors →',
    secondaryTo: '/academy/module-2?unit=2.1',
  },
  '2.7': {
    title: 'Chapter 2 Complete! Unit 404 can see & track.',
    primaryLabel: 'Chapter 3: Planning →',
    primaryTo: '/academy/module-3?unit=3.1',
    secondaryLabel: 'Test Fog in Proving Ground',
    secondaryTo: '/play?preset=bengaluru-orr',
  },
  '3.7': {
    title: 'Chapter 3 Complete! Classical planning stack ready.',
    primaryLabel: 'Chapter 4: AI Brains →',
    primaryTo: '/academy/module-4?unit=4.1',
    secondaryLabel: 'Try 4-Brain Arena',
    secondaryTo: '/play?preset=nh-909&mode=battle',
  },
  '4.7': {
    title: 'Chapter 4 Complete! All 4 driving paradigms explored.',
    primaryLabel: 'Chapter 5: Safety & Trust →',
    primaryTo: '/academy/module-5?unit=5.1',
    secondaryLabel: 'Open Clone Lab',
    secondaryTo: '/clone',
  },
  '5.7': {
    title: 'Chapter 5 Complete! Review your capstone safety case.',
    primaryLabel: 'Run 100-Road Exam →',
    primaryTo: '/exam',
    secondaryLabel: 'Back to Journey Home',
    secondaryTo: '/home',
  },
};

export const CHAPTER2_TO_5_GUIDED_META: Record<string, GuidedUnitMeta> = {
  // Module 2 — Perception & Fusion
  '2.1': {
    situationHeadline: 'Can sensors see behind a stopped bus?',
    situation: 'A tall BMTC bus stops on Bengaluru ORR. A scooter hides in the dark triangle behind it and steps out with only 6 metres left.',
    guessHeadline: 'Which sensor measures target speed directly even in heavy rain?',
    guessOptions: [
      { id: 'a', label: 'Visible-light Camera', correct: false, feedback: 'Cameras struggle in heavy rain glare and cannot measure Doppler speed directly.' },
      { id: 'b', label: 'Millimetre-wave Radar', correct: true, feedback: 'Spot on! Radar reads Doppler speed directly right through rain and mist.' },
      { id: 'c', label: 'Rear wheel encoder', correct: false, feedback: 'Wheel encoders only count your own wheel spins, not other scooters.' },
    ],
    tryControlId: 'sensorType',
    tryPrompt: 'Switch between LiDAR, Radar, and Camera, then slide Scooter Hide Offset into the dark shadow behind the bus.',
  },
  '2.2': {
    situationHeadline: 'Why do readings scatter in winter fog?',
    situation: 'Thick December fog blankets the Agra–Lucknow Expressway. Laser bounces jitter by two metres and one in five readings vanish completely.',
    guessHeadline: 'At 30 m/s (108 km/h), how far do you roll blind during a 200 ms sensor lag?',
    guessOptions: [
      { id: 'a', label: '0.6 metres', correct: false, feedback: 'Watch the decimal: 30 × 0.2 equals 6.0 m, ten times farther.' },
      { id: 'b', label: '6.0 metres', correct: true, feedback: 'Exact! Over a full car length rolled blind before braking even begins.' },
      { id: 'c', label: '18.0 metres', correct: false, feedback: '18 m would need a full 600 ms lag at 30 m/s.' },
    ],
    tryControlId: 'noiseStd',
    tryPrompt: 'Raise Fog Noise σ past 2.0 m to watch the bell curve flatten, then raise Pipeline Lag to inspect the ghost gap.',
  },
  '2.3': {
    situationHeadline: 'How do you map debris nobody labelled?',
    situation: 'A tipped barricade and brick pile block Indore Market Road. A car detector looking only for cars and bikes ignores the bricks completely.',
    guessHeadline: 'Why do occupancy grids store beliefs as log-odds instead of raw probabilities?',
    guessOptions: [
      { id: 'a', label: 'Multiplication becomes fast addition', correct: true, feedback: 'Yes! Each laser hit simply adds confidence instead of multiplying tiny decimals.' },
      { id: 'b', label: 'Only log-odds work in sunlight', correct: false, feedback: 'Log-odds help math speed in every lighting and weather condition.' },
      { id: 'c', label: 'It removes the need for sensors', correct: false, feedback: 'You still need live distance hits to update every cell.' },
    ],
    tryControlId: 'hitStrength',
    tryPrompt: 'Raise Hit Confidence Δl above 1.3 and tap cells on the grid to build a clear blocked-vs-free map.',
  },
  '2.4': {
    situationHeadline: 'How do you calm a jumpy rain-hit radar dot?',
    situation: 'Mumbai monsoon raindrops fool the radar into making nearby cars teleport sideways. Raw steering twitches wildly while the filtered track stays steady.',
    guessHeadline: 'When heavy rain makes sensor noise R huge, what happens to Kalman Gain K?',
    guessOptions: [
      { id: 'a', label: 'K jumps close to 1 (trust raw)', correct: false, feedback: 'When noise R explodes, trusting raw jumps would copy rain glitches into steering.' },
      { id: 'b', label: 'K drops toward 0 (trust prediction)', correct: true, feedback: 'Exact! Big R sits on the bottom of K = P/(P+R), so the filter trusts physics more.' },
      { id: 'c', label: 'K becomes negative', correct: false, feedback: 'Kalman gain always stays between 0 and 1.' },
    ],
    tryControlId: 'splitPct',
    tryPrompt: 'Drag Split Curtain across the road to compare shaky raw dots against the steady Kalman estimate.',
  },
  '2.5': {
    situationHeadline: 'Why trust two imperfect sensors over one?',
    situation: 'Evening glare half-blinds Unit 404’s camera on a sweeping Hyderabad curve, while radar still sees solid metal cleanly ahead.',
    guessHeadline: 'What happens when you fuse two independent noisy sensors?',
    guessOptions: [
      { id: 'a', label: 'Uncertainty gets wider', correct: false, feedback: 'Combining independent clues always sharpens confidence, never blurs it.' },
      { id: 'b', label: 'Combined variance shrinks below either sensor alone', correct: true, feedback: 'Spot on! Inverse-variance weighting listens loudest to the steadier sensor.' },
      { id: 'c', label: 'Time delay drops to zero', correct: false, feedback: 'Sensors still take real time to read and process frames.' },
    ],
    tryControlId: 'camSigma',
    tryPrompt: 'Spike Camera Glare σ past 2.8 m and watch Radar calmly keep the fused ellipse tight.',
  },
  '2.6': {
    situationHeadline: 'Where are you when GPS dies in a tunnel?',
    situation: 'Inside a long Mumbai coastal tunnel, GPS drops to zero. Wet tyre slip fools wheel counting into drifting metres toward the wall.',
    guessHeadline: 'Why does pure wheel-spin counting fail inside long tunnels?',
    guessOptions: [
      { id: 'a', label: 'Small slip errors pile up with no outside fix', correct: true, feedback: 'Yes! Without a landmark or GPS fix, drift keeps growing every second.' },
      { id: 'b', label: 'Headlights melt the encoders', correct: false, feedback: 'It is accumulated drift from wheel slip, not heat.' },
      { id: 'c', label: 'Tunnels stop wheels from turning', correct: false, feedback: 'Wheels keep spinning — they just slip slightly on damp concrete.' },
    ],
    tryControlId: 'slipDrift',
    tryPrompt: 'Raise Wheel Slip Drift to spread the particle cloud, then flip Pillar Fix to 1 to snap guesses onto the landmark.',
  },
  '2.7': {
    situationHeadline: 'Two scooters cross — how do tracks stay straight?',
    situation: 'At Hebbal flyover junction, two scooters weave past each other. Raw radar dots swap IDs unless your tracker predicts where each should go next.',
    guessHeadline: 'Why do trackers project short 1.5 s future ghost paths?',
    guessOptions: [
      { id: 'a', label: 'To match new blips to the right vehicle and spot cross-paths', correct: true, feedback: 'Spot on! Predicted gates prevent ID swaps and warn about future conflicts early.' },
      { id: 'b', label: 'To paint nicer colours on screen', correct: false, feedback: 'Ghost paths drive real data association and collision checks.' },
      { id: 'c', label: 'To disable braking automatically', correct: false, feedback: 'Forecasting helps brake earlier, never disables braking.' },
    ],
    tryControlId: 'gateRadius',
    tryPrompt: 'Adjust Gate Radius and Prediction Horizon to watch tracks match crossing scooters without swapping IDs.',
  },

  // Module 3 — Classical Planning & Algorithms
  '3.1': {
    situationHeadline: 'Why does checking every car pair get slow?',
    situation: 'At Silk Board junction with 140 vehicles, checking every car against every other car means thousands of needless comparisons every frame.',
    guessHeadline: 'How does a Spatial Quadtree beat checking every single pair?',
    guessOptions: [
      { id: 'a', label: 'It skips whole distant boxes outside your search radius', correct: true, feedback: 'Yes! Splitting space into boxes prunes distant cars in O(log N) steps.' },
      { id: 'b', label: 'It deletes cars behind you from the road', correct: false, feedback: 'No cars are deleted — only irrelevant distant regions are skipped.' },
      { id: 'c', label: 'It halves the speed limit', correct: false, feedback: 'It speeds up search math without changing vehicle speeds.' },
    ],
    tryControlId: 'carCount',
    tryPrompt: 'Slide Vehicle Count up toward 140 and watch Quadtree checks stay tiny compared to brute-force pairs.',
  },
  '3.2': {
    situationHeadline: 'Why do phantom jams appear with no crash?',
    situation: 'On Bengaluru ORR, one car taps its brake for half a second. Seconds later, cars far behind creep to a standstill even though the road ahead is clear.',
    guessHeadline: 'Which direction does a phantom jam wave travel along the lane?',
    guessOptions: [
      { id: 'a', label: 'Forward faster than the cars', correct: false, feedback: 'Each trailing driver brakes slightly later, pushing the slowdown backward.' },
      { id: 'b', label: 'Backward against traffic flow', correct: true, feedback: 'Exact! The compression wave ripples upstream through tight headways.' },
      { id: 'c', label: 'It stays frozen at one spot forever', correct: false, feedback: 'You can literally watch the red cluster march backward around the ring.' },
    ],
    tryControlId: 'headwayT',
    tryPrompt: 'Flip Tap Brake to 1 with short headway, then lengthen Headway T to watch the wave dissolve.',
  },
  '3.3': {
    situationHeadline: 'When should a car change lanes politely?',
    situation: 'A truck slows ahead on an Indore highway. Darting into a tiny gap forces the trailing car to slam its brakes unless your rule checks courtesy too.',
    guessHeadline: 'In MOBIL, what happens when politeness p is set to 0?',
    guessOptions: [
      { id: 'a', label: 'The car only cares about its own speed gain', correct: true, feedback: 'Spot on! With p = 0, other drivers’ braking penalty counts for zero.' },
      { id: 'b', label: 'The car refuses to ever change lanes', correct: false, feedback: 'Zero politeness makes it more selfish, not frozen.' },
      { id: 'c', label: 'The car pulls onto the shoulder', correct: false, feedback: 'Politeness weighs adjacent-lane braking, not shoulder stops.' },
    ],
    tryControlId: 'politeness',
    tryPrompt: 'Slide Politeness p from 0 to 1 and watch when the lane-change rule switches from cut-in to courteous wait.',
  },
  '3.4': {
    situationHeadline: 'How do you merge safely — or abort mid-move?',
    situation: 'Halfway into a Hyderabad merge, a hidden scooter shoots up inside the target lane. A safe planner must abort and glide back cleanly.',
    guessHeadline: 'Why does a lane-change state machine need an ABORT guard?',
    guessOptions: [
      { id: 'a', label: 'To pull safely back if the target lane closes mid-manoeuvre', correct: true, feedback: 'Yes! Traffic changes mid-turn, so a planner must stay ready to cancel.' },
      { id: 'b', label: 'To switch off turn signals permanently', correct: false, feedback: 'Aborting cancels the merge safely while signalling intent clearly.' },
      { id: 'c', label: 'To lock the steering wheel straight', correct: false, feedback: 'Aborting steers gently back into the safe original lane.' },
    ],
    tryControlId: 'sideGap',
    tryPrompt: 'Shrink Side Gap while raising Lead Slowdown to trigger a live switch into the ABORT guard state.',
  },
  '3.5': {
    situationHeadline: 'How do you find the shortest safe route fast?',
    situation: 'On Sector-09 grid streets, blind search floods in every direction including backwards. Adding a goal compass points the search straight toward the exit.',
    guessHeadline: 'Why does A* visit far fewer cells than Dijkstra on open grids?',
    guessOptions: [
      { id: 'a', label: 'It uses a goal-distance hint to explore promising cells first', correct: true, feedback: 'Exact! f(n) = g(n) + h(n) steers search toward the goal instead of everywhere.' },
      { id: 'b', label: 'It walks straight through roadblocks', correct: false, feedback: 'A* respects every wall and obstacle identically to Dijkstra.' },
      { id: 'c', label: 'It picks random turns blindly', correct: false, feedback: 'A* uses an ordered priority queue, never random guesses.' },
    ],
    tryControlId: 'algo',
    tryPrompt: 'Switch between search algorithms and tune Heuristic Weight to compare visited cells against path length.',
  },
  '3.6': {
    situationHeadline: 'How do you bend a smooth path around a truck?',
    situation: 'On the curved Mumbai Sea Link, straight x/y grids make awkward zig-zags. Measuring progress along the lane and offset sideways keeps every candidate silky.',
    guessHeadline: 'What do the two Frenet coordinates (s, d) measure?',
    guessOptions: [
      { id: 'a', label: 's = distance along the lane, d = sideways offset', correct: true, feedback: 'Spot on! Lane-following becomes effortless even on sweeping bends.' },
      { id: 'b', label: 's = speed, d = tyre grip', correct: false, feedback: 'Frenet coordinates describe curved road position, not speed or friction.' },
      { id: 'c', label: 's = steering angle, d = duration', correct: false, feedback: 'They map position along and across the curved centreline.' },
    ],
    tryControlId: 'blockerLane',
    tryPrompt: 'Move the Blocker Lane and Curve Amplitude to watch the lattice re-score and pick the lowest-cost smooth arc.',
  },
  '3.7': {
    situationHeadline: 'How does Atlas react when all lanes box it in?',
    situation: 'On NH-909, cars block both adjacent lanes and the lead car slams its brakes. Equations, safety shield, and braking limits must work together in milliseconds.',
    guessHeadline: 'If both adjacent lanes are blocked and the lead car slams brakes, what should Atlas do?',
    guessOptions: [
      { id: 'a', label: 'Brake hard straight inside its lane', correct: true, feedback: 'Exact! Swerving into occupied lanes risks a side impact — straight braking stays safest.' },
      { id: 'b', label: 'Swerve sideways at full speed', correct: false, feedback: 'That guarantees hitting the adjacent blocker car.' },
      { id: 'c', label: 'Hold cruising speed and hope', correct: false, feedback: 'Ignoring a closing gap leads directly to a rear-end collision.' },
    ],
    tryControlId: 'boxIn',
    tryPrompt: 'Toggle Box-In and Safety Shield to watch Atlas pick safe braking instead of an impossible swerve.',
  },

  // Module 4 — Neural & Evolutionary Brains
  '4.1': {
    situationHeadline: 'Why isn’t one straight-line rule enough to steer?',
    situation: 'An obstacle straight ahead needs steering left OR right — not dead centre. A single linear neuron can only slice the world with one straight boundary.',
    guessHeadline: 'Why does a single linear neuron fail on a centred XOR-style obstacle?',
    guessOptions: [
      { id: 'a', label: 'One straight line cannot separate both safe flanks from the middle', correct: true, feedback: 'Yes! You need a hidden layer to combine two boundaries cleanly.' },
      { id: 'b', label: 'Linear neurons cannot accept negative numbers', correct: false, feedback: 'Weights and inputs can be positive or negative freely.' },
      { id: 'c', label: 'It runs too slowly on a laptop', correct: false, feedback: 'A single neuron is tiny — the limit is geometry, not speed.' },
    ],
    tryControlId: 'hiddenOn',
    tryPrompt: 'Flip Hidden Layer ON and adjust w1/w2 to bend the decision boundary around the centre obstacle.',
  },
  '4.2': {
    situationHeadline: 'How does a brain nudge weights without overshooting?',
    situation: 'Training a steering network is like rolling a marble down a dark valley. Tiny steps take forever; giant steps fling the marble straight up the opposite cliff.',
    guessHeadline: 'What happens when the learning rate η is set far too high?',
    guessOptions: [
      { id: 'a', label: 'Updates bounce wildly and loss explodes instead of settling', correct: true, feedback: 'Spot on! Oversized steps leap right past the valley bottom.' },
      { id: 'b', label: 'Training always finds zero error faster', correct: false, feedback: 'Past a threshold, bigger steps diverge rather than converge.' },
      { id: 'c', label: 'Weights freeze at zero permanently', correct: false, feedback: 'Too tiny freezes progress; too large causes wild overshoot.' },
    ],
    tryControlId: 'lr',
    tryPrompt: 'Crank Learning Rate η high to see divergence, then lower it and raise Momentum to roll smoothly downhill.',
  },
  '4.3': {
    situationHeadline: 'Why does memorising practice roads fail outside?',
    situation: 'A huge network scores nearly 100% on practice Hyderabad turns yet crashes instantly on a brand-new bend — it memorised noise instead of road rules.',
    guessHeadline: 'What is the tell-tale sign of overfitting during training?',
    guessOptions: [
      { id: 'a', label: 'Practice error keeps falling while unseen validation error climbs', correct: true, feedback: 'Exact! The gap between practice and unseen roads reveals memorisation.' },
      { id: 'b', label: 'Both errors fall smoothly together', correct: false, feedback: 'Falling together means genuine learning and healthy generalisation.' },
      { id: 'c', label: 'Training runs in under one second', correct: false, feedback: 'Speed alone does not tell you whether the model generalised.' },
    ],
    tryControlId: 'l2',
    tryPrompt: 'Raise Hidden Size with L2 at 0 to spot the validation gap, then add L2 and Mirror Augmentation to calm it.',
  },
  '4.4': {
    situationHeadline: 'Why does copying human driving drift off-lane?',
    situation: 'If Echo only learns from spotless centre-lane driving, one tiny drift puts it in unfamiliar territory — and errors snowball toward the kerb.',
    guessHeadline: 'Why does standard Behavioural Cloning struggle after drifting slightly off-centre?',
    guessOptions: [
      { id: 'a', label: 'It rarely saw recovery examples from drifted positions', correct: true, feedback: 'Spot on! DAgger solves this by collecting corrections on drifted states too.' },
      { id: 'b', label: 'Humans never steer on real roads', correct: false, feedback: 'Humans steer constantly — the issue is missing off-centre recovery data.' },
      { id: 'c', label: 'Neural networks cannot read steering angles', correct: false, feedback: 'Steering angles are standard numeric outputs for cloning models.' },
    ],
    tryControlId: 'daggerOn',
    tryPrompt: 'Raise Drift Noise first, then toggle DAgger Recovery ON to see off-centre corrections pull Echo back safely.',
  },
  '4.5': {
    situationHeadline: 'How does evolution wire a brain without loops?',
    situation: 'In Sector-09, Darwin mutates tiny neural graphs over generations. Adding one reckless wire backwards creates an infinite loop inside a single step.',
    guessHeadline: 'Why does our NEAT engine check reachability before adding a new link?',
    guessOptions: [
      { id: 'a', label: 'To forbid cycles so every frame evaluates cleanly top-to-bottom', correct: true, feedback: 'Yes! Keeping the graph acyclic guarantees deterministic single-pass output.' },
      { id: 'b', label: 'To delete all hidden neurons', correct: false, feedback: 'Hidden neurons are kept — only loop-forming backward links are blocked.' },
      { id: 'c', label: 'To make evolution ignore fitness scores', correct: false, feedback: 'Fitness scores still select the fittest acyclic networks every generation.' },
    ],
    tryControlId: 'genStep',
    tryPrompt: 'Step Generation forward and adjust Hidden Target to watch acyclic wiring grow without cycles.',
  },
  '4.6': {
    situationHeadline: 'Why can trial-and-error reward learning cheat?',
    situation: 'On NH-909, a reward-trained driver asked only to “never crash” discovers the ultimate loophole: stop completely at the starting line forever.',
    guessHeadline: 'What happens if an RL agent earns big rewards purely for avoiding crashes?',
    guessOptions: [
      { id: 'a', label: 'It learns to crawl or freeze safely instead of completing the route', correct: true, feedback: 'Exact! Reward shaping must balance safety with steady progress and comfort.' },
      { id: 'b', label: 'It instantly drives at record highway speed', correct: false, feedback: 'High speed raises crash risk unless forward progress is rewarded too.' },
      { id: 'c', label: 'It ignores all lane markings', correct: false, feedback: 'Freezing avoids crashes by not moving at all.' },
    ],
    tryControlId: 'speedW',
    tryPrompt: 'Lower Speed Weight toward 0 to see cautious crawling, then balance Speed Weight and PPO Clip ε.',
  },
  '4.7': {
    situationHeadline: 'How do all 4 drivers compare honestly?',
    situation: 'On NH-909, Atlas · Rule-Based (rules), Darwin · NEAT (evolved), Nova · PPO (built-in RL), and Echo · Cloning (LOCKED until you train it) face the exact same chaos.',
    guessHeadline: 'Why do real autonomous stacks pair learned AI with a classical safety shield?',
    guessOptions: [
      { id: 'a', label: 'To enforce hard braking/TTC guarantees even when AI misjudges', correct: true, feedback: 'Spot on! Physics guardrails catch rare edge mistakes learned policies miss.' },
      { id: 'b', label: 'To make AI ignore all sensors', correct: false, feedback: 'Both AI and safety shields rely on live sensor readings.' },
      { id: 'c', label: 'To hide crashes from exam scores', correct: false, feedback: 'Our exam counts every override and never hides interventions.' },
    ],
    tryControlId: 'shield',
    tryPrompt: 'Toggle Safety Shield and raise Chaos % to watch how rules backstop all four drivers honestly.',
  },

  // Module 5 — Trust, Forensics & Indian Frontier
  '5.1': {
    situationHeadline: 'Which clue actually changed the car’s decision?',
    situation: 'On Bengaluru ORR, a neural driver swerves right. Nudging each sensor ray one at a time reveals whether it reacted to a real truck — or a painted shadow shortcut.',
    guessHeadline: 'What does a tall saliency bar on Sensor Ray #5 mean?',
    guessOptions: [
      { id: 'a', label: 'Nudging Ray #5 caused the biggest change in steering or braking', correct: true, feedback: 'Exact! Perturbation saliency measures sensitivity directly.' },
      { id: 'b', label: 'Ray #5 is broken and offline', correct: false, feedback: 'High sensitivity means the network actively relied on that ray.' },
      { id: 'c', label: 'The car always steers 5 degrees right', correct: false, feedback: 'It measures output change from nudging that specific input.' },
    ],
    tryControlId: 'shortcutBot',
    tryPrompt: 'Toggle Shortcut Bot and move Threat Lane to see which sensor ray drives the biggest output swing.',
  },
  '5.2': {
    situationHeadline: 'Rewind the black-box buffer frame by frame',
    situation: 'After an NH-909 impact, guessing wastes time. A black-box ring buffer replays the exact frames leading up to contact so you find the root cause.',
    guessHeadline: 'How many seconds of history does a 1,800-frame buffer hold at 60 Hz?',
    guessOptions: [
      { id: 'a', label: '30 seconds', correct: true, feedback: 'Spot on! 1,800 ÷ 60 = 30 full seconds of frame-by-frame evidence.' },
      { id: 'b', label: '3 seconds', correct: false, feedback: 'At 60 frames per second, 3 seconds is only 180 frames.' },
      { id: 'c', label: '300 seconds (5 minutes)', correct: false, feedback: '5 minutes at 60 Hz would need 18,000 frames.' },
    ],
    tryControlId: 'scrubMs',
    tryPrompt: 'Drag Scrub Time back from 0 ms to −500 ms and raise Perception Delay to locate the missed frame.',
  },
  '5.3': {
    situationHeadline: 'How do you spot dangers nobody programmed?',
    situation: 'Even with zero code bugs, bright sunset glare or wet mirrors can confuse healthy sensors. This conceptual illustration maps known vs. unknown hazards.',
    guessHeadline: 'What does SOTIF (ISO 21448) primarily protect against?',
    guessOptions: [
      { id: 'a', label: 'Unsafe behaviour from sensor/logic limits even with zero code bugs', correct: true, feedback: 'Exact! SOTIF targets functional insufficiency and surprise real-world edge cases.' },
      { id: 'b', label: 'Tyre puncture repairs only', correct: false, feedback: 'SOTIF covers perception, decision limits, and scenario validation.' },
      { id: 'c', label: 'Slow browser font loading', correct: false, feedback: 'It is a real automotive safety standard for driver-assistance limits.' },
    ],
    tryControlId: 'testDepth',
    tryPrompt: 'Slide Test Depth and Guard Level to shrink the unknown-unsafe quadrant on this conceptual illustration.',
  },
  '5.4': {
    situationHeadline: 'When should a car pull over honestly?',
    situation: 'In blinding Mumbai Sea Link monsoon fog, sensors can no longer prove safe stopping distance. Leaving the safe operating zone means slowing calmly to a safe stop.',
    guessHeadline: 'When conditions drop outside a car’s safe Operating Design Domain (ODD), what is right?',
    guessOptions: [
      { id: 'a', label: 'Enter a calm Minimum Risk Manoeuvre (slow down & pull over)', correct: true, feedback: 'Yes! Honest handoff and safe fallback beat guessing blindly in zero visibility.' },
      { id: 'b', label: 'Speed up to escape the fog sooner', correct: false, feedback: 'Speeding inside blind fog multiplies stopping distance dramatically.' },
      { id: 'c', label: 'Ignore visibility warnings completely', correct: false, feedback: 'Safe stacks monitor live weather and limit speed proactively.' },
    ],
    tryControlId: 'rain',
    tryPrompt: 'Raise Rain % and drop Fog Visibility to watch Unit 404 trigger its safe fallback manoeuvre.',
  },
  '5.5': {
    situationHeadline: 'How do you test cars fairly across 100 roads?',
    situation: 'One lucky dry road proves nothing. A Min-TTC curve across 100 unseen Indian roads reveals which brain stays safely away from critical 1.0 s close calls.',
    guessHeadline: 'On a Min-TTC CDF chart, which curve is safer at the 1.0 s critical line?',
    guessOptions: [
      { id: 'a', label: 'The curve that stays LOWEST (fewest runs dropped below 1.0 s)', correct: true, feedback: 'Spot on! Lower curve at 1.0 s means a smaller share of near-crash runs.' },
      { id: 'b', label: 'The curve that hits 100% earliest at 0.0 s', correct: false, feedback: '100% at 0.0 s would mean every single run crashed!' },
      { id: 'c', label: 'All curves mean the same thing', correct: false, feedback: 'Vertical gap directly shows the fraction of dangerous close calls.' },
    ],
    tryControlId: 'safetyBias',
    tryPrompt: 'Slide Safety Bias to inspect how the Min-TTC curve shifts relative to the 1.0 s danger threshold.',
  },
  '5.6': {
    situationHeadline: 'Why do overly careful cars freeze in crowds?',
    situation: 'On dense NH-909 junctions, if every polite pedestrian expects you to stop forever, an over-cautious planner waits endlessly and blocks the lane.',
    guessHeadline: 'What triggers the Freezing Robot Problem in dense urban traffic?',
    guessOptions: [
      { id: 'a', label: 'Treating every nearby actor as impossible to share space with', correct: true, feedback: 'Exact! Zero-risk math can leave zero valid paths unless gentle creeping exists.' },
      { id: 'b', label: 'Running out of screen brightness', correct: false, feedback: 'It is a planning deadlock caused by overly conservative uncertainty bounds.' },
      { id: 'c', label: 'Forgetting how to turn left', correct: false, feedback: 'The planner stays stuck evaluating endless stops, not steering limits.' },
    ],
    tryControlId: 'caution',
    tryPrompt: 'Push Caution high until Unit 404 stalls, then add gentle Creep to negotiate space cleanly.',
  },
  '5.7': {
    situationHeadline: 'Are you ready to certify Unit 404?',
    situation: 'This capstone brings together your real progress across all 35 lessons, Proving Ground stars, and saved models — staying honestly locked until you earn them.',
    guessHeadline: 'Where does DriverNotFound save all of your progress and models?',
    guessOptions: [
      { id: 'a', label: 'Right on your own device (with optional .dnf backup)', correct: true, feedback: 'Spot on! Local-first by design — zero accounts or remote servers required.' },
      { id: 'b', label: 'On a mandatory paid cloud account', correct: false, feedback: 'No login, account, or paid service is ever required.' },
      { id: 'c', label: 'It deletes everything on every refresh', correct: false, feedback: 'Progress persists on this device until you reset or clear it.' },
    ],
    tryControlId: 'stackCheck',
    tryPrompt: 'Slide Stack Check to preview the capstone checklist while keeping locked items honestly labelled.',
  },
};

function getNextUnitId(unit: UnitSpec): { nextUnitId: string | null; nextButtonLabel: string } {
  if (unit.unitNum < 7) {
    const nextId = `${unit.moduleNum}.${unit.unitNum + 1}`;
    return { nextUnitId: nextId, nextButtonLabel: `Next: Unit ${nextId} →` };
  }
  const bridge = MODULE_END_BRIDGES[unit.id];
  return { nextUnitId: null, nextButtonLabel: bridge?.primaryLabel ?? 'Finish Module →' };
}

function mapControls(unit: UnitSpec, primaryId: string): LessonFlowControlSpec[] {
  const ordered = [
    ...unit.controls.filter((c) => c.id === primaryId),
    ...unit.controls.filter((c) => c.id !== primaryId),
  ];
  return ordered.map((c) => {
    const isBinary = c.min === 0 && c.max === 1 && c.step === 1;
    if (isBinary) {
      return {
        id: c.id,
        label: c.label,
        min: c.min,
        max: c.max,
        step: c.step,
        unit: c.unit,
        kind: 'toggle',
        toggleLabels: ['OFF (0)', 'ON (1)'],
      };
    }
    return {
      id: c.id,
      label: c.label,
      min: c.min,
      max: c.max,
      step: c.step,
      unit: c.unit,
      accent: c.id === primaryId ? '#0c6b45' : '#38bdf8',
    };
  });
}

function buildQuizOptions(unit: UnitSpec, deep?: DeepLessonContent): LessonFlowOption[] {
  const letters: Array<'a' | 'b' | 'c'> = ['a', 'b', 'c'];
  const deepCheck = deep?.checks?.[0];
  if (deepCheck && deepCheck.options.length >= 2) {
    const picked = deepCheck.options.slice(0, 3);
    if (!picked.some((o) => o.isCorrect)) {
      const correctOpt = deepCheck.options.find((o) => o.isCorrect);
      if (correctOpt) picked[picked.length - 1] = correctOpt;
    }
    return picked.map((opt, idx) => ({
      id: letters[idx],
      label: opt.label,
      correct: opt.isCorrect,
      feedback: opt.feedback,
    }));
  }

  const correctIdx = unit.clearanceCorrectIdx;
  const indices: number[] = [correctIdx];
  for (let i = 0; i < unit.clearanceOptions.length && indices.length < 3; i++) {
    if (i !== correctIdx) indices.push(i);
  }
  indices.sort((a, b) => a - b);
  return indices.map((origIdx, i) => ({
    id: letters[i],
    label: unit.clearanceOptions[origIdx],
    correct: origIdx === correctIdx,
    feedback:
      origIdx === correctIdx
        ? `Exact! ${unit.mathExplanation.split('.')[0]}.`
        : 'Not quite — check the live bench readouts or revisit Name it for a hint.',
  }));
}

export function getGuidedFlowForUnit(unit: UnitSpec, deep?: DeepLessonContent): UnitGuidedFlow {
  if (unit.id in CHAPTER1_FLOWS) {
    return CHAPTER1_FLOWS[unit.id as Chapter1UnitId];
  }

  const meta = CHAPTER2_TO_5_GUIDED_META[unit.id];
  const { nextUnitId, nextButtonLabel } = getNextUnitId(unit);
  const tryControls = mapControls(unit, meta.tryControlId);
  const primaryCtrl = tryControls[0];
  const terms =
    deep?.stepByStepTerms?.slice(0, 2).map((t) => ({
      name: t.formalName,
      meaning: t.simpleIdea,
    })) ?? [
      { name: unit.shortTitle, meaning: unit.title },
      { name: unit.mathTitle, meaning: unit.mathExplanation.split('.')[0] + '.' },
    ];

  const quizPrompt =
    deep?.checks?.[0]?.prompt ?? unit.clearanceQuestion;

  return {
    unitId: unit.id,
    city: unit.city,
    steps: [
      {
        id: 'situation',
        title: 'Situation',
        headline: meta.situationHeadline,
        body: meta.situation,
      },
      {
        id: 'guess',
        title: 'Guess',
        headline: meta.guessHeadline,
        body: 'Pick your quick prediction before adjusting the controls.',
      },
      {
        id: 'try',
        title: 'Try',
        headline: `Explore ${unit.shortTitle} live`,
        body: meta.tryPrompt,
      },
      {
        id: 'see-why',
        title: 'See why',
        headline: `What moved on the ${unit.shortTitle} bench`,
        body: deep?.experimentGuide.takeaway ?? unit.profVoice,
      },
      {
        id: 'name-it',
        title: 'Name it',
        headline: unit.mathTitle,
        body: deep?.formula.problemSolved ?? unit.mathExplanation,
      },
      {
        id: 'check',
        title: 'Check',
        headline: 'Quick check before moving on',
        body: quizPrompt,
      },
    ],
    guessOptions: meta.guessOptions,
    tryControls,
    getLiveReadout: (p) => {
      const val = p[primaryCtrl.id] ?? primaryCtrl.min;
      const fmt = primaryCtrl.step < 0.2 ? val.toFixed(2) : primaryCtrl.step < 1 ? val.toFixed(1) : `${Math.round(val)}`;
      return {
        label: primaryCtrl.label,
        value: `${fmt}${primaryCtrl.unit ? ` ${primaryCtrl.unit}` : ''}`,
        tone: 'good',
      };
    },
    getSeeWhyCards: () => [
      {
        title: unit.flowNodes[0] ?? 'Input',
        detail: unit.flowNodes.slice(0, 2).join(' → ') || unit.shortTitle,
        tone: 'neutral',
      },
      {
        title: unit.flowNodes[unit.flowNodes.length - 1] ?? 'Output',
        detail: unit.flowNodes.slice(-2).join(' → ') || unit.mathTitle,
        tone: 'good',
      },
    ],
    nameIt: {
      terms,
      formulaLatex: deep?.formula.latex ?? unit.mathFormula,
      formulaCaption: deep?.formula.plainReading ?? unit.mathExplanation,
      goDeeperLabel: 'Go Deeper: Diagram, examples & myths',
    },
    quizOptions: buildQuizOptions(unit, deep),
    nextUnitId,
    nextButtonLabel,
  };
}

export { countWords };
