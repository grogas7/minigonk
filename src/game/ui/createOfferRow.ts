import type { IconId } from '../data/icons';
import { createElement } from './createElement';
import { createIconBox } from './createIcon';
import { toCssColor } from './toCssColor';
import './upgradeScreen.css';

export type OfferContent = {
  /** Decides the colors, see `upgradeScreen.css`. */
  readonly kind: 'tome' | 'weapon' | 'bonus' | 'evolution' | 'item';
  readonly kindLabel: string;
  readonly icon: IconId;
  readonly name: string;
  /** In the upper corner. */
  readonly tag: string;
  /** Below the name. */
  readonly details: readonly HTMLElement[];
  /** Instead of the one of the kind, for whatever has a rarity. */
  readonly color?: number;
};

/** A wide card with everything about something that the player can take. */
export function createOfferRow<Tag extends 'button' | 'div'>(
  tag: Tag,
  { kind, kindLabel, icon, name, tag: cornerText, details, color }: OfferContent,
): HTMLElementTagNameMap[Tag] {
  const card = createElement(
    tag,
    `card offer offer--${kind}`,
    createElement(
      'span',
      'offer__side',
      createElement('span', 'offer__kind', kindLabel),
      createIconBox(icon),
    ),
    createElement(
      'span',
      'offer__text',
      createElement('span', 'card__name', name),
      ...details,
    ),
    createElement('span', 'offer__tag', cornerText),
  );
  if (color !== undefined) {
    card.classList.add('offer--colored');
    card.style.setProperty('--rarity', toCssColor(color));
  }
  return card;
}

/** One that a click chooses as a whole. */
export function createOfferButton(content: OfferContent, onClick: () => void): HTMLButtonElement {
  const card = createOfferRow('button', content);
  card.type = 'button';
  card.classList.add('card--interactive');
  card.addEventListener('click', onClick);
  card.setAttribute('aria-label', `Seç: ${content.name}`);
  return card;
}
