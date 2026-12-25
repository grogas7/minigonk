import type { BuffDefinition } from '../data/buffs';
import type { BuffStatus } from '../entities/GameEvents';
import { createElement } from './createElement';
import { createIcon } from './createIcon';
import { toCssColor } from './toCssColor';

type Slot = { readonly element: HTMLElement; readonly time: HTMLElement; shownSeconds: number };

/** The active buffs, with the seconds that they still last. */
export class BuffRow {
  readonly element = createElement('div', 'slots');

  private readonly status: BuffStatus;
  private readonly slots = new Map<BuffDefinition, Slot>();

  constructor(status: BuffStatus) {
    this.status = status;
  }

  update(): void {
    const { buffs } = this.status;
    for (const [buff, slot] of this.slots) {
      if (!buffs.has(buff)) {
        slot.element.remove();
        this.slots.delete(buff);
      }
    }
    for (const [buff, timeLeft] of buffs) {
      const slot = this.slots.get(buff) ?? this.addSlot(buff);
      const seconds = Math.ceil(timeLeft);
      if (seconds !== slot.shownSeconds) {
        slot.shownSeconds = seconds;
        slot.time.textContent = `${seconds}`;
      }
    }
  }

  private addSlot(buff: BuffDefinition): Slot {
    const time = createElement('span', 'slot__count');
    const element = createElement('div', 'slot icon-box', createIcon(buff.icon), time);
    element.style.setProperty('--accent', toCssColor(buff.color));
    this.element.append(element);
    const slot = { element, time, shownSeconds: 0 };
    this.slots.set(buff, slot);
    return slot;
  }
}
