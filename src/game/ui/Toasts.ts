import type { IconId } from '../data/icons';
import { createElement } from './createElement';
import { createIconBox } from './createIcon';
import { toCssColor } from './toCssColor';

const DURATION = 3; // Seconds of play.
const FADE_DURATION = 0.4; // Seconds.
/** More of them would cover the player. The oldest one makes way for a new one. */
const MAX_TOASTS = 3;

export type ToastContent = {
  readonly icon: IconId;
  readonly title: string;
  readonly description: string;
  readonly color: number;
};

type Toast = { readonly element: HTMLDivElement; timeLeft: number };

/** Short messages below the timer, the newest one at the bottom. */
export class Toasts {
  readonly element = createElement('div', 'toasts');
  private readonly toasts: Toast[] = [];

  show({ icon, title, description, color }: ToastContent): void {
    const element = createElement(
      'div',
      'toast',
      createIconBox(icon),
      createElement(
        'div',
        '',
        createElement('div', 'toast__title', title),
        createElement('div', 'toast__description', description),
      ),
    );
    element.style.setProperty('--accent', toCssColor(color));
    this.element.append(element);
    this.toasts.push({ element, timeLeft: DURATION });
    if (this.toasts.length > MAX_TOASTS) {
      this.toasts.shift()?.element.remove();
    }
  }

  /** Not browser timers, because a message must not run out behind the level-up screen. */
  update(dt: number): void {
    for (const toast of this.toasts) {
      toast.timeLeft -= dt;
      if (toast.timeLeft < FADE_DURATION) {
        toast.element.style.opacity = `${Math.max(0, toast.timeLeft / FADE_DURATION)}`;
      }
    }
    // All of them last equally long, so the first one is always the oldest.
    while (this.toasts[0] && this.toasts[0].timeLeft <= 0) {
      this.toasts.shift()?.element.remove();
    }
  }
}
