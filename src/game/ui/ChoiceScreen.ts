import type { EventBus } from '../core/EventBus';
import type { Game } from '../core/Game';
import type { PlayerStats } from '../core/PlayerStats';
import { RARITIES } from '../data/items';
import type { ItemDefinition } from '../data/items';
import type { WeaponDefinition } from '../data/weapons';
import type { GameEvents } from '../entities/GameEvents';
import { fadeOut, playPick } from './animations';
import { createButton, createElement } from './createElement';
import { createOfferButton, createOfferRow } from './createOfferRow';
import type { OfferContent } from './createOfferRow';
import { createWindow } from './createWindow';
import { createSynergyHints } from './synergyHints';
import type { UiEvents } from './UiEvents';
import { createWeaponDetails } from './weaponDetails';
import './upgradeScreen.css';

/** Carried items that fit on the screen below each other. */
const MAX_ROWS = 3;

export type ChoiceScreenCallbacks = {
  readonly onTakeWeapon: (weapon: WeaponDefinition) => void;
  /** `given` leaves with all of its copies. */
  readonly onSwapItem: (item: ItemDefinition, given: ItemDefinition) => void;
  readonly onOpen: () => void;
  readonly onClose: () => void;
};

/**
 * Pauses the game for finds that the player has to decide about: a weapon, or an item for which
 * there is no room.
 */
export class ChoiceScreen {
  private readonly element = createElement('div', 'screen screen--overlay');
  private readonly uiEvents: EventBus<UiEvents>;
  private readonly game: Game;
  private readonly stats: Readonly<PlayerStats>;
  private readonly callbacks: ChoiceScreenCallbacks;
  /** The one on screen, and those found at the same moment. */
  private readonly pending: (() => HTMLElement)[] = [];
  /** An animation has to end first, and a second click must not do anything twice. */
  private isBusy = false;
  private closing: Animation | null = null;

  constructor(
    events: EventBus<GameEvents>,
    uiEvents: EventBus<UiEvents>,
    game: Game,
    stats: Readonly<PlayerStats>,
    callbacks: ChoiceScreenCallbacks,
  ) {
    this.uiEvents = uiEvents;
    this.game = game;
    this.stats = stats;
    this.callbacks = callbacks;
    this.element.hidden = true;
    document.body.append(this.element);
    events.on('weapon:found', (weapon) => this.ask(() => this.createWeaponWindow(weapon)));
    events.on('item:found', (item) => this.ask(() => this.createSwapWindow(item)));
  }

  dispose(): void {
    this.element.remove();
  }

  private ask(createContent: () => HTMLElement): void {
    this.pending.push(createContent);
    if (this.pending.length === 1) {
      this.game.pause('choice');
      this.callbacks.onOpen();
      // The next find can come while the screen is still fading out.
      this.closing?.cancel();
      this.closing = null;
      this.element.inert = false;
      this.element.hidden = false;
      this.showNext();
    }
  }

  private showNext(): void {
    this.isBusy = false;
    const [createContent] = this.pending;
    if (createContent) {
      this.element.replaceChildren(createElement('div', 'rays'), createContent());
    }
  }

  private readonly finish = (): void => {
    this.pending.shift();
    if (this.pending.length > 0) {
      this.showNext();
      return;
    }
    this.closing = fadeOut(this.element, () => {
      this.element.hidden = true;
      this.closing?.cancel();
      this.closing = null;
    });
    this.game.resume('choice');
    this.callbacks.onClose();
  };

  /** `apply` takes effect right away; only the screen waits for the animation of the card. */
  private take(card: HTMLElement, apply: () => void): void {
    if (this.isBusy) {
      return;
    }
    this.isBusy = true;
    this.uiEvents.emit('ui:click', undefined);
    apply();
    playPick(card, this.finish);
  }

  private readonly leave = (): void => {
    if (!this.isBusy) {
      this.isBusy = true;
      this.uiEvents.emit('ui:click', undefined);
      this.finish();
    }
  };

  private createWeaponWindow(weapon: WeaponDefinition): HTMLElement {
    const take = (): void => this.take(card, () => this.callbacks.onTakeWeapon(weapon));
    const card = createOfferButton(
      {
        kind: 'weapon',
        kindLabel: 'Silah',
        icon: weapon.icon,
        name: weapon.name,
        tag: RARITIES[weapon.rarity].name,
        details: createWeaponDetails(weapon, this.stats),
        color: RARITIES[weapon.rarity].color,
      },
      take,
    );
    return createWindow('', {
      title: 'BİR SİLAH BULDUN!',
      body: [createElement('div', 'offers', card)],
      footer: [
        createButton('button button--red', this.leave, 'BIRAK'),
        createButton('button button--green', take, 'AL'),
      ],
    });
  }

  private createSwapWindow(item: ItemDefinition): HTMLElement {
    const carried = [...this.stats.items].filter(([{ needsNoSlot }]) => !needsNoSlot);
    // With both, to warn before the player gives away what the new one would work with.
    const together = this.stats.copy();
    together.addItem(item);
    const cards = carried.map(([given, count], index) => {
      const card = createOfferButton(
        describeItem(given, count > 1 ? `×${count}` : '', together),
        () => this.take(card, () => this.callbacks.onSwapItem(item, given)),
      );
      card.style.setProperty('--index', `${index + 1}`);
      return card;
    });
    const isTall = cards.length > MAX_ROWS;
    return createWindow(isTall ? 'window--pairs' : '', {
      title: 'EŞYA YUVALARIN DOLU',
      body: [
        createElement(
          'div',
          'offers',
          createOfferRow('div', describeItem(item, RARITIES[item.rarity].name, together)),
        ),
        createElement('p', 'window__hint', 'Yerine hangisini bırakacaksın?'),
        createElement('div', isTall ? 'offers offers--pairs' : 'offers', ...cards),
      ],
      footer: [createButton('button button--red', this.leave, 'YENİSİNİ BIRAK')],
    });
  }
}

function describeItem(
  { id, icon, name, description, rarity }: ItemDefinition,
  tag: string,
  stats: Readonly<PlayerStats>,
): OfferContent {
  return {
    kind: 'item',
    kindLabel: 'Eşya',
    icon,
    name,
    tag,
    details: [
      createElement('span', 'card__description', description),
      ...createSynergyHints({ kind: 'item', id }, stats),
    ],
    color: RARITIES[rarity].color,
  };
}
