export type InputState = { x: number; y: number };

const RIGHT_BUTTON = 2;
/** Browsers report the wheel in pixels, lines or pages; these convert to pixels. */
const PIXELS_PER_LINE = 33;
const PIXELS_PER_PAGE = 800;

/** Keyboard and mouse state of a run. Mouse input over menus covering the canvas is ignored. */
export class Input {
  private readonly canvas: HTMLCanvasElement;
  private readonly pressed = new Set<string>();
  // Reused between calls to avoid allocating every frame.
  private readonly axis: InputState = { x: 0, y: 0 };
  private readonly drag: InputState = { x: 0, y: 0 };
  private dragging = false;
  private dragX = 0;
  private dragY = 0;
  private mouseX = 0;
  private mouseY = 0;
  private wheel = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    // Not passive, because the page itself must not scroll or zoom.
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('mouseenter', this.onMouseEnter);
    canvas.addEventListener('mousemove', this.onMouseMove);
    // On the window, because a drag can end over a menu or outside the page.
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
  }

  /**
   * Normalized direction: +x is right, +y is up (away from the camera).
   * The returned object is reused; copy it if it must outlive the frame.
   */
  getAxis(): InputState {
    const x = this.direction('KeyD', 'ArrowRight') - this.direction('KeyA', 'ArrowLeft');
    const y = this.direction('KeyW', 'ArrowUp') - this.direction('KeyS', 'ArrowDown');
    // Keeps diagonal movement as fast as straight movement.
    const scale = x !== 0 && y !== 0 ? Math.SQRT1_2 : 1;
    this.axis.x = x * scale;
    this.axis.y = y * scale;
    return this.axis;
  }

  /** Whether the right mouse button is held after being pressed on the canvas. */
  get isDragging(): boolean {
    return this.dragging;
  }

  /** Wheel movement in pixels since the last call; positive is toward the user. */
  consumeWheel(): number {
    const { wheel } = this;
    this.wheel = 0;
    return wheel;
  }

  /**
   * Right-button drag in pixels since the last call: +x is right, +y is down.
   * The returned object is reused; copy it if it must outlive the frame.
   */
  consumeDrag(): InputState {
    this.drag.x = this.dragX;
    this.drag.y = this.dragY;
    this.dragX = 0;
    this.dragY = 0;
    return this.drag;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('mouseenter', this.onMouseEnter);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    this.pressed.clear();
  }

  private trackMouse(event: MouseEvent): void {
    this.mouseX = event.clientX;
    this.mouseY = event.clientY;
  }

  private direction(key: string, alternateKey: string): number {
    return this.pressed.has(key) || this.pressed.has(alternateKey) ? 1 : 0;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) {
      return;
    }
    // Physical key codes keep WASD in place on every keyboard layout.
    this.pressed.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  // Keyup and mouseup never arrive once focus is lost, which would leave them stuck.
  private readonly onBlur = (): void => {
    this.pressed.clear();
    this.dragging = false;
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    let scale = 1;
    if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
      scale = PIXELS_PER_LINE;
    } else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
      scale = PIXELS_PER_PAGE;
    }
    this.wheel += event.deltaY * scale;
  };

  private readonly onMouseDown = (event: MouseEvent): void => {
    if (event.button === RIGHT_BUTTON) {
      this.dragging = true;
      this.trackMouse(event);
    }
  };

  // Skips the distance covered over a menu, which would make the camera jump.
  private readonly onMouseEnter = (event: MouseEvent): void => {
    this.trackMouse(event);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (this.dragging) {
      this.dragX += event.clientX - this.mouseX;
      this.dragY += event.clientY - this.mouseY;
      this.trackMouse(event);
    }
  };

  private readonly onMouseUp = (event: MouseEvent): void => {
    if (event.button === RIGHT_BUTTON) {
      this.dragging = false;
    }
  };

  private readonly onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
