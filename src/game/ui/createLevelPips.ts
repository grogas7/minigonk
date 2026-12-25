import { createElement } from './createElement';

/** One mark per level, of which those reached are filled. */
export function createLevelPips(level: number, maxLevel: number): HTMLSpanElement {
  const pips = Array.from({ length: maxLevel }, (_, index) => {
    const pip = createElement('span', 'pips__pip');
    pip.classList.toggle('pips__pip--filled', index < level);
    return pip;
  });
  return createElement('span', 'pips', ...pips);
}
