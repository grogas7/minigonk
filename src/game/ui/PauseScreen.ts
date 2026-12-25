/** Covers the paused game until a click gives the mouse back to the camera. */
export class PauseScreen {
  private readonly element: HTMLDivElement;

  constructor(onContinue: () => void, onOpenSettings: () => void) {
    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;inset:0;display:none;flex-direction:column;gap:16px;' +
      'align-items:center;justify-content:center;color:#fff;cursor:pointer;' +
      'background:rgba(0,0,0,0.7);font:16px monospace;';
    // The continue button needs no listener of its own, because its clicks bubble up.
    this.element.addEventListener('click', onContinue);

    const title = document.createElement('h1');
    title.textContent = 'Duraklatıldı';
    title.style.cssText = 'margin:0;font-size:32px;';

    // Browsers refuse the mouse for a moment after Escape, so one click may not be enough.
    const hint = document.createElement('p');
    hint.textContent = "ESC'den hemen sonra devam etmezse bir saniye bekleyip tekrar tıkla.";
    hint.style.cssText = 'margin:0;font-size:12px;opacity:0.7;text-align:center;';

    const settingsButton = createButton('Ayarlar');
    settingsButton.addEventListener('click', (event) => {
      event.stopPropagation();
      onOpenSettings();
    });

    this.element.append(title, createButton('Tıkla ve devam et'), settingsButton, hint);
    document.body.appendChild(this.element);
  }

  show(): void {
    this.element.style.display = 'flex';
  }

  hide(): void {
    this.element.style.display = 'none';
  }

  dispose(): void {
    this.element.remove();
  }
}

function createButton(text: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.style.cssText = 'padding:12px 24px;font:inherit;cursor:pointer;';
  return button;
}
