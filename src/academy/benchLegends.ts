export interface BenchLegendItem {
  color: string;
  label: string;
  meaning: string;
}

/**
 * Unique, context-accurate "? Symbols" legends for every single one of the 35 Academy units.
 * Non-car benches strictly explain the actual diagrams, curves, grids, trees, or graphs drawn.
 */
export const BENCH_LEGENDS: Record<string, BenchLegendItem[]> = {
  // Module 1: Motion, Geometry & Vehicle Control
  '1.1': [
    { color: '#38bdf8', label: 'Unit 404 (Blue Car)', meaning: 'Your car in both Map View and Bumper View.' },
    { color: '#f59e0b', label: 'Front Car (Amber / Red)', meaning: 'Traffic vehicle; turns red when coming head-on or closing fast.' },
    { color: '#34d399', label: 'Velocity Arrow', meaning: 'Length shows closing speed; green when matched, red when danger grows.' },
  ],
  '1.2': [
    { color: '#38bdf8', label: 'Jerk Spike Curve', meaning: 'How sharply acceleration changes — taller peak feels harsher.' },
    { color: '#d97706', label: 'Dashboard Chai Cup', meaning: 'Tilts and spills whenever peak jerk climbs past comfort limit.' },
    { color: '#34d399', label: 'Comfort Limit Line', meaning: 'Keeping the wave beneath this line delivers a gentle stop.' },
  ],
  '1.3': [
    { color: '#f59e0b', label: 'Reaction Carpet (Amber)', meaning: 'Distance travelled while the car thinks before pressing the brake.' },
    { color: '#38bdf8', label: 'Braking Carpet (Blue)', meaning: 'Stopping distance once brakes engage — grows fourfold when speed doubles.' },
    { color: '#f43f5e', label: 'Laser Margin Beam', meaning: 'Green when safe, amber on caution, red when impact is under 1 second.' },
  ],
  '1.4': [
    { color: '#38bdf8', label: 'Dashed Turning Circle', meaning: 'Swept path followed by the car for the current wheel angle.' },
    { color: '#f59e0b', label: 'Front Steered Tyre', meaning: 'Shows live steering angle δ turning the nose of the car.' },
    { color: '#34d399', label: 'Fixed Rear Tyre', meaning: 'Center of the rear axle pivoting around the circle center (ICR).' },
  ],
  '1.5': [
    { color: '#34d399', label: 'Grip Circle (μg Boundary)', meaning: 'Total tyre grip available on the current road surface.' },
    { color: '#f43f5e', label: 'Force Vector & Skid State', meaning: 'Pushing outside the circle breaks traction and triggers skidding.' },
    { color: '#38bdf8', label: 'Curved Test Track', meaning: 'Shows Unit 404 holding the bend or drifting outward when skidding.' },
  ],
  '1.6': [
    { color: '#34d399', label: 'Dashed Target Line (70 km/h)', meaning: 'The steady cruise speed PID tries to hold uphill and downhill.' },
    { color: '#38bdf8', label: 'Speed Trace Wave', meaning: 'Live vehicle speed over time — wobbles reveal overshoot.' },
    { color: '#f59e0b', label: 'Hill Load Disturbance', meaning: 'Changing slope pushing the car faster or slower.' },
  ],
  '1.7': [
    { color: '#38bdf8', label: 'Road Centerline', meaning: 'Ideal S-curve path the controller is trying to track.' },
    { color: '#f59e0b', label: 'Lookahead Circle & Dot', meaning: 'Pure Pursuit aims at this moving point ahead on the road.' },
    { color: '#34d399', label: 'Driven Trail', meaning: 'Smooth green trace under Stanley vs. corner-cutting amber trace.' },
  ],

  // Module 2: Perception & Uncertainty
  '2.1': [
    { color: '#475569', label: 'Tall Bus / Truck Block', meaning: 'Solid vehicle casting a line-of-sight shadow behind it.' },
    { color: '#0f172a', label: 'Dark Shadow Cone', meaning: 'Hidden blind-spot area the car cannot see with optical sensors.' },
    { color: '#f43f5e', label: 'Hidden Scooter Dot', meaning: 'Obstacle concealed inside the shadow until you change angle.' },
  ],
  '2.2': [
    { color: '#f59e0b', label: 'Histogram Bars', meaning: 'Count of noisy sensor measurements piling up near the true distance.' },
    { color: '#38bdf8', label: 'Bell Curve Fit', meaning: 'Shows average error and spread (width grows as noise σ increases).' },
    { color: '#34d399', label: 'True Distance Marker', meaning: 'Center vertical line representing the real obstacle position.' },
  ],
  '2.3': [
    { color: '#f43f5e', label: 'Solid Occupied Cells', meaning: 'Grid squares confirmed to contain debris or an obstacle.' },
    { color: '#1e293b', label: 'Unseen Grey Cells', meaning: 'Unknown squares with zero sensor hits yet.' },
    { color: '#34d399', label: 'Free Clear Cells', meaning: 'Squares scanned cleanly with nothing blocking the road.' },
  ],
  '2.4': [
    { color: '#f43f5e', label: 'Jumping Red Boxes', meaning: 'Raw noisy radar/laser readings bouncing every frame.' },
    { color: '#34d399', label: 'Steady Green Ellipse', meaning: 'Kalman-filtered lock showing smooth position and confidence.' },
    { color: '#f8fafc', label: 'Draggable Split Curtain', meaning: 'Slide left or right to compare raw noise against filtered tracking.' },
  ],
  '2.5': [
    { color: '#f59e0b', label: 'Amber Camera Ellipse', meaning: 'Camera estimate uncertainty — wider in fog or low light.' },
    { color: '#38bdf8', label: 'Blue Radar Ellipse', meaning: 'Radar estimate uncertainty — reliable even in heavy rain.' },
    { color: '#34d399', label: 'Tight Green Fused Ellipse', meaning: 'Combined belief smaller and steadier than either sensor alone.' },
  ],
  '2.6': [
    { color: '#a78bfa', label: 'Particle Swarm Dots', meaning: 'Hundreds of position guesses scattered along the road.' },
    { color: '#38bdf8', label: 'True Landmark Pole', meaning: 'Fixed roadside clue used to score which guesses match reality.' },
    { color: '#34d399', label: 'Weighted Lock Cluster', meaning: 'Where particles converge once landmarks narrow the car location.' },
  ],
  '2.7': [
    { color: '#38bdf8', label: 'Healthy Sensor Trace', meaning: 'Normal live readings flowing without delay.' },
    { color: '#f59e0b', label: 'Lag / Dropout Gap', meaning: 'Missing frames where the car must coast carefully on prediction.' },
    { color: '#f43f5e', label: 'Watchdog Alert', meaning: 'Triggers safe slow-down when sensor dropouts exceed the safety cap.' },
  ],

  // Module 3: Fast Algorithms & Planning
  '3.1': [
    { color: '#38bdf8', label: 'Cyan Splitting Squares', meaning: 'Quadtree zones subdivided only where traffic clusters tightly.' },
    { color: '#f59e0b', label: 'Highlighted Search Box', meaning: 'Small local area actually checked instead of scanning the whole map.' },
    { color: '#34d399', label: 'Traffic / Scooter Dots', meaning: 'Tap anywhere to drop extra vehicles and watch boxes split live.' },
  ],
  '3.2': [
    { color: '#38bdf8', label: 'Ring-Road Vehicles', meaning: 'Cars moving continuously around the loop obeying safe headway.' },
    { color: '#f43f5e', label: 'Brake Wave Highlight', meaning: 'Red stop-wave traveling backward even after the first car resumes.' },
    { color: '#34d399', label: 'Headway Gap Bar', meaning: 'Shows time spacing between vehicles dampening traffic waves.' },
  ],
  '3.3': [
    { color: '#38bdf8', label: 'Dashed Cut-In Arc', meaning: 'Planned lane-change maneuver evaluated for courtesy and gain.' },
    { color: '#34d399', label: 'Approved Banner', meaning: 'Change helps your car without unfairly forcing the bus behind to slam.' },
    { color: '#f43f5e', label: 'Hold Banner', meaning: 'Politeness rule keeps the car in lane until a wider gap opens.' },
  ],
  '3.4': [
    { color: '#38bdf8', label: 'Active State Box', meaning: 'The exact decision mode Unit 404 is currently running.' },
    { color: '#f43f5e', label: 'Abort Guard Box', meaning: 'Emergency transition cancelling a lane change if side gap closes.' },
    { color: '#64748b', label: 'Inactive State Boxes', meaning: 'Standby modes waiting for traffic conditions to trigger them.' },
  ],
  '3.5': [
    { color: '#334155', label: 'Barricade Wall Cells', meaning: 'Tap cells to add or remove blocked road tiles.' },
    { color: '#3b82f6', label: 'Explored Wave Cells', meaning: 'Squares visited by A* search while looking for the shortest route.' },
    { color: '#22d3ee', label: 'Cyan Optimal Path', meaning: 'Fastest collision-free route returned by the priority queue.' },
  ],
  '3.6': [
    { color: '#64748b', label: 'Candidate Arc Curves', meaning: 'Multiple smooth lane-shift trajectories tested at once.' },
    { color: '#34d399', label: 'Winning Smooth Path', meaning: 'Lowest combined cost for clearance, comfort, and lane centering.' },
    { color: '#f43f5e', label: 'Rejected Risky Arcs', meaning: 'Paths discarded for getting too close to obstacles or edges.' },
  ],
  '3.7': [
    { color: '#f59e0b', label: 'Reckless Desired Command', meaning: 'What the driver requested before the safety check.' },
    { color: '#34d399', label: 'Shielded Safe Command', meaning: 'Clamped braking or steering keeping the crash margin safe.' },
    { color: '#f43f5e', label: 'Danger Threshold Zone', meaning: 'Region where the emergency brake always overrides automatically.' },
  ],

  // Module 4: Neural Cloning, Evolution & RL
  '4.1': [
    { color: '#38bdf8', label: 'Input Weight Sliders', meaning: 'Each knob multiplies one sensor reading before summing.' },
    { color: '#a78bfa', label: 'Tanh Activation Curve', meaning: 'Squashes any raw total smoothly between −1 (left) and +1 (right).' },
    { color: '#34d399', label: 'Decision Boundary', meaning: 'Line separating brake/steer decisions across sensor values.' },
  ],
  '4.2': [
    { color: '#34d399', label: 'True Adam Dot', meaning: 'Adaptive step optimizer gliding smoothly toward the valley floor.' },
    { color: '#f59e0b', label: 'Plain Gradient Dot', meaning: 'Simple descent bouncing slower across steep loss walls.' },
    { color: '#64748b', label: 'Loss Contour Rings', meaning: 'Lower center rings represent smaller prediction mistakes.' },
  ],
  '4.3': [
    { color: '#a78bfa', label: 'Training Error Curve', meaning: 'Error measured on flashcards the network studied directly.' },
    { color: '#d98a4a', label: 'Unseen Validation Curve', meaning: 'Error on locked new roads — rising gap signals memorization.' },
    { color: '#34d399', label: 'Sweet-Spot Marker', meaning: 'Epoch range where generalization error is lowest.' },
  ],
  '4.4': [
    { color: '#f59e0b', label: 'Drifting Student Trail', meaning: 'Small repeated errors snowballing off the lane centerline.' },
    { color: '#34d399', label: 'Expert Rescue Arrows', meaning: 'Corrections teaching recovery right from awkward drifted spots.' },
    { color: '#38bdf8', label: 'Target Lane Center', meaning: 'Intended path after mixing rescue flashcards back into training.' },
  ],
  '4.5': [
    { color: '#38bdf8', label: 'Blue Input Nodes', meaning: 'Live road sensors entering the evolved brain on the left.' },
    { color: '#a78bfa', label: 'Purple Hidden Nodes', meaning: 'Extra neurons evolved over generations with zero loops.' },
    { color: '#34d399', label: 'Green / Red Wires', meaning: 'Positive push vs. negative pull connections to steering and pedal.' },
  ],
  '4.6': [
    { color: '#f59e0b', label: 'Timid Parker Warning', meaning: 'Appears when zero speed reward lets the AI park forever to avoid crashes.' },
    { color: '#2dd4bf', label: 'Clip Trust Zone', meaning: 'Safe update window keeping each learning step gentle and stable.' },
    { color: '#34d399', label: 'Progressing Car', meaning: 'Balanced reward motivating safe forward movement.' },
  ],
  '4.7': [
    { color: '#38bdf8', label: 'Atlas · Rule-Based Lane', meaning: 'Equation-based lane scoring and emergency braking track.' },
    { color: '#a78bfa', label: 'Darwin · NEAT Lane', meaning: 'Progress of the evolved loop-free neural graph.' },
    { color: '#f4f7fb', label: 'Echo & Nova Lanes', meaning: 'Side-by-side live comparison with millisecond timing readouts.' },
  ],

  // Module 5: Forensics, Safety & Certification
  '5.1': [
    { color: '#38bdf8', label: 'Sensor Importance Bars', meaning: 'Longer bar means that sensor mattered more for this turn or brake.' },
    { color: '#f43f5e', label: 'Top Driver Influence', meaning: 'Highlights the single biggest input pushing the decision right now.' },
    { color: '#34d399', label: 'Baseline Quiet Inputs', meaning: 'Minor inputs having little effect on the current frame.' },
  ],
  '5.2': [
    { color: '#38bdf8', label: 'Perception & Fusion Blocks', meaning: 'Time spent reading sensors and smoothing tracked objects.' },
    { color: '#a78bfa', label: 'Planning & Control Blocks', meaning: 'Time spent picking a lane and computing wheel angle.' },
    { color: '#f59e0b', label: 'Replay Cursor Line', meaning: 'Marks total delay and blind distance traveled before reacting.' },
  ],
  '5.3': [
    { color: '#38bdf8', label: 'Hazard Category Tiles', meaning: 'Each box groups a distinct failure risk bucket from real runs.' },
    { color: '#f59e0b', label: 'Medium Risk %', meaning: 'Areas needing extra sensor smoothing or margin.' },
    { color: '#f43f5e', label: 'High Priority %', meaning: 'Top failure cause to fix first before scaling up.' },
  ],
  '5.4': [
    { color: '#34d399', label: 'Green Safe Diamond', meaning: 'Certified weather and visibility zone where full automation works.' },
    { color: '#f43f5e', label: 'Red Outside Dot', meaning: 'Extreme rain/fog pushing outside safe limits → triggers shoulder stop.' },
    { color: '#f2f4f8', label: 'Live Condition Marker', meaning: 'Moves as you adjust monsoon intensity and visibility dials.' },
  ],
  '5.5': [
    { color: '#f43f5e', label: '1.0s Critical Line', meaning: 'Vertical danger threshold — fewer crossings left of this line is safer.' },
    { color: '#38bdf8', label: 'Distribution Curve', meaning: 'Cumulative share of test roads below each minimum crash margin.' },
    { color: '#34d399', label: 'Safer Rightward Shift', meaning: 'Higher safety bias shifts the curve away from critical near-misses.' },
  ],
  '5.6': [
    { color: '#f59e0b', label: 'Near-Miss Amber Ticks', meaning: 'Recorded moments where gap dropped under caution limits.' },
    { color: '#f43f5e', label: 'Crash Crimson Ticks', meaning: 'Exact timeline position of an impact event for replay.' },
    { color: '#34d399', label: 'Clean Pass Window', meaning: 'Intervals completed smoothly without safety interventions.' },
  ],
  '5.7': [
    { color: '#34d399', label: 'Active ✓ Subsystem Row', meaning: 'Modules and labs you have already completed on this device.' },
    { color: '#d98a4a', label: 'Start Lab Row', meaning: 'Remaining step to unlock your full Chief Autonomy certificate.' },
    { color: '#38bdf8', label: 'Licence Summary Card', meaning: 'Downloads your real local progress as an image or HTML report.' },
  ],
};

export function getBenchLegend(unitId: string): BenchLegendItem[] {
  return (
    BENCH_LEGENDS[unitId] ?? [
      { color: '#38bdf8', label: 'Live Measurement', meaning: 'Updates smoothly as you drag the controls below.' },
      { color: '#34d399', label: 'Safe Range', meaning: 'Indicates stable, well-margined behavior.' },
      { color: '#f43f5e', label: 'Alert / Limit', meaning: 'Highlights where the system crosses a physical limit.' },
    ]
  );
}
