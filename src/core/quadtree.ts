export interface QTPoint {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface QTRect {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}

function rectContains(r: QTRect, px: number, py: number): boolean {
  return (
    px >= r.x - r.halfW &&
    px <= r.x + r.halfW &&
    py >= r.y - r.halfH &&
    py <= r.y + r.halfH
  );
}

function rectIntersectsCircle(r: QTRect, cx: number, cy: number, radius: number): boolean {
  const nearestX = Math.max(r.x - r.halfW, Math.min(cx, r.x + r.halfW));
  const nearestY = Math.max(r.y - r.halfH, Math.min(cy, r.y + r.halfH));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

function rectIntersectsSegment(
  r: QTRect,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  pad: number
): boolean {
  const minX = r.x - r.halfW - pad;
  const maxX = r.x + r.halfW + pad;
  const minY = r.y - r.halfH - pad;
  const maxY = r.y + r.halfH + pad;

  const dx = x2 - x1;
  const dy = y2 - y1;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-12) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x1) * inv;
    let t2 = (maxX - x1) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-12) {
    if (y1 < minY || y1 > maxY) return false;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - y1) * inv;
    let t2 = (maxY - y1) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax >= tMin && tMax >= 0 && tMin <= 1;
}

/**
 * Spatial Quadtree providing O(log N) radius & ray queries matching brute-force O(N²) identically.
 */
export class Quadtree<T extends QTPoint> {
  readonly bounds: QTRect;
  readonly capacity: number;
  readonly maxDepth: number;
  readonly depth: number;
  items: T[] = [];
  children: [Quadtree<T>, Quadtree<T>, Quadtree<T>, Quadtree<T>] | null = null;
  private maxItemRadius = 0;

  constructor(bounds: QTRect, capacity = 6, maxDepth = 8, depth = 0) {
    this.bounds = bounds;
    this.capacity = capacity;
    this.maxDepth = maxDepth;
    this.depth = depth;
  }

  clear(): void {
    this.items = [];
    this.children = null;
    this.maxItemRadius = 0;
  }

  private subdivide(): void {
    const { x, y, halfW, halfH } = this.bounds;
    const hw = halfW / 2;
    const hh = halfH / 2;
    const nd = this.depth + 1;
    this.children = [
      new Quadtree<T>({ x: x - hw, y: y - hh, halfW: hw, halfH: hh }, this.capacity, this.maxDepth, nd),
      new Quadtree<T>({ x: x + hw, y: y - hh, halfW: hw, halfH: hh }, this.capacity, this.maxDepth, nd),
      new Quadtree<T>({ x: x - hw, y: y + hh, halfW: hw, halfH: hh }, this.capacity, this.maxDepth, nd),
      new Quadtree<T>({ x: x + hw, y: y + hh, halfW: hw, halfH: hh }, this.capacity, this.maxDepth, nd),
    ];
  }

  insert(item: T): boolean {
    if (!rectContains(this.bounds, item.x, item.y)) {
      return false;
    }
    if (item.radius > this.maxItemRadius) {
      this.maxItemRadius = item.radius;
    }
    if (this.children === null) {
      if (this.items.length < this.capacity || this.depth >= this.maxDepth) {
        this.items.push(item);
        return true;
      }
      this.subdivide();
      const existing = this.items;
      this.items = [];
      for (const e of existing) {
        let placed = false;
        for (const c of this.children!) {
          if (c.insert(e)) {
            placed = true;
            break;
          }
        }
        if (!placed) this.items.push(e);
      }
    }
    for (const c of this.children!) {
      if (c.insert(item)) return true;
    }
    this.items.push(item);
    return true;
  }

