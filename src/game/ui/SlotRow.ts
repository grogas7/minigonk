import { createElement } from './createElement';

type Slot = { readonly element: HTMLDivElement; readonly count: HTMLSpanElement };

/** What the player has collected: one icon for each kind, with a small number. */
export class SlotRow {
  readonly element = createElement('div', 'slots');
  private readonly slots = new Map<string, Slot>();

  /** Adds the slot if it is missing. Returns it, for its color. */
  show(id: string, icon: string, count: string): HTMLDivElement {
    let slot = this.slots.get(id);
    if (!slot) {
      const countLabel = createElement('span', 'slot__count');
      slot = { element: createElement('div', 'slot', icon, countLabel), count: countLabel };
      this.slots.set(id, slot);
      this.element.append(slot.element);
    }
    slot.count.textContent = count;
    return slot.element;
  }
}
