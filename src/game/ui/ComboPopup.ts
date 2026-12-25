import type { StreakReached } from '../entities/GameEvents';
import { createElement } from './createElement';

const DURATION = 1; // Seconds of play.
const APPEAR_DURATION = 0.12; // Seconds.
const FADE_DURATION = 0.3; // Seconds.
/** Shrinks from this to its normal size as it appears. */
const START_SCALE = 1.8;

/** Announces a kill streak above the player. A longer one replaces the one on screen. */
export class ComboPopup {
  readonly element = createElement('div', 'combo');
  private timeLeft = 0;

  constructor() {
    this.element.hidden = true;
  }

  readonly show = ({ streak }: StreakReached): void => {
    this.element.textContent = `${streak}x COMBO!`;
    this.element.hidden = false;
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
      this.element.hidden = true;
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
