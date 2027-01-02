/**
 * Online guest: a short history of the local fighter's predicted x per tick.
 * A host snapshot shows where the host had the guest about one round trip ago,
 * so it is compared with the prediction from that moment (not with the live
 * position, which is ahead by the latency while moving).
 */
const CAPACITY = 180; // 3s of 60Hz ticks

export class PredictionHistory {
  private readonly times = new Float64Array(CAPACITY);
  private readonly xs = new Float64Array(CAPACITY);
  /** Index the next sample is written to */
  private head = 0;
  private count = 0;

  public clear(): void {
    this.head = 0;
    this.count = 0;
  }

  /** Samples come in time order: one stamped before the newest (clock jitter) counts as taken with it */
  public record(timeMs: number, x: number): void {
    const newest = this.count > 0 ? this.times[(this.head - 1 + CAPACITY) % CAPACITY] : timeMs;
    this.times[this.head] = Math.max(timeMs, newest);
    this.xs[this.head] = x;
    this.head = (this.head + 1) % CAPACITY;
    if (this.count < CAPACITY) this.count += 1;
  }

  /** A correction was applied to the live position: the history was off by it too */
  public shift(dx: number): void {
    for (let i = 0; i < this.count; i++) {
      this.xs[(this.head - 1 - i + CAPACITY) % CAPACITY] += dx;
    }
  }

  /** Predicted x at `timeMs` (linear between ticks; clamped to the ends; NaN if empty) */
  public sampleAt(timeMs: number): number {
    if (this.count === 0) return Number.NaN;
    let newer = (this.head - 1 + CAPACITY) % CAPACITY;
    if (timeMs >= this.times[newer]) return this.xs[newer];
    for (let i = 1; i < this.count; i++) {
      const older = (this.head - 1 - i + CAPACITY) % CAPACITY;
      const t0 = this.times[older];
      if (timeMs >= t0) {
        const t1 = this.times[newer];
        const k = t1 > t0 ? (timeMs - t0) / (t1 - t0) : 1;
        return this.xs[older] + (this.xs[newer] - this.xs[older]) * k;
      }
      newer = older;
    }
    return this.xs[newer];
  }
}
