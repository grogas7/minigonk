import { createElement } from './createElement';

/** One mark per level: those reached are filled, and the next one blinks. */
export function createLevelPips(level: number, maxLevel: number): HTMLSpanElement {
  const pips = Array.from({ length: maxLevel }, (_, index) => {
    const pip = createElement('span', 'pips__pip');
    pip.classList.toggle('pips__pip--filled', index < level);
    pip.classList.toggle('pips__pip--next', index === level);
    return pip;
  });
  return createElement('span', 'pips', ...pips);
}
