import { PlayerStats } from '../core/PlayerStats';
import type { CharacterDefinition } from '../data/characters';
import type { StatId } from '../data/upgrades';
import { fadeOut, playPick } from './animations';
import { createButton, createElement } from './createElement';
import { createIconBox } from './createIcon';
import { createWindow } from './createWindow';
import { createStatList } from './statLines';
import { toCssColor } from './toCssColor';
import './menus.css';

const SHOWN_STATS: readonly StatId[] = [
  'weapon',
  'maxHp',
  'damage',
  'fireRate',
  'range',
  'moveSpeed',
];

export type CharacterSelectCallbacks = {
  /** At once, while the chosen card still blinks. */
  readonly onPick: () => void;
  readonly onSelect: (character: CharacterDefinition) => void;
};

/** Shown before the run exists; removes itself once a character is chosen. */
export class CharacterSelect {
  private readonly element: HTMLDivElement;
  private readonly callbacks: CharacterSelectCallbacks;
  private hasChosen = false;

  constructor(characters: readonly CharacterDefinition[], callbacks: CharacterSelectCallbacks) {
    this.callbacks = callbacks;
    const cards = characters.map((character, index) => this.createCard(character, index));
    this.element = createElement(
      'div',
      'screen screen--menu',
      createWindow('window--characters', {
        title: 'KARAKTERİNİ SEÇ',
        body: [createElement('div', 'character-cards', ...cards)],
      }),
    );
    document.body.append(this.element);
  }

  private select(character: CharacterDefinition, card: HTMLElement): void {
    // A second click must not start a second run.
    if (this.hasChosen) {
      return;
    }
    this.hasChosen = true;
    this.callbacks.onPick();
    playPick(card, () => {
      this.callbacks.onSelect(character);
      // Uncovers the arena, which now exists.
      fadeOut(this.element, () => this.element.remove());
    });
  }

  private createCard(character: CharacterDefinition, index: number): HTMLButtonElement {
    const { name, icon, description, color } = character;
    const card = createButton(
      'card card--interactive character-card',
      () => this.select(character, card),
      createElement('span', 'card__name', name),
      createIconBox(icon),
      createElement('span', 'card__description', description),
      createStatList(SHOWN_STATS, new PlayerStats(character)),
      // Only looks like a button, because the whole card is one.
      createElement('span', 'button button--green', 'SEÇ'),
    );
    card.setAttribute('aria-label', `Seç: ${name}`);
    card.style.setProperty('--index', `${index}`);
    card.style.setProperty('--accent', toCssColor(color));
    return card;
  }
}
