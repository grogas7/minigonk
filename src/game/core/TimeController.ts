/**
 * Turns real time into the time of the game, which slows down for a moment to give an event
 * more weight. One slow motion runs at a time: the strongest wins, and nothing is queued.
 */
export class TimeController {
  private scale = 1;
  /** Real seconds until the game is back at full speed. */
  private timeLeft = 0;
  /** Real seconds until a slow motion with a cooldown can start again. */
  private hitStopCooldown = 0;

  /** Factor on the speed of the game; 1 is normal. */
  get timeScale(): number {
    return this.scale;
  }

  /**
   * Slows the game down to `factor` for `duration` seconds of real time. Of two equally strong
   * ones, the one that ends later wins. With a `cooldown`, in seconds from its start, it is
   * dropped while an earlier cooldown runs, so that rapid hits do not slow the game for good.
   */
  slowmo(factor: number, duration: number, cooldown = 0): void {
    if (cooldown > 0 && this.hitStopCooldown > 0) {
      return;
    }
    if (factor > this.scale || (factor === this.scale && duration <= this.timeLeft)) {
      return;
    }
    this.scale = factor;
    this.timeLeft = duration;
    // One without a cooldown leaves the running one alone.
    this.hitStopCooldown = Math.max(this.hitStopCooldown, cooldown);
  }

  /** Lets `realDt` seconds pass and returns how much of it the game gets. */
  advance(realDt: number): number {
    // Split within the frame, or slow motions shorter than a few frames would depend on the
    // frame rate.
    const slowed = Math.min(realDt, this.timeLeft);
    const dt = slowed * this.scale + (realDt - slowed);
    this.timeLeft -= slowed;
    this.hitStopCooldown = Math.max(0, this.hitStopCooldown - realDt);
    if (this.timeLeft === 0) {
      this.scale = 1;
    }
    return dt;
  }

  reset(): void {
    this.scale = 1;
    this.timeLeft = 0;
    this.hitStopCooldown = 0;
  }
}
