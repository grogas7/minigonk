import { toCssColor } from './toCssColor';

const DURATION = 3; // Seconds of play.
const FADE_DURATION = 0.4; // Seconds.

export type ToastContent = {
  readonly icon: string;
  readonly title: string;
  readonly description: string;
  readonly color: number;
};

type Toast = { readonly element: HTMLDivElement; timeLeft: number };

/** Short messages below the timer, the newest one at the bottom. */
export class Toasts {
  readonly element: HTMLDivElement;
  private readonly toasts: Toast[] = [];

  constructor() {
    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;top:56px;left:50%;transform:translateX(-50%);display:flex;' +
      'flex-direction:column;align-items:center;gap:8px;pointer-events:none;';
  }

  show({ icon, title, description, color }: ToastContent): void {
    const element = document.createElement('div');
    element.style.cssText =
      'display:flex;align-items:center;gap:12px;padding:8px 16px;color:#fff;' +
      'background:rgba(0,0,0,0.7);border-radius:8px;font:12px monospace;white-space:nowrap;' +
      `border:2px solid ${toCssColor(color)};`;

    const iconLabel = document.createElement('span');
    iconLabel.textContent = icon;
    iconLabel.style.cssText = 'font-size:26px;';

    const titleLabel = document.createElement('div');
    titleLabel.textContent = title;
    titleLabel.style.cssText = 'font-size:16px;font-weight:bold;';

    const descriptionLabel = document.createElement('div');
    descriptionLabel.textContent = description;

    const text = document.createElement('div');
    text.append(titleLabel, descriptionLabel);
    element.append(iconLabel, text);
    this.element.append(element);
    this.toasts.push({ element, timeLeft: DURATION });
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
