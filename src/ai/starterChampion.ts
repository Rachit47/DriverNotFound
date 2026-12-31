import { evaluateGenome, type NeatGenome } from './neatEngine.ts';
import { clamp } from '../core/physics.ts';
import type { PolicyDecisionFn } from '../core/simulation.ts';
import { computePerturbationSaliency } from './saliency.ts';

/**
 * Hand-tuned starter acyclic network (NOT evolved by NEAT yet).
 * Kept only as a deterministic starting graph until the learner evolves a real genome
 * in Evolution Lab (or Phase 4 ships a verified offline-evolved genome + generation log).
 */
export const STARTER_NEAT_CHAMPION: NeatGenome = {
  id: 'starter-hand-tuned-v1',
  inputCount: 9,
  outputCount: 2,
  fitness: 0,
  generation: 0,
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
    let stateLabel = genome.generation > 0 ? 'EVOLVED' : 'HAND-TUNED';
    if (ego.frontTtc < 1.15) {
      throttle = -1;
      shieldActive = true;
      stateLabel = 'SHIELD-BRK';
    } else if (Math.abs(steer) > 0.14) {
      stateLabel = steer > 0 ? 'DODGE-R' : 'DODGE-L';
    }
    const saliency = computePerturbationSaliency(features, (x) => {
      const [s, th] = evaluateGenome(genome, x);
      return [clamp(s * 0.42, -0.42, 0.42), clamp(th, -1, 1)];
    });
    return {
      steer,
      throttle,
      stateLabel,
      shieldActive,
      saliency,
      counterfactual: shieldActive
        ? `Safety shield overrode network (TTC ${ego.frontTtc.toFixed(2)} s).`
        : genome.generation > 0
          ? `Evolved network (${genome.nodes.length} nodes · gen ${genome.generation}) steered ${(steer * 57.3).toFixed(1)}°.`
          : `Hand-tuned starter graph (NOT evolved yet) steered ${(steer * 57.3).toFixed(1)}°.`,
    };
  };
}
