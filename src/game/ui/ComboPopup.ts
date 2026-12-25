import type { StreakReached } from '../entities/GameEvents';

const DURATION = 1; // Seconds of play.
const APPEAR_DURATION = 0.12; // Seconds.
const FADE_DURATION = 0.3; // Seconds.
/** Shrinks from this to its normal size as it appears. */
const START_SCALE = 1.8;

/** Announces a kill streak above the player. A longer one replaces the one on screen. */
export class ComboPopup {
  readonly element: HTMLDivElement;
  private timeLeft = 0;

  constructor() {
    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;top:24%;left:50%;display:none;color:#ff9a3d;white-space:nowrap;' +
      'font:italic bold 34px monospace;text-shadow:0 0 4px #000,0 2px 3px #000;' +
      'pointer-events:none;';
  }

  readonly show = ({ streak }: StreakReached): void => {
    this.element.textContent = `${streak}x COMBO!`;
    this.element.style.display = 'block';
    this.timeLeft = DURATION;
    this.draw();
  };

  /** Not a CSS animation, because it must not run out behind the level-up screen. */
  update(dt: number): void {
    if (this.timeLeft === 0) {
      return;
    }
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft === 0) {
      this.element.style.display = 'none';
    } else {
      this.draw();
    }
  }

  private draw(): void {
    const appeared = Math.min(1, (DURATION - this.timeLeft) / APPEAR_DURATION);
    const scale = START_SCALE + (1 - START_SCALE) * appeared;
    this.element.style.transform = `translateX(-50%) scale(${scale})`;
    this.element.style.opacity = `${Math.min(appeared, this.timeLeft / FADE_DURATION)}`;
  }
}
