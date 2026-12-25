import { createElement } from './createElement';
import './menus.css';

/** Covers the page until the assets are loaded. */
export class LoadingScreen {
  private readonly element = createElement(
    'div',
    'screen screen--menu',
    createElement('div', 'spinner'),
    createElement('p', 'subtitle', 'Yükleniyor...'),
  );

  constructor() {
    document.body.append(this.element);
  }

  dispose(): void {
    this.element.remove();
  }
}
