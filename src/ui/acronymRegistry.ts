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
    plain: 'Seconds left before contact if neither vehicle changes speed.',
    unitId: '1.3',
    confusion: 'Do NOT confuse TTC (Time-to-Collision, driving safety margin) with TTL (Time To Live, networking packet/cache expiry).',
  },
  PID: {
    acronym: 'PID',
    fullName: 'Proportional–Integral–Derivative',
    plain: 'Three-part feedback controller reacting to present error, past error buildup, and future slope.',
    unitId: '1.6',
  },
  ICR: {
    acronym: 'ICR',
    fullName: 'Instantaneous Centre of Rotation',
    plain: 'The invisible pivot point in space where perpendicular axle lines cross during a turn.',
    unitId: '1.4',
  },
  EKF: {
    acronym: 'EKF',
    fullName: 'Extended Kalman Filter',
    plain: 'Kalman filter that uses local tangent slopes (Jacobians) to track curved non-linear motion.',
    unitId: '2.5',
  },
  ESS: {
    acronym: 'ESS',
    fullName: 'Effective Sample Size',
    plain: 'Rough count of healthy active particle hypotheses before resampling is needed.',
    unitId: '2.6',
  },
  IDM: {
    acronym: 'IDM',
    fullName: 'Intelligent Driver Model',
    plain: 'Continuous car-following rule modeling smooth acceleration and phantom traffic waves.',
    unitId: '3.2',
  },
  MOBIL: {
    acronym: 'MOBIL',
    fullName: 'Minimizing Overall Braking Induced by Lane changes',
    plain: 'Courteous lane-change rule balancing your gain against trailing neighbor braking.',
    unitId: '3.3',
  },
  FSM: {
    acronym: 'FSM',
    fullName: 'Finite State Machine',
    plain: 'Named driving modes (Cruise, Prepare, Change, Hold, Abort) connected by clear guard rules.',
    unitId: '3.4',
  },
  BFS: {
    acronym: 'BFS',
    fullName: 'Breadth-First Search',
    plain: 'Floods every neighboring grid cell layer by layer without using a goal compass.',
    unitId: '3.5',
  },
  DFS: {
    acronym: 'DFS',
    fullName: 'Depth-First Search',
    plain: 'Graph traversal used in NEAT to prove new connections never form a directed cycle.',
    unitId: '4.5',
  },
  DAG: {
    acronym: 'DAG',
    fullName: 'Directed Acyclic Graph',
    plain: 'One-way neural wiring with zero loops so every forward pass terminates cleanly.',
    unitId: '4.5',
  },
  MLP: {
    acronym: 'MLP',
    fullName: 'Multi-Layer Perceptron',
    plain: 'Feed-forward neural network (here 9 → N → 2 in Float32Array) trained by backprop.',
    unitId: '4.1',
  },
  MSE: {
    acronym: 'MSE',
    fullName: 'Mean Squared Error',
    plain: 'Average squared gap between predicted and target steering/pedal commands.',
    unitId: '4.3',
  },
  RMSE: {
    acronym: 'RMSE',
    fullName: 'Root Mean Squared Error',
    plain: 'Square root of MSE so error is back in the same readable unit (e.g. metres).',
    unitId: '2.4',
  },
  DAgger: {
    acronym: 'DAgger',
    fullName: 'Dataset Aggregation',
    plain: 'Iteratively labeling recovery actions at states where the cloned car actually drifts.',
    unitId: '4.4',
  },
  NEAT: {
    acronym: 'NEAT',
    fullName: 'NeuroEvolution of Augmenting Topologies',
    plain: 'Evolves both neural weights and graph structure through survival scores and speciation.',
    unitId: '4.5',
  },
  PPO: {
    acronym: 'PPO',
    fullName: 'Proximal Policy Optimization',
    plain: 'Reinforcement learning algorithm that clips policy updates inside a safe trust band.',
    unitId: '4.6',
  },
  RL: {
    acronym: 'RL',
    fullName: 'Reinforcement Learning',
    plain: 'Learning driving habits from trial-and-error reward signals instead of copied labels.',
    unitId: '4.6',
  },
  XAI: {
    acronym: 'XAI',
    fullName: 'Explainable Artificial Intelligence',
    plain: 'Tools like perturbation saliency showing which inputs drove a steering or brake choice.',
    unitId: '5.1',
  },
  ODD: {
    acronym: 'ODD',
    fullName: 'Operational Design Domain',
    plain: 'Exact weather, visibility, speed, and road limits where an automated system is allowed to operate.',
    unitId: '5.4',
  },
  SOTIF: {
    acronym: 'SOTIF',
    fullName: 'Safety Of The Intended Functionality (ISO 21448)',
    plain: 'Handling edge-case perception limits even when all hardware and code are healthy.',
    unitId: '5.3',
  },
  MRM: {
    acronym: 'MRM',
    fullName: 'Minimum Risk Maneuver',
    plain: 'Controlled automated slowdown to a safe shoulder stop when conditions leave the ODD.',
    unitId: '5.4',
  },
  IMU: {
    acronym: 'IMU',
    fullName: 'Inertial Measurement Unit',
    plain: 'On-board sensor tracking yaw rate and longitudinal/lateral acceleration.',
    unitId: '2.6',
  },
  GNSS: {
    acronym: 'GNSS',
    fullName: 'Global Navigation Satellite System',
    plain: 'Satellite positioning (e.g. GPS/NavIC) that drops out inside long tunnels.',
    unitId: '2.6',
  },
  CDF: {
    acronym: 'CDF',
    fullName: 'Cumulative Distribution Function',
    plain: 'Curve showing what share of unseen roads fell at or below a given Min TTC value.',
    unitId: '5.5',
  },
  CSV: {
    acronym: 'CSV',
    fullName: 'Comma-Separated Values',
    plain: 'Portable spreadsheet-friendly text format used for exporting driving telemetry logs.',
  },
  URL: {
    acronym: 'URL',
    fullName: 'Uniform Resource Locator',
    plain: 'Shareable browser link encoding deterministic replay seeds and settings.',
  },
  LHT: {
    acronym: 'LHT',
    fullName: 'Left-Hand Traffic',
    plain: 'Indian road convention where vehicles drive on the left side of the carriageway.',
    unitId: '3.3',
  },
};

export const ACRONYM_LIST: AcronymEntry[] = Object.values(ACRONYM_REGISTRY);
