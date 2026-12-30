import { clamp } from '../core/physics.ts';
import type { Mulberry32 } from '../core/prng.ts';

export type NodeKind = 'input' | 'hidden' | 'output';
export type ActivationKind = 'tanh' | 'relu' | 'sigmoid';

export interface NeatNode {
  id: number;
  kind: NodeKind;
  layer: number; // topological hint for rendering (0=input, 1=output, 0..1 hidden)
  bias: number;
  activation: ActivationKind;
}

export interface NeatConnection {
  innovation: number;
  from: number;
  to: number;
  weight: number;
  enabled: boolean;
}

export interface NeatGenome {
  id: string;
  inputCount: number;
  outputCount: number;
  nodes: NeatNode[];
  connections: NeatConnection[];
  fitness: number;
  generation: number;
}

export interface InnovationCounter {
  next: number;
  map: Map<string, number>;
}

export function createInnovationCounter(): InnovationCounter {
  return { next: 1, map: new Map() };
}

function getInnovation(counter: InnovationCounter, from: number, to: number): number {
  const key = `${from}->${to}`;
  const existing = counter.map.get(key);
  if (existing !== undefined) return existing;
  const id = counter.next++;
  counter.map.set(key, id);
  return id;
}

export function cloneGenome(g: NeatGenome): NeatGenome {
  return {
    id: g.id,
    inputCount: g.inputCount,
    outputCount: g.outputCount,
    nodes: g.nodes.map((n) => ({ ...n })),
    connections: g.connections.map((c) => ({ ...c })),
    fitness: g.fitness,
    generation: g.generation,
  };
}

/**
 * Create a minimal fully-connected input -> output DAG genome.
 */
export function createMinimalGenome(
  inputCount: number,
  outputCount: number,
  rng: Mulberry32,
  counter: InnovationCounter,
  id = 'g-0'
): NeatGenome {
  const nodes: NeatNode[] = [];
  for (let i = 0; i < inputCount; i++) {
    nodes.push({ id: i, kind: 'input', layer: 0, bias: 0, activation: 'tanh' });
  }
  for (let o = 0; o < outputCount; o++) {
    nodes.push({
      id: inputCount + o,
      kind: 'output',
      layer: 1,
      bias: rng.range(-0.2, 0.2),
      activation: 'tanh',
    });
  }
  const connections: NeatConnection[] = [];
  for (let i = 0; i < inputCount; i++) {
    for (let o = 0; o < outputCount; o++) {
      connections.push({
        innovation: getInnovation(counter, i, inputCount + o),
        from: i,
        to: inputCount + o,
        weight: rng.range(-0.85, 0.85),
        enabled: true,
      });
    }
  }
  return {
    id,
    inputCount,
    outputCount,
    nodes,
    connections,
    fitness: 0,
    generation: 0,
  };
}

/**
 * Strict DFS cycle detector — returns true if genome contains ANY directed cycle
 * among all connections (enabled or disabled).
 */
export function hasDirectedCycle(genome: NeatGenome): boolean {
  const adj = new Map<number, number[]>();
  for (const n of genome.nodes) adj.set(n.id, []);
  for (const c of genome.connections) {
    if (!adj.has(c.from)) adj.set(c.from, []);
    adj.get(c.from)!.push(c.to);
  }
  const state = new Map<number, number>(); // 0=unvisited, 1=visiting, 2=done

  const dfs = (u: number): boolean => {
    state.set(u, 1);
    const nbrs = adj.get(u) ?? [];
    for (const v of nbrs) {
      const s = state.get(v) ?? 0;
      if (s === 1) return true;
      if (s === 0 && dfs(v)) return true;
    }
    state.set(u, 2);
    return false;
  };

  for (const n of genome.nodes) {
    if ((state.get(n.id) ?? 0) === 0) {
      if (dfs(n.id)) return true;
    }
  }
  return false;
}

/** Returns true if there is a directed path from `start` to `target`. */
function canReach(genome: NeatGenome, start: number, target: number): boolean {
  if (start === target) return true;
  const visited = new Set<number>();
  const stack = [start];
  while (stack.length > 0) {
    const u = stack.pop()!;
    if (visited.has(u)) continue;
    visited.add(u);
    for (const c of genome.connections) {
      if (c.from === u) {
        if (c.to === target) return true;
        if (!visited.has(c.to)) stack.push(c.to);
      }
    }
  }
  return false;
}

