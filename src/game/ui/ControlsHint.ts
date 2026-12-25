const STORAGE_KEY = 'megabonk.controlsHint';
const DURATION = 12; // Seconds of play.

const CONTROLS: readonly (readonly [key: string, action: string])[] = [
  ['WASD', 'Hareket'],
  ['Fare', 'Kamera'],
  ['Space', 'Zıpla'],
  ['Space (havada)', 'Havada süzül'],
  ['Shift', 'Dash'],
  ['Q', 'Yetenek'],
  ['Esc', 'Duraklat'],
];

/** Lists the controls at the start of the very first run. */
export class ControlsHint {
  private element: HTMLDivElement | null = null;
  private timeLeft = DURATION;

  constructor() {
    if (wasShown()) {
      return;
    }
    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;bottom:24px;left:50%;transform:translateX(-50%);display:grid;' +
      'grid-template-columns:auto auto;gap:4px 16px;padding:12px 16px;color:#fff;' +
      'background:rgba(0,0,0,0.5);font:14px monospace;pointer-events:none;';
    for (const [key, action] of CONTROLS) {
      const keyLabel = document.createElement('b');
      keyLabel.textContent = key;
      const actionLabel = document.createElement('span');
      actionLabel.textContent = action;
      this.element.append(keyLabel, actionLabel);
    }
    document.body.append(this.element);
  }

  /** Not a browser timer, because the hint must not run out while the game is paused. */
  update(dt: number): void {
    if (!this.element) {
      return;
    }
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.dispose();
    }
  }

  dispose(): void {
    if (this.element) {
      this.element.remove();
      this.element = null;
      rememberShown();
    }
  }
}

function wasShown(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function rememberShown(): void {
  try {
    localStorage.setItem(STORAGE_KEY, 'shown');
  } catch (error) {
    // Storage can be full or blocked; the hint then returns with the next run.
    console.warn('Could not save that the controls were shown', error);
  }
}
