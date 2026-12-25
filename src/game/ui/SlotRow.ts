import type { IconId } from '../data/icons';
import { createElement } from './createElement';
import { createIcon } from './createIcon';

type Slot = { readonly element: HTMLDivElement; readonly count: HTMLSpanElement };

/** What the player has collected: one icon for each kind, with a small number. */
export class SlotRow {
  readonly element = createElement('div', 'slots');
  private readonly slots = new Map<string, Slot>();

  /** Adds the slot if it is missing. Returns it, for its color. */
  show(id: string, icon: IconId, count: string): HTMLDivElement {
    let slot = this.slots.get(id);
    if (!slot) {
      const countLabel = createElement('span', 'slot__count');
      const element = createElement('div', 'slot icon-box', createIcon(icon), countLabel);
      slot = { element, count: countLabel };
      this.slots.set(id, slot);
      this.element.append(slot.element);
    }
    slot.count.textContent = count;
    return slot.element;
  }
}