function activate(kind: ActivationKind, x: number): number {
  if (kind === 'relu') return x > 0 ? x : 0;
  if (kind === 'sigmoid') return 1 / (1 + Math.exp(-clamp(x, -12, 12)));
  return Math.tanh(clamp(x, -10, 10));
}

/** Topological evaluation of a DAG NEAT genome. */
export function evaluateGenome(genome: NeatGenome, inputs: ArrayLike<number>): number[] {
  const val = new Map<number, number>();
  const incoming = new Map<number, NeatConnection[]>();
  const indeg = new Map<number, number>();

  for (const n of genome.nodes) {
    incoming.set(n.id, []);
    indeg.set(n.id, 0);
  }
  for (let i = 0; i < genome.inputCount; i++) {
    val.set(i, inputs[i] ?? 0);
  }
  for (const c of genome.connections) {
    if (!c.enabled) continue;
    if (!incoming.has(c.to)) continue;
    incoming.get(c.to)!.push(c);
    indeg.set(c.to, (indeg.get(c.to) ?? 0) + 1);
  }

  // Kahn's topological sort
  const queue: number[] = [];
  for (const n of genome.nodes) {
    if ((indeg.get(n.id) ?? 0) === 0) queue.push(n.id);
  }
  const order: number[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    order.push(u);
    for (const c of genome.connections) {
      if (!c.enabled || c.from !== u) continue;
      const nd = (indeg.get(c.to) ?? 0) - 1;
      indeg.set(c.to, nd);
      if (nd === 0) queue.push(c.to);
    }
  }

  const nodeMap = new Map<number, NeatNode>();
  for (const n of genome.nodes) nodeMap.set(n.id, n);

  for (const nid of order) {
    const n = nodeMap.get(nid);
    if (!n || n.kind === 'input') continue;
    let sum = n.bias;
    for (const c of incoming.get(nid) ?? []) {
      sum += (val.get(c.from) ?? 0) * c.weight;
    }
    val.set(nid, activate(n.activation, sum));
  }

  const out: number[] = [];
  for (let o = 0; o < genome.outputCount; o++) {
    out.push(val.get(genome.inputCount + o) ?? 0);
  }
  return out;
}

/** Mutate: perturb weights & biases. */
export function mutateWeights(genome: NeatGenome, rng: Mulberry32, rate = 0.8, strength = 0.28): void {
  for (const c of genome.connections) {
    if (rng.chance(rate)) {
      if (rng.chance(0.08)) {
        c.weight = rng.range(-1.6, 1.6);
      } else {
        c.weight = clamp(c.weight + rng.gaussian(0, strength), -3.5, 3.5);
      }
    }
  }
  for (const n of genome.nodes) {
    if (n.kind !== 'input' && rng.chance(rate * 0.5)) {
      n.bias = clamp(n.bias + rng.gaussian(0, strength * 0.6), -2.5, 2.5);
    }
  }
}

/** Mutate: add a cycle-free directed connection (strictly guarded by DFS reachability). */
export function mutateAddConnection(
  genome: NeatGenome,
  rng: Mulberry32,
  counter: InnovationCounter
): boolean {
  const existing = new Set(genome.connections.map((c) => `${c.from}->${c.to}`));
  for (let attempt = 0; attempt < 24; attempt++) {
    const fromNode = rng.pick(genome.nodes);
    const toNode = rng.pick(genome.nodes);
    if (fromNode.id === toNode.id) continue;
    if (toNode.kind === 'input' || fromNode.kind === 'output') continue;
    const key = `${fromNode.id}->${toNode.id}`;
    if (existing.has(key)) continue;
    // Cycle guard: adding from->to creates a cycle iff to can already reach from
    if (canReach(genome, toNode.id, fromNode.id)) continue;
    genome.connections.push({
      innovation: getInnovation(counter, fromNode.id, toNode.id),
      from: fromNode.id,
      to: toNode.id,
      weight: rng.range(-1.0, 1.0),
      enabled: true,
    });
    return true;
  }
  return false;
}

