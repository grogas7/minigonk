import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';
import type { OrbitCamera } from '../core/OrbitCamera';
import { DASH_TRAIL_INTERVAL } from '../data/effects';
import {
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_SPEED_MULT,
  GRAVITY,
  HOVER_DURATION,
  HOVER_GRAVITY_MULT,
  JUMP_VELOCITY,
  PLAYER_START,
} from '../data/player';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

/** Walks, dashes, jumps and hovers the player. Walls and props are up to BoundarySystem. */
export class MovementSystem {
  private readonly player: Player;
  private readonly input: Input;
  private readonly view: Pick<OrbitCamera, 'yaw'>;
  private readonly events: EventBus<GameEvents>;
  private dashTimeLeft = 0;
  private dashCooldown = 0;
  private trailCooldown = 0;
  private hoverTimeLeft = 0;
  /** Granted by every jump and used up by its hover. */
  private canHover = false;

  constructor(
    player: Player,
    input: Input,
    view: Pick<OrbitCamera, 'yaw'>,
    events: EventBus<GameEvents>,
  ) {
    this.player = player;
    this.input = input;
    this.view = view;
    this.events = events;
  }

  update(dt: number): void {
    // A background tab can report a huge dt; never move that far in one step.
    const step = Math.min(dt, MAX_DT);
    this.moveHorizontally(step, this.updateDash(step));
    this.moveVertically(step);
  }

  /** Returns how much of the step is spent dashing, so that every frame rate dashes equally far. */
  private updateDash(step: number): number {
    const { player, input } = this;
    // Always consumed: a press during the cooldown must not start a dash later.
    const pressed = input.consumeDash();
    if (player.isDashing) {
      if (this.dashTimeLeft <= 0 || !input.isDashHeld) {
        player.isDashing = false;
        this.dashCooldown = DASH_COOLDOWN;
      }
    } else {
      this.dashCooldown = Math.max(0, this.dashCooldown - step);
      if (pressed && this.dashCooldown === 0) {
        player.isDashing = true;
        this.dashTimeLeft = DASH_DURATION;
        this.trailCooldown = 0;
        this.events.emit('player:dashed', player);
      }
    }
    if (!player.isDashing) {
      return 0;
    }

    this.trailCooldown -= step;
    if (this.trailCooldown <= 0) {
      this.trailCooldown = DASH_TRAIL_INTERVAL;
      this.events.emit('player:dashtrail', player);
    }
    const dashStep = Math.min(step, this.dashTimeLeft);
    this.dashTimeLeft -= dashStep;
    return dashStep;
  }

  private moveHorizontally(step: number, dashStep: number): void {
    const { player } = this;
    const { moveSpeed } = player.stats;
    const dashDistance = moveSpeed * DASH_SPEED_MULT * dashStep;
    const axis = this.input.getAxis();
    if (axis.x === 0 && axis.y === 0) {
      // Without a chosen direction, a dash goes where the player faces.
      player.move(
        Math.sin(player.heading) * dashDistance,
        Math.cos(player.heading) * dashDistance,
      );
      return;
    }
    const distance = dashDistance + moveSpeed * (step - dashStep);
    // Input "up" points away from the camera, which is -Z at a yaw of 0.
    const sin = Math.sin(this.view.yaw);
    const cos = Math.cos(this.view.yaw);
    player.move(
      (axis.x * cos - axis.y * sin) * distance,
      (-axis.x * sin - axis.y * cos) * distance,
    );
  }

  private moveVertically(step: number): void {
    const { player } = this;
    if (this.input.consumeJump()) {
      this.jumpOrHover();
    }
    if (player.isGrounded) {
      return;
    }

    const hoverStep = Math.min(step, this.hoverTimeLeft);
    this.hoverTimeLeft -= hoverStep;
    player.isHovering = this.hoverTimeLeft > 0;

    const previousVelocity = player.velocityY;
    player.velocityY += GRAVITY * (step - hoverStep + hoverStep * HOVER_GRAVITY_MULT);
    // The mean of both speeds makes the jump equally high at every frame rate.
    player.position.y += ((previousVelocity + player.velocityY) / 2) * step;

    if (player.position.y <= PLAYER_START.y) {
      player.position.y = PLAYER_START.y;
      player.velocityY = 0;
      player.isGrounded = true;
      player.isHovering = false;
      this.hoverTimeLeft = 0;
    }
  }

  private jumpOrHover(): void {
    const { player } = this;
    if (player.isGrounded) {
      player.isGrounded = false;
      player.velocityY = JUMP_VELOCITY;
      this.canHover = true;
    } else if (this.canHover) {
      this.canHover = false;
      this.hoverTimeLeft = HOVER_DURATION;
      // Stops the rise or fall. Keeping the speed of the takeoff under the lower gravity
      // would turn the hover into a second, much higher jump.
      player.velocityY = 0;
    }
  }
}
