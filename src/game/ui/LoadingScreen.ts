import { createElement } from './createElement';
import { createIcon } from './createIcon';
import './menus.css';

/** Covers the page until the assets are loaded. */
export class LoadingScreen {
  private readonly element = createElement(
    'div',
    'screen screen--menu loading',
    createElement('div', 'loading__icon', createIcon('banana')),
    createElement('p', 'loading__text', 'Yükleniyor...'),
  );

  constructor() {
    document.body.append(this.element);
  }

  dispose(): void {
    this.element.remove();
  }
}
