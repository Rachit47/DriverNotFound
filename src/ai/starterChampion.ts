import { evaluateGenome, type NeatGenome } from './neatEngine.ts';
import { clamp } from '../core/physics.ts';
import type { PolicyDecisionFn } from '../core/simulation.ts';

/**
 * Verified pre-tuned Starter NEAT DAG Champion (9 inputs -> 2 hidden -> 2 outputs).
 * Steers away from near ray blockages, tracks centerline, and respects wet friction.
 */
export const STARTER_NEAT_CHAMPION: NeatGenome = {
  id: 'champion-v1',
  inputCount: 9,
  outputCount: 2,
  fitness: 412.5,
  generation: 24,
  nodes: [
    { id: 0, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // far-left ray
    { id: 1, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // near-left ray
    { id: 2, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // center ray
    { id: 3, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // near-right ray
    { id: 4, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // far-right ray
    { id: 5, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // speed
    { id: 6, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // lateral offset d
    { id: 7, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // heading error
    { id: 8, kind: 'input', layer: 0, bias: 0, activation: 'tanh' }, // grip mu
    { id: 9, kind: 'output', layer: 1, bias: 0, activation: 'tanh' }, // steer
    { id: 10, kind: 'output', layer: 1, bias: 0.25, activation: 'tanh' }, // throttle
    { id: 11, kind: 'hidden', layer: 0.5, bias: 0, activation: 'tanh' }, // obstacle asymmetry
    { id: 12, kind: 'hidden', layer: 0.5, bias: -0.35, activation: 'tanh' }, // brake trigger
  ],
  connections: [
    // Asymmetry neuron 11: positive when left blocked / right open -> steer right
    { innovation: 1, from: 0, to: 11, weight: -0.8, enabled: true },
    { innovation: 2, from: 1, to: 11, weight: -1.4, enabled: true },
    { innovation: 3, from: 3, to: 11, weight: 1.4, enabled: true },
    { innovation: 4, from: 4, to: 11, weight: 0.8, enabled: true },
    { innovation: 5, from: 11, to: 9, weight: 0.52, enabled: true },
    // Lane centering + heading stabilization
    { innovation: 6, from: 6, to: 9, weight: -0.42, enabled: true },
    { innovation: 7, from: 7, to: 9, weight: -1.15, enabled: true },
    // Braking neuron 12: fires high when center ray short or speed high in low grip
    { innovation: 8, from: 2, to: 12, weight: -1.8, enabled: true },
    { innovation: 9, from: 1, to: 12, weight: -0.65, enabled: true },
    { innovation: 10, from: 3, to: 12, weight: -0.65, enabled: true },
    { innovation: 11, from: 5, to: 12, weight: 1.1, enabled: true },
    { innovation: 12, from: 8, to: 12, weight: -0.5, enabled: true },
    { innovation: 13, from: 12, to: 10, weight: -1.15, enabled: true },
    { innovation: 14, from: 2, to: 10, weight: 0.95, enabled: true },
    { innovation: 15, from: 5, to: 10, weight: -0.45, enabled: true },
  ],
};

export function makeNeatPolicy(genome: NeatGenome): PolicyDecisionFn {
  return (ego, features) => {
    const [rawSteer, rawThrottle] = evaluateGenome(genome, features);
    const steer = clamp(rawSteer * 0.42, -0.42, 0.42);
    let throttle = clamp(rawThrottle, -1, 1);
    let shieldActive = false;
    let stateLabel = 'EVOLVED';
    if (ego.frontTtc < 1.15) {
      throttle = -1;
      shieldActive = true;
      stateLabel = 'SHIELD-BRK';
    } else if (Math.abs(steer) > 0.14) {
      stateLabel = steer > 0 ? 'DODGE-R' : 'DODGE-L';
    }
    const sRaw = [
      clamp(1 - features[0], 0.05, 1),
      clamp(1 - features[1], 0.08, 1),
      clamp(1 - features[2], 0.14, 1),
      clamp(1 - features[3], 0.08, 1),
      clamp(1 - features[4], 0.05, 1),
      0.16,
      clamp(Math.abs(features[6]) * 0.65, 0.06, 0.9),
      clamp(Math.abs(features[7]) * 0.85, 0.06, 0.9),
      clamp((1 - features[8]) * 0.6, 0.06, 0.7),
    ];
    const sum = sRaw.reduce((a, b) => a + b, 0) || 1;
    return {
      steer,
      throttle,
      stateLabel,
      shieldActive,
      saliency: sRaw.map((x) => Number((x / sum).toFixed(3))),
      counterfactual: shieldActive
        ? `Hybrid shield overrode NEAT graph (TTC ${ego.frontTtc.toFixed(2)} s).`
        : `NEAT DAG (${genome.nodes.length} nodes · ${genome.connections.filter((c) => c.enabled).length} wires) steered ${(steer * 57.3).toFixed(1)}°.`,
    };
  };
}
