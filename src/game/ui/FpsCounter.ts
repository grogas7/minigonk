import { createElement } from './createElement';
import './hud.css';

const REFRESH_INTERVAL = 0.5; // Seconds.
const SMOOTHING = 0.1;

export class FpsCounter {
  private readonly element = createElement('div', 'fps', '-- FPS');
  private smoothedDt = 0;
  private elapsed = 0;

  constructor() {
    document.body.append(this.element);
  }

  dispose(): void {
    this.element.remove();
  }

  /** Measures the real frames, not the slow motion of the game. */
  update(_dt: number, realDt: number): void {
    if (realDt <= 0) {
      return;
    }
    // Smoothing frame time instead of FPS keeps very short frames from skewing it.
    this.smoothedDt =
      this.smoothedDt === 0 ? realDt : this.smoothedDt + (realDt - this.smoothedDt) * SMOOTHING;

    this.elapsed += realDt;
    if (this.elapsed >= REFRESH_INTERVAL) {
      this.elapsed = 0;
      this.element.textContent = `${Math.round(1 / this.smoothedDt)} FPS`;
    }
  }
}
