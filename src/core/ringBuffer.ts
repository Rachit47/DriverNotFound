/**
 * Fixed-capacity Ring Buffer (1,800 frames = 30 seconds at 60 Hz)
 * for Foxglove-style slow-motion telemetry scrubbing & forensic crash replay.
 */
export class RingBuffer<T> {
  readonly capacity: number;
  private buf: (T | undefined)[];
  private head = 0;
  private count = 0;

  constructor(capacity = 1800) {
    this.capacity = Math.max(1, capacity);
    this.buf = new Array<T | undefined>(this.capacity);
  }

  clear(): void {
    this.buf.fill(undefined);
    this.head = 0;
    this.count = 0;
  }

  push(item: T): void {
    this.buf[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) {
      this.count++;
    }
  }

  get size(): number {
    return this.count;
  }

  /** Get item by chronological index [0 .. size-1], where size-1 is most recent. */
  get(index: number): T | undefined {
    if (index < 0 || index >= this.count) return undefined;
    const start = (this.head - this.count + this.capacity) % this.capacity;
    return this.buf[(start + index) % this.capacity];
  }

  latest(): T | undefined {
    if (this.count === 0) return undefined;
    return this.buf[(this.head - 1 + this.capacity) % this.capacity];
  }

  /** Return last N frames chronologically. */
  sliceLast(n: number): T[] {
    const k = Math.min(this.count, Math.max(0, n));
    const out: T[] = [];
    for (let i = this.count - k; i < this.count; i++) {
      const item = this.get(i);
      if (item !== undefined) out.push(item);
    }
    return out;
  }
}
