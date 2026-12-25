import type { PromptStatus } from '../entities/GameEvents';
import { createElement } from './createElement';
import { fillBar } from './fillBar';

/** Above the lower edge of the screen: what the player can do right here, and how. */
export class PromptLabel {
  readonly element: HTMLDivElement;

  private readonly status: PromptStatus;
  private readonly key = createElement('kbd', 'key');
  private readonly text = createElement('span', '');
  private readonly bar: HTMLDivElement;
  private readonly fill = createElement('div', 'bar__fill');

  constructor(status: PromptStatus) {
    this.status = status;
    this.bar = createElement('div', 'bar bar--prompt', this.fill);
    this.element = createElement(
      'div',
      'prompt',
      createElement('div', 'icon-text', this.key, this.text),
      this.bar,
    );
    this.element.hidden = true;
  }

  update(): void {
    const { prompt } = this.status;
    this.element.hidden = prompt === null;
    if (!prompt) {
      return;
    }
    const { key, text, progress } = prompt;
    this.key.hidden = key === undefined;
    this.bar.hidden = progress === undefined;
    // Only if it has changed, because every write costs a layout.
    if (this.text.textContent !== text) {
      this.key.textContent = key ?? '';
      this.text.textContent = text;
    }
    if (progress !== undefined) {
      fillBar(this.fill, progress);
    }
  }
}
