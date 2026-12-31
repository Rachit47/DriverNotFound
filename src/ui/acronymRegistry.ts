export interface AcronymEntry {
  acronym: string;
  fullName: string;
  plain: string;
  unitId?: string;
  confusion?: string;
}

/**
 * Central Acronym & Short-Form Registry covering every abbreviation used across
 * DriverNotFound lessons, HUD overlays, labs, and reports.
 */
export const ACRONYM_REGISTRY: Record<string, AcronymEntry> = {
  TTC: {
    acronym: 'TTC',
    fullName: 'Time-to-Collision',
    plain: 'Unit 404’s countdown clock: how many seconds are left before bumpers touch if nobody brakes or swerves right now. Big number = relax; under 1 second = emergency brake!',
    unitId: '1.3',
    confusion: 'Do NOT confuse TTC (Time-to-Collision, a driving safety countdown) with TTL (Time To Live, a completely unrelated internet packet timer).',
  },
  PID: {
    acronym: 'PID',
    fullName: 'Proportional–Integral–Derivative',
    plain: 'Three tiny teammates controlling speed together: P reacts to your gap right now, I remembers stubborn uphill slowdowns, and D gently eases off before you rocket past the target.',
    unitId: '1.6',
  },
  ICR: {
    acronym: 'ICR',
    fullName: 'Instantaneous Centre of Rotation',
    plain: 'That invisible pin stuck in the ground around which the whole car swings when you turn the wheel—turn sharper and the pin pulls closer; drive straight and it shoots off to infinity.',
    unitId: '1.4',
  },
  EKF: {
    acronym: 'EKF',
    fullName: 'Extended Kalman Filter',
    plain: 'The regular Kalman Filter assumes cars glide in straight lines. EKF upgrades it to hug bendy curves smoothly by peeking at the road’s local curve angle at every step.',
    unitId: '2.5',
  },
  ESS: {
    acronym: 'ESS',
    fullName: 'Effective Sample Size',
    plain: 'A quick headcount telling our Particle Filter how many of its guesses are still actually useful before too many die out and we need to reshuffle fresh ones.',
    unitId: '2.6',
  },
  IDM: {
    acronym: 'IDM',
    fullName: 'Intelligent Driver Model',
    plain: 'A neat mathematical recipe for polite human car-following—and our favorite way to watch one tiny brake tap accidentally spark a giant backward-moving phantom traffic jam!',
    unitId: '3.2',
  },
  MOBIL: {
    acronym: 'MOBIL',
    fullName: 'Minimizing Overall Braking Induced by Lane changes',
    plain: 'Fancy name for simple highway manners: before cutting into another lane, check whether the move helps you more than it forces the poor bus behind you to slam its brakes.',
    unitId: '3.3',
  },
  FSM: {
    acronym: 'FSM',
    fullName: 'Finite State Machine',
    plain: 'A tidy checklist of driving moods—Cruise, Prepare, Change Lane, Hold, or Abort—so Unit 404 always knows its exact job and snaps cleanly back to safety if a side gap disappears.',
    unitId: '3.4',
  },
  BFS: {
    acronym: 'BFS',
    fullName: 'Breadth-First Search',
    plain: 'The polite ripple search: checks every neighboring tile evenly layer by layer like water spreading across a flat floor—guaranteed to find the shortest path, just explores a lot of extra ground.',
    unitId: '3.5',
  },
  DFS: {
    acronym: 'DFS',
    fullName: 'Depth-First Search',
    plain: 'Follow one wire all the way down the tunnel before backtracking. Our evolution lab runs this tiny check so newly sprouted neural wires never accidentally tie themselves into an endless loop.',
    unitId: '4.5',
  },
  DAG: {
    acronym: 'DAG',
    fullName: 'Directed Acyclic Graph',
    plain: 'A strictly one-way wiring map with zero circles or loops. Signals march cleanly from sensors on the left to steering on the right—never getting stuck chasing their own tail!',
    unitId: '4.5',
  },
  MLP: {
    acronym: 'MLP',
    fullName: 'Multi-Layer Perceptron',
    plain: 'A small, classic team of connected math neurons stacked in neat rows (sensors → helper layer → steering & pedals) that learns driving habits by practicing on your examples.',
    unitId: '4.1',
  },
  MSE: {
    acronym: 'MSE',
    fullName: 'Mean Squared Error',
    plain: 'Our "how badly did you miss?" score: subtract the guess from the real answer, square it so big misses hurt extra hard (and minus signs vanish), then take the average.',
    unitId: '4.3',
  },
  RMSE: {
    acronym: 'RMSE',
    fullName: 'Root Mean Squared Error',
    plain: 'Takes the square root of MSE so the error pops right back into normal human units—like "off by 0.6 metres" instead of a weird squared number!',
    unitId: '2.4',
  },
  DAgger: {
    acronym: 'DAgger',
    fullName: 'Dataset Aggregation',
    plain: 'Teaching trick for forgetful AI clones: let the student drive, catch it whenever it wobbles near the shoulder, and hand it fresh correction flashcards right from that awkward spot.',
    unitId: '4.4',
  },
  NEAT: {
    acronym: 'NEAT',
    fullName: 'NeuroEvolution of Augmenting Topologies',
    plain: 'Lets evolution grow both the strengths of neural wires and brand-new brain shapes across generations—starting tiny and only adding complexity when tougher roads demand it.',
    unitId: '4.5',
  },
  PPO: {
    acronym: 'PPO',
    fullName: 'Proximal Policy Optimization',
    plain: 'A careful trial-and-error trainer that improves driving using rewards while clipping every brain update inside a small safe zone so one lucky run never ruins earlier smart habits.',
    unitId: '4.6',
  },
  RL: {
    acronym: 'RL',
    fullName: 'Reinforcement Learning',
    plain: 'Learning like a puppy or video-game player: try an action, earn points when things go smoothly (or lose points when you bump something), and slowly figure out the smartest strategy yourself.',
    unitId: '4.6',
  },
  XAI: {
    acronym: 'XAI',
    fullName: 'Explainable Artificial Intelligence',
    plain: 'Detective tools that peek under the hood of an AI brain—showing which sensor beam actually convinced Unit 404 to brake or swerve, instead of making us trust a mystery black box.',
    unitId: '5.1',
  },
  ODD: {
    acronym: 'ODD',
    fullName: 'Operational Design Domain',
    plain: 'The honest rulebook listing exactly which weather, visibility, speeds, and roads a self-driving car is approved to handle—so it never pretends to be invincible in a cyclone.',
    unitId: '5.4',
  },
  SOTIF: {
    acronym: 'SOTIF',
    fullName: 'Safety Of The Intended Functionality (ISO 21448)',
    plain: 'Making sure healthy, unbroken cameras and sensors don’t still get tricked by weird real-world surprises like blinding glare, monsoon spray, or a white truck against white fog.',
    unitId: '5.3',
  },
  MRM: {
    acronym: 'MRM',
    fullName: 'Minimum Risk Maneuver',
    plain: 'Unit 404’s calm backup plan when conditions turn too wild: switch on hazards, slow down smoothly, and glide safely onto the shoulder instead of freezing or guessing blindly.',
    unitId: '5.4',
  },
  IMU: {
    acronym: 'IMU',
    fullName: 'Inertial Measurement Unit',
    plain: 'The car’s tiny inner ear—just like yours tells you when a lift starts moving, this sensor feels every push, brake, and sideways turn even inside a pitch-black tunnel.',
    unitId: '2.6',
  },
  GNSS: {
    acronym: 'GNSS',
    fullName: 'Global Navigation Satellite System',
    plain: 'Overhead space satellites (like GPS and India’s NavIC) that tell the car roughly where it sits on Earth—awesome outdoors, totally silent the moment you drive under a concrete tunnel roof.',
    unitId: '2.6',
  },
  CDF: {
    acronym: 'CDF',
    fullName: 'Cumulative Distribution Function',
    plain: 'A handy "scorecard curve" showing what slice of 100 test roads fell below each close-call margin. On a safety chart, hugging lower on the far left means far fewer scary moments!',
    unitId: '5.5',
  },
  CSV: {
    acronym: 'CSV',
    fullName: 'Comma-Separated Values',
    plain: 'A simple plain-text table separated by commas that opens cleanly inside any spreadsheet app—great for saving your driving logs and checking the numbers yourself.',
  },
  URL: {
    acronym: 'URL',
    fullName: 'Uniform Resource Locator',
    plain: 'Just a regular shareable web link! Ours tucks your exact road seed and car build right inside the link so a friend opens the identical challenge in one tap.',
  },
  LHT: {
    acronym: 'LHT',
    fullName: 'Left-Hand Traffic',
    plain: 'Driving on the left side of the road—the real Indian highway rule used across every corridor in DriverNotFound, so faster overtakes pass on the right.',
    unitId: '3.3',
  },
};

export const ACRONYM_LIST: AcronymEntry[] = Object.values(ACRONYM_REGISTRY);
