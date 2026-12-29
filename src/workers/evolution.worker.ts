import {
  cloneGenome,
  compatibilityDistance,
  createInnovationCounter,
  createMinimalGenome,
  crossoverGenomes,
  mutateAddConnection,
  mutateAddNode,
  mutateWeights,
  type NeatGenome,
} from '../ai/neatEngine.ts';
import { makeNeatPolicy } from '../ai/starterChampion.ts';
import { Mulberry32 } from '../core/prng.ts';
import { CORRIDORS } from '../core/roadSpline.ts';
import { HighwaySimulation } from '../core/simulation.ts';
import type { CorridorId, WeatherId } from '../core/types.ts';

interface EvolveRequest {
  type: 'start';
  seed: number;
  generations: number;
  popSize: number;
  corridorId: CorridorId;
  weather: WeatherId;
  dynamicSeed?: boolean;
}

/** Group population honestly by NEAT compatibility distance threshold. */
function countSpecies(pop: readonly NeatGenome[], threshold = 1.15): number {
  const reps: NeatGenome[] = [];
  for (const g of pop) {
    let matched = false;
    for (const r of reps) {
      if (compatibilityDistance(g, r) < threshold) {
        matched = true;
        break;
      }
    }
    if (!matched) reps.push(g);
  }
  return Math.max(1, reps.length);
}

function evaluateGenomeFitness(genome: NeatGenome, seed: number, corridorId: CorridorId, weather: WeatherId): number {
  const corridor = CORRIDORS[corridorId];
  const sim = new HighwaySimulation(
    {
      seed,
      corridorId,
      weather,
      mode: 'benchmark',
      targetSpeedKmh: 72,
      durationMeters: 300,
      trafficCount: 10,
      laneCount: corridor.lanes,
      laneWidth: corridor.laneWidth,
      chaosRate: 0.28,
      sensorNoiseStd: weather === 'fog' ? 0.55 : 0.14,
      sensorDropoutRate: weather === 'fog' ? 0.1 : 0.02,
      latencyTicks: 3,
      activePolicies: ['neat'],
    },
    { neat: makeNeatPolicy(genome) }
  );
  // Up to 750 fixed physics steps (~12.5 s virtual highway)
  for (let t = 0; t < 750 && !sim.isFinished; t++) {
    sim.step();
  }
  const ego = sim.egos[0];
  return Number((ego.s + ego.score * 0.25 + (ego.finished ? 120 : 0) - (ego.crashed ? 85 : 0)).toFixed(2));
}

self.onmessage = (ev: MessageEvent<EvolveRequest>) => {
  const msg = ev.data;
  if (msg.type !== 'start') return;

  const rng = new Mulberry32(msg.seed);
  const counter = createInnovationCounter();
  const popSize = Math.max(8, Math.min(40, msg.popSize));
  const generations = Math.max(1, Math.min(60, msg.generations));

  let pop: NeatGenome[] = [];
  for (let i = 0; i < popSize; i++) {
    const g = createMinimalGenome(9, 2, rng, counter, `g-0-${i}`);
    mutateWeights(g, rng, 0.9, 0.55);
    pop.push(g);
  }

  // Save an untrained Generation-0 sample for side-by-side comparison
  const gen0SampleGenome = cloneGenome(pop[0]);
  gen0SampleGenome.generation = 0;

  let bestEver: NeatGenome = cloneGenome(pop[0]);

  for (let gen = 1; gen <= generations; gen++) {
    const genSeed = msg.dynamicSeed === false ? msg.seed : msg.seed + gen * 19;
    let sumFit = 0;
    for (const g of pop) {
      g.fitness = evaluateGenomeFitness(g, genSeed, msg.corridorId, msg.weather);
      g.generation = gen;
      sumFit += g.fitness;
    }
    pop.sort((a, b) => b.fitness - a.fitness);
    if (pop[0].fitness >= bestEver.fitness || gen === 1) {
      bestEver = cloneGenome(pop[0]);
    }

    const meanFitness = Number((sumFit / pop.length).toFixed(2));
    const speciesCount = countSpecies(pop);
    const championHiddenNodes = bestEver.nodes.filter((n) => n.kind === 'hidden').length;
    const championEnabledConns = bestEver.connections.filter((c) => c.enabled).length;

    self.postMessage({
      type: 'generation',
      generation: gen,
      totalGenerations: generations,
      bestFitness: pop[0].fitness,
      meanFitness,
      avgFitness: meanFitness,
      speciesCount,
      championHiddenNodes,
      championEnabledConns,
      gen0SampleGenome: gen === 1 ? cloneGenome(gen0SampleGenome) : undefined,
      champion: cloneGenome(bestEver),
    });

    // Next generation with elitism + cycle-safe mutations
    const elites = Math.max(2, Math.floor(popSize * 0.25));
    const nextPop: NeatGenome[] = [];
    for (let i = 0; i < elites; i++) {
      nextPop.push(cloneGenome(pop[i]));
    }
    while (nextPop.length < popSize) {
      const p1 = pop[rng.int(0, Math.min(pop.length - 1, elites + 2))];
      const p2 = pop[rng.int(0, Math.min(pop.length - 1, elites + 3))];
      const child = crossoverGenomes(p1, p2, rng, `g-${gen}-${nextPop.length}`);
      mutateWeights(child, rng, 0.82, 0.34);
      if (rng.chance(0.28)) mutateAddConnection(child, rng, counter);
      if (rng.chance(0.18)) mutateAddNode(child, rng, counter);
      nextPop.push(child);
    }
    pop = nextPop;
  }

  self.postMessage({
    type: 'done',
    champion: cloneGenome(bestEver),
    gen0SampleGenome: cloneGenome(gen0SampleGenome),
  });
};