/** Mutate: split an enabled connection by inserting a new hidden node (preserves acyclicity). */
export function mutateAddNode(
  genome: NeatGenome,
  rng: Mulberry32,
  counter: InnovationCounter
): boolean {
  const enabled = genome.connections.filter((c) => c.enabled);
  if (enabled.length === 0) return false;
  const conn = rng.pick(enabled);
  const fromNode = genome.nodes.find((n) => n.id === conn.from);
  const toNode = genome.nodes.find((n) => n.id === conn.to);
  if (!fromNode || !toNode) return false;

  conn.enabled = false;
  const newId = genome.nodes.reduce((m, n) => Math.max(m, n.id), -1) + 1;
  const newNode: NeatNode = {
    id: newId,
    kind: 'hidden',
    layer: clamp((fromNode.layer + toNode.layer) * 0.5, 0.15, 0.85),
    bias: 0,
    activation: 'tanh',
  };
  genome.nodes.push(newNode);
  genome.connections.push({
    innovation: getInnovation(counter, conn.from, newId),
    from: conn.from,
    to: newId,
    weight: 1.0,
    enabled: true,
  });
  genome.connections.push({
    innovation: getInnovation(counter, newId, conn.to),
    from: newId,
    to: conn.to,
    weight: conn.weight,
    enabled: true,
  });
  return true;
}

/** Compute NEAT compatibility distance for speciation. */
export function compatibilityDistance(a: NeatGenome, b: NeatGenome, c1 = 1.0, c3 = 0.4): number {
  const mapA = new Map(a.connections.map((c) => [c.innovation, c]));
  const mapB = new Map(b.connections.map((c) => [c.innovation, c]));
  const keys = new Set([...mapA.keys(), ...mapB.keys()]);
  let disjoint = 0;
  let matching = 0;
  let wDiff = 0;
  for (const k of keys) {
    const ca = mapA.get(k);
    const cb = mapB.get(k);
    if (ca && cb) {
      matching++;
      wDiff += Math.abs(ca.weight - cb.weight);
    } else {
      disjoint++;
    }
  }
  const n = Math.max(1, Math.max(a.connections.length, b.connections.length));
  return (c1 * disjoint) / n + c3 * (matching > 0 ? wDiff / matching : 0);
}

/** Cycle-safe crossover between fitter parent A and parent B. */
export function crossoverGenomes(a: NeatGenome, b: NeatGenome, rng: Mulberry32, id: string): NeatGenome {
  const fitter = a.fitness >= b.fitness ? a : b;
  const other = a.fitness >= b.fitness ? b : a;
  const child = cloneGenome(fitter);
  child.id = id;
  child.fitness = 0;
  const otherMap = new Map(other.connections.map((c) => [c.innovation, c]));
  for (const c of child.connections) {
    const oc = otherMap.get(c.innovation);
    if (oc && rng.chance(0.5)) {
      c.weight = oc.weight;
      c.enabled = c.enabled || oc.enabled ? rng.chance(0.85) : false;
    }
  }
  return child;
}

// ==================== Genuine Species-Based NEAT Reproduction ====================

export interface SpeciesMemberSummary {
  speciesId: number;
  size: number;
  bestFitness: number;
  avgAdjustedFitness: number;
  stagnantGens: number;
}

export interface NeatSpecies {
  id: number;
  representative: NeatGenome;
  members: NeatGenome[];
  bestFitness: number;
  stagnantGens: number;
  avgAdjustedFitness: number;
}

/**
 * Speciation manager implementing:
 * - Compatibility-distance assignment with gentle adaptive threshold targeting
 * - Explicit fitness sharing (f'_i = f_i / |S|)
 * - Per-species stagnation tracking (protects overall champion species)
 * - Offspring quotas proportional to mean adjusted fitness
 * - Species elitism for size >= 3 + intra-species crossover & DFS-guarded mutation
 */
export class NeatSpeciator {
  species: NeatSpecies[] = [];
  deltaThreshold: number;
  private nextSpeciesId = 1;
  private readonly targetSpecies: number;
  private readonly maxStagnantGens: number;

  constructor(deltaThreshold = 1.15, targetSpecies = 4, maxStagnantGens = 8) {
    this.deltaThreshold = deltaThreshold;
    this.targetSpecies = targetSpecies;
    this.maxStagnantGens = maxStagnantGens;
  }

