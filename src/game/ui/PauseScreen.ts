import { createButton, createElement } from './createElement';
import './menus.css';

/** Covers the paused game until a click gives the mouse back to the camera. */
export class PauseScreen {
  private readonly element: HTMLDivElement;

  constructor(onContinue: () => void, onOpenSettings: () => void) {
    this.element = createElement(
      'div',
      'screen screen--overlay pause-screen',
      createElement('h1', 'title', 'Duraklatıldı'),
      createElement(
        'div',
        'pause-screen__buttons',
        // Needs no listener of its own, because its clicks bubble up.
        createElement('button', 'button button--primary', 'Tıkla ve devam et'),
        createButton(
          'button',
          (event) => {
            event.stopPropagation();
            onOpenSettings();
          },
          '⚙️ Ayarlar',
        ),
      ),
      // Browsers refuse the mouse for a moment after Escape, so one click may not be enough.
      createElement(
        'p',
        'pause-screen__hint',
        "ESC'den hemen sonra devam etmezse bir saniye bekleyip tekrar tıkla.",
      ),
    );
    this.element.hidden = true;
    this.element.addEventListener('click', onContinue);
    document.body.append(this.element);
  }

  show(): void {
    this.element.hidden = false;
  }

  hide(): void {
    this.element.hidden = true;
  }

  dispose(): void {
    this.element.remove();
  }
}
