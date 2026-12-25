/** Covers the page until the assets are loaded. */
export class LoadingScreen {
  private readonly element: HTMLDivElement;

  constructor() {
    this.element = document.createElement('div');
    this.element.textContent = 'Yükleniyor...';
    this.element.style.cssText =
      'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;' +
      'color:#fff;background:#1a1a2e;font:20px monospace;';
    document.body.appendChild(this.element);
  }

  dispose(): void {
    this.element.remove();
  }
}