  speciate(population: NeatGenome[]): SpeciesMemberSummary[] {
    for (const s of this.species) s.members = [];

    for (const g of population) {
      let placed = false;
      for (const s of this.species) {
        if (compatibilityDistance(g, s.representative) <= this.deltaThreshold) {
          s.members.push(g);
          placed = true;
          break;
        }
      }
      if (!placed) {
        this.species.push({
          id: this.nextSpeciesId++,
          representative: cloneGenome(g),
          members: [g],
          bestFitness: g.fitness,
          stagnantGens: 0,
          avgAdjustedFitness: 0,
        });
      }
    }

    // Remove empty species and update fitness sharing & stagnation
    this.species = this.species.filter((s) => s.members.length > 0);
    for (const s of this.species) {
      s.members.sort((a, b) => b.fitness - a.fitness);
      const genBest = s.members[0].fitness;
      if (genBest > s.bestFitness + 0.01) {
        s.bestFitness = genBest;
        s.stagnantGens = 0;
      } else {
        s.stagnantGens += 1;
      }
      s.representative = cloneGenome(s.members[0]);
      // Shift fitness positive for proportional quota math without mutating raw genome.fitness
      const size = s.members.length;
      const adjustedSum = s.members.reduce((acc, m) => acc + Math.max(0.01, m.fitness + 150) / size, 0);
      s.avgAdjustedFitness = adjustedSum / size;
    }

    // Gently adapt compatibility threshold to keep healthy species diversity
    if (this.species.length < this.targetSpecies) {
      this.deltaThreshold = Math.max(0.45, this.deltaThreshold - 0.08);
    } else if (this.species.length > this.targetSpecies + 2) {
      this.deltaThreshold = Math.min(3.2, this.deltaThreshold + 0.08);
    }

    return this.species.map((s) => ({
      speciesId: s.id,
      size: s.members.length,
      bestFitness: Number(s.bestFitness.toFixed(2)),
      avgAdjustedFitness: Number(s.avgAdjustedFitness.toFixed(2)),
      stagnantGens: s.stagnantGens,
    }));
  }

  reproduce(
    population: NeatGenome[],
    popSize: number,
    gen: number,
    rng: Mulberry32,
    counter: InnovationCounter
  ): NeatGenome[] {
    const overallBest = [...population].sort((a, b) => b.fitness - a.fitness)[0];
    // Retire stale species while strictly protecting the overall champion's species
    const activeSpecies = this.species.filter(
      (s) => s.stagnantGens < this.maxStagnantGens || s.members.some((m) => m.id === overallBest.id)
    );
    const pool = activeSpecies.length > 0 ? activeSpecies : this.species;
    this.species = pool;

    const totalAvgAdj = pool.reduce((acc, s) => acc + Math.max(0.01, s.avgAdjustedFitness * s.members.length), 0) || 1;
    const nextPop: NeatGenome[] = [];

    // Guaranteed global champion elite
    nextPop.push(cloneGenome(overallBest));

    for (const s of pool) {
      const share = Math.max(0.01, s.avgAdjustedFitness * s.members.length) / totalAvgAdj;
      const quota = Math.max(1, Math.round(share * popSize));
      const parents = s.members.slice(0, Math.max(1, Math.ceil(s.members.length * 0.55)));

      // Species elitism when size >= 3
      if (s.members.length >= 3 && nextPop.length < popSize && s.members[0].id !== overallBest.id) {
        nextPop.push(cloneGenome(s.members[0]));
      }

      for (let i = 0; i < quota && nextPop.length < popSize; i++) {
        const p1 = rng.pick(parents);
        const p2 = rng.pick(parents);
        const child = crossoverGenomes(p1, p2, rng, `g-${gen}-${nextPop.length}`);
        mutateWeights(child, rng, 0.82, 0.32);
        if (rng.chance(0.28)) mutateAddConnection(child, rng, counter);
        if (rng.chance(0.18)) mutateAddNode(child, rng, counter);
        child.generation = gen;
        nextPop.push(child);
      }
    }

    // Fill any rounding deficit from overall top performers
    const sorted = [...population].sort((a, b) => b.fitness - a.fitness);
    while (nextPop.length < popSize) {
      const p1 = sorted[rng.int(0, Math.min(sorted.length - 1, 3))];
      const p2 = sorted[rng.int(0, Math.min(sorted.length - 1, 5))];
      const child = crossoverGenomes(p1, p2, rng, `g-${gen}-${nextPop.length}`);
      mutateWeights(child, rng, 0.82, 0.32);
      if (rng.chance(0.25)) mutateAddConnection(child, rng, counter);
      if (rng.chance(0.14)) mutateAddNode(child, rng, counter);
      child.generation = gen;
      nextPop.push(child);
    }

    return nextPop.slice(0, popSize);
  }
}
