import type { IconId } from '../data/icons';
import { createElement } from './createElement';
import { createIcon } from './createIcon';

type Slot = { readonly element: HTMLDivElement; readonly count: HTMLSpanElement };

/** What the player has collected: one icon for each kind, with a small number. */
export class SlotRow {
  readonly element = createElement('div', 'slots');
  private readonly slots = new Map<string, Slot>();
  /** Behind the others. */
  private readonly emptySlots: HTMLDivElement[] = [];

  /** Adds the slot if it is missing. Returns it, for its color. */
  show(id: string, icon: IconId, count: string): HTMLDivElement {
    let slot = this.slots.get(id);
    if (!slot) {
      const countLabel = createElement('span', 'slot__count');
      const element = createElement('div', 'slot icon-box', createIcon(icon), countLabel);
      slot = { element, count: countLabel };
      this.slots.set(id, slot);
      this.element.insertBefore(slot.element, this.emptySlots[0] ?? null);
    }
    slot.count.textContent = count;
    return slot.element;
  }

  remove(id: string): void {
    this.slots.get(id)?.element.remove();
    this.slots.delete(id);
  }

  /** Shows how many more there is room for. */
  showRoom(count: number): void {
    while (this.emptySlots.length > count) {
      this.emptySlots.pop()?.remove();
    }
    while (this.emptySlots.length < count) {
      const element = createElement('div', 'slot slot--empty icon-box');
      this.emptySlots.push(element);
      this.element.append(element);
    }
  }
}