  /**
   * Exact radius query: returns all items whose center + item.radius intersects circle(cx, cy, radius).
   * Counts visited nodes for educational O(N²) vs O(log N) telemetry.
   */
  queryRadius(
    cx: number,
    cy: number,
    radius: number,
    out: T[] = [],
    stats?: { visited: number }
  ): T[] {
    if (stats) stats.visited++;
    const paddedRadius = radius + this.maxItemRadius;
    if (!rectIntersectsCircle(this.bounds, cx, cy, paddedRadius)) {
      return out;
    }
    for (const item of this.items) {
      const dx = item.x - cx;
      const dy = item.y - cy;
      const rSum = radius + item.radius;
      if (dx * dx + dy * dy <= rSum * rSum) {
        out.push(item);
      }
    }
    if (this.children !== null) {
      for (const c of this.children) {
        c.queryRadius(cx, cy, radius, out, stats);
      }
    }
    return out;
  }

  /**
   * Exact ray-circle closest hit along ray from (ox, oy) at angle with maxDist.
   */
  raycast(
    ox: number,
    oy: number,
    angle: number,
    maxDist: number,
    stats?: { visited: number }
  ): { hit: T | null; dist: number; hx: number; hy: number } {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const x2 = ox + dx * maxDist;
    const y2 = oy + dy * maxDist;
    const candidates: T[] = [];
    this.collectRayCandidates(ox, oy, x2, y2, candidates, stats);

    let bestDist = maxDist;
    let bestHit: T | null = null;
    for (const item of candidates) {
      const fx = ox - item.x;
      const fy = oy - item.y;
      const b = 2 * (fx * dx + fy * dy);
      const c = fx * fx + fy * fy - item.radius * item.radius;
      const disc = b * b - 4 * c;
      if (disc < 0) continue;
      const sqrtD = Math.sqrt(disc);
      let t = (-b - sqrtD) / 2;
      if (t < 0) t = (-b + sqrtD) / 2;
      if (t >= 0 && t < bestDist) {
        bestDist = t;
        bestHit = item;
      }
    }
    return {
      hit: bestHit,
      dist: bestDist,
      hx: ox + dx * bestDist,
      hy: oy + dy * bestDist,
    };
  }

  private collectRayCandidates(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    out: T[],
    stats?: { visited: number }
  ): void {
    if (stats) stats.visited++;
    if (!rectIntersectsSegment(this.bounds, x1, y1, x2, y2, this.maxItemRadius)) {
      return;
    }
    for (const item of this.items) {
      out.push(item);
    }
    if (this.children !== null) {
      for (const c of this.children) {
        c.collectRayCandidates(x1, y1, x2, y2, out, stats);
      }
    }
  }

  /** Export all node rectangles for visual Quadtree rendering. */
  getBoundsList(out: QTRect[] = []): QTRect[] {
    out.push(this.bounds);
    if (this.children !== null) {
      for (const c of this.children) {
        c.getBoundsList(out);
      }
    }
    return out;
  }
}

/** Brute-force reference radius query for invariant testing & speedup comparison. */
export function bruteForceRadius<T extends QTPoint>(
  items: readonly T[],
  cx: number,
  cy: number,
  radius: number
): T[] {
  const out: T[] = [];
  for (const item of items) {
    const dx = item.x - cx;
    const dy = item.y - cy;
    const rSum = radius + item.radius;
    if (dx * dx + dy * dy <= rSum * rSum) out.push(item);
  }
  return out;
}

/** Brute-force reference raycast for invariant testing & speedup comparison. */
export function bruteForceRaycast<T extends QTPoint>(
  items: readonly T[],
  ox: number,
  oy: number,
  angle: number,
  maxDist: number
): { hit: T | null; dist: number; hx: number; hy: number } {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let bestDist = maxDist;
  let bestHit: T | null = null;
  for (const item of items) {
    const fx = ox - item.x;
    const fy = oy - item.y;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - item.radius * item.radius;
    const disc = b * b - 4 * c;
    if (disc < 0) continue;
    const sqrtD = Math.sqrt(disc);
    let t = (-b - sqrtD) / 2;
    if (t < 0) t = (-b + sqrtD) / 2;
    if (t >= 0 && t < bestDist) {
      bestDist = t;
      bestHit = item;
    }
  }
  return {
    hit: bestHit,
    dist: bestDist,
    hx: ox + dx * bestDist,
    hy: oy + dy * bestDist,
  };
}
