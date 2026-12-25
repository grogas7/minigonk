export type PointerLockCallbacks = {
  readonly onLocked: () => void;
  /** The lock is missing although it is wanted: refused, or ended by Escape or a lost focus. */
  readonly onLost: () => void;
};

/** Hides the mouse cursor and captures its movement while the player controls the camera. */
export class PointerLock {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: PointerLockCallbacks;
  /** Tells an exit requested by the game from one caused by the browser. */
  private wanted = false;

  constructor(canvas: HTMLCanvasElement, callbacks: PointerLockCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    document.addEventListener('pointerlockchange', this.onChange);
    document.addEventListener('pointerlockerror', this.onError);
  }

  /**
   * Browsers only allow this after a user gesture, and refuse it for about a second
   * after Escape was pressed.
   */
  lock(): void {
    this.wanted = true;
    void this.request();
  }

  unlock(): void {
    this.wanted = false;
    if (this.isLocked()) {
      document.exitPointerLock();
    }
  }

  dispose(): void {
    this.unlock();
    document.removeEventListener('pointerlockchange', this.onChange);
    document.removeEventListener('pointerlockerror', this.onError);
  }

  private isLocked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  private async request(): Promise<void> {
    try {
      await this.canvas.requestPointerLock();
      // The lock may have become unwanted while the browser was granting it.
      if (!this.wanted) {
        this.unlock();
      }
    } catch {
      this.onError();
    }
  }

  private readonly onChange = (): void => {
    if (!this.wanted) {
      return;
    }
    if (this.isLocked()) {
      this.callbacks.onLocked();
    } else {
      this.callbacks.onLost();
    }
  };

  // Older browsers only report the event, newer ones also reject the request.
  private readonly onError = (): void => {
    if (this.wanted && !this.isLocked()) {
      this.callbacks.onLost();
    }
  };
}
