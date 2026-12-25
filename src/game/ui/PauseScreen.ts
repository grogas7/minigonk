import { createButton, createElement } from './createElement';
import { createWindow } from './createWindow';
import './menus.css';

/** Covers the paused game until a click gives the mouse back to the camera. */
export class PauseScreen {
  private readonly element: HTMLDivElement;

  constructor(onContinue: () => void, onOpenSettings: () => void, onOpenQuests: () => void) {
    this.element = createElement(
      'div',
      'screen screen--overlay pause-screen',
      createWindow('window--pause', {
        title: 'DURAKLATILDI',
        body: [
          createElement('p', 'pause-screen__text', 'Devam etmek için herhangi bir yere tıkla.'),
          // Browsers refuse the mouse for a moment after Escape, so one click may not be enough.
          createElement(
            'p',
            'pause-screen__text pause-screen__text--dim',
            "ESC'den hemen sonra devam etmezse bir saniye bekleyip tekrar tıkla.",
          ),
        ],
        footer: [
          ...(
            [
              ['button', 'AYARLAR', onOpenSettings],
              ['button button--blue', 'GÖREVLER', onOpenQuests],
            ] as const
          ).map(([className, label, open]) =>
            createButton(
              className,
              (event) => {
                event.stopPropagation();
                open();
              },
              label,
            ),
          ),
          // Needs no listener of its own, because its clicks bubble up.
          createElement('button', 'button button--green', 'DEVAM ET'),
        ],
      }),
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
