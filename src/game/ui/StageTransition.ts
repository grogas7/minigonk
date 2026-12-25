import type { StageDefinition } from '../data/biomes';
import { fadeOut } from './animations';
import { createElement } from './createElement';
import { createIcon } from './createIcon';
import './menus.css';

/** Until the arena is hidden, so that nobody sees it change. */
const COVER_DURATION = 260; // Milliseconds.
/** Long enough to read which stage comes next. */
const SHOW_DURATION = 1300; // Milliseconds.

/** Covers the way through the portal, while the next stage is built behind it. */
export class StageTransition {
  private readonly element = createElement('div', 'screen screen--menu transition');

  constructor() {
    this.element.hidden = true;
    document.body.append(this.element);
  }

  /**
   * `onCovered` can take as long as it needs, because nothing moves meanwhile. `onDone` is called
   * when the screen begins to fade.
   */
  play({ biome, number, tier }: StageDefinition, onCovered: () => void, onDone: () => void): void {
    this.element.replaceChildren(
      createElement('div', 'transition__icon', createIcon('portal')),
      createElement('p', 'transition__title', `AŞAMA ${number}/${tier.stageCount}`),
      createElement('p', 'transition__text', `${biome.name}: düşmanlar daha güçlü`),
    );
    this.element.hidden = false;
    this.element.animate([{ opacity: 0 }, {}], {
      duration: COVER_DURATION,
      easing: 'steps(6)',
    }).onfinish = () => {
      onCovered();
      this.element.animate([{}, {}], { duration: SHOW_DURATION }).onfinish = () => {
        const closing = fadeOut(this.element, () => {
          this.element.hidden = true;
          this.element.inert = false;
          closing.cancel();
        });
        onDone();
      };
    };
  }

  dispose(): void {
    this.element.remove();
  }
}
