export type InputState = { x: number; y: number };

/** Browsers report the wheel in pixels, lines or pages; these convert to pixels. */
const PIXELS_PER_LINE = 33;
const PIXELS_PER_PAGE = 800;

/** Keyboard and mouse state of a run. Mouse input over menus covering the canvas is ignored. */
export class Input {
  private readonly canvas: HTMLCanvasElement;
  private readonly pressed = new Set<string>();
  // Reused between calls to avoid allocating every frame.
  private readonly axis: InputState = { x: 0, y: 0 };
  private readonly look: InputState = { x: 0, y: 0 };
  private lookX = 0;
  private lookY = 0;
  private wheel = 0;
  private jumpPressed = false;
  private dashPressed = false;
  private skillPressed = false;
  private interactPressed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    // Not passive, because the page itself must not scroll or zoom.
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('mousemove', this.onMouseMove);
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

  get isDashHeld(): boolean {
    return this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight');
  }

  /** Whether the jump key went down since the last call, however briefly. */
  consumeJump(): boolean {
    const { jumpPressed } = this;
    this.jumpPressed = false;
    return jumpPressed;
  }

  /** Whether the dash key went down since the last call, however briefly. */
  consumeDash(): boolean {
    const { dashPressed } = this;
    this.dashPressed = false;
    return dashPressed;
  }

  /** Whether the skill key went down since the last call, however briefly. */
  consumeSkill(): boolean {
    const { skillPressed } = this;
    this.skillPressed = false;
    return skillPressed;
  }

  /** Whether the key for using something went down since the last call, however briefly. */
  consumeInteract(): boolean {
    const { interactPressed } = this;
    this.interactPressed = false;
    return interactPressed;
  }

  /** Wheel movement in pixels since the last call; positive is toward the user. */
  consumeWheel(): number {
    const { wheel } = this;
    this.wheel = 0;
    return wheel;
  }

  /**
   * Mouse movement in pixels since the last call, only counted while the canvas holds the
   * pointer lock: +x is right, +y is down.
   * The returned object is reused; copy it if it must outlive the frame.
   */
  consumeLook(): InputState {
    this.look.x = this.lookX;
    this.look.y = this.lookY;
    this.lookX = 0;
    this.lookY = 0;
    return this.look;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    this.pressed.clear();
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
    // Without the pointer lock a screen is open, and the press must not act once it closes.
    if (document.pointerLockElement === this.canvas) {
      this.jumpPressed ||= event.code === 'Space';
      this.dashPressed ||= event.code === 'ShiftLeft' || event.code === 'ShiftRight';
      this.skillPressed ||= event.code === 'KeyQ';
      this.interactPressed ||= event.code === 'KeyE';
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  // Keyup never arrives once focus is lost, which would leave keys stuck.
  private readonly onBlur = (): void => {
    this.pressed.clear();
    this.jumpPressed = false;
    this.dashPressed = false;
    this.skillPressed = false;
    this.interactPressed = false;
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

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (document.pointerLockElement === this.canvas) {
      this.lookX += event.movementX;
      this.lookY += event.movementY;
    }
  };

  private readonly onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
