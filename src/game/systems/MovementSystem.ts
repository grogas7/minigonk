import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';
import type { OrbitCamera } from '../core/OrbitCamera';
import { levelAt } from '../core/Terrain';
import type { Terrain } from '../core/Terrain';
import { RAMP_SLOPE } from '../data/arena';
import { DASH_TRAIL_INTERVAL } from '../data/effects';
import {
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_SPEED_MULT,
  FOOT_RADIUS,
  GRAVITY,
  HOVER_DURATION,
  HOVER_GRAVITY_MULT,
  JUMP_VELOCITY,
  PLAYER_SIZE,
  STEP_HEIGHT,
} from '../data/player';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

/**
 * Walks, dashes, jumps and hovers the player. The edge of the arena, props and the sides of
 * platforms are up to BoundarySystem.
 */
export class MovementSystem {
  private readonly player: Player;
  private readonly input: Input;
  private readonly view: Pick<OrbitCamera, 'yaw'>;
  private readonly events: EventBus<GameEvents>;
  private readonly terrain: Terrain;
  private dashTimeLeft = 0;
  private dashCooldown = 0;
  private trailCooldown = 0;
  private hoverTimeLeft = 0;
  /** Granted by every jump and fall off an edge, and used up by its hover. */
  private canHover = false;

  constructor(
    player: Player,
    input: Input,
    view: Pick<OrbitCamera, 'yaw'>,
    events: EventBus<GameEvents>,
    terrain: Terrain,
  ) {
    this.player = player;
    this.input = input;
    this.view = view;
    this.events = events;
    this.terrain = terrain;
  }

  update(dt: number): void {
    // A background tab can report a huge dt; never move that far in one step.
    const step = Math.min(dt, MAX_DT);
    if (this.player.isDead) {
      // Only falls to the ground.
      this.player.isDashing = false;
      this.moveVertically(step, 0);
      return;
    }
    const distance = this.moveHorizontally(step, this.updateDash(step));
    this.moveVertically(step, distance);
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

  /** Returns the distance covered. */
  private moveHorizontally(step: number, dashStep: number): number {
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
      return dashDistance;
    }
    const distance = dashDistance + moveSpeed * (step - dashStep);
    // Input "up" points away from the camera, which is -Z at a yaw of 0.
    const sin = Math.sin(this.view.yaw);
    const cos = Math.cos(this.view.yaw);
    player.move(
      (axis.x * cos - axis.y * sin) * distance,
      (-axis.x * sin - axis.y * cos) * distance,
    );
    return distance;
  }

  private moveVertically(step: number, distance: number): void {
    const { player } = this;
    // The height that a ramp can change by within this step.
    const climb = player.isGrounded ? distance * RAMP_SLOPE : 0;
    // Before falling, or a fast fall could skip the surface.
    this.findGround(player.feet + STEP_HEIGHT, climb);
    if (this.input.consumeJump() && !player.isDead) {
      this.jumpOrHover();
    }
    if (player.isGrounded) {
      if (player.feet - player.groundLevel <= STEP_HEIGHT + climb) {
        this.standOnGround();
        return;
      }
      // Walked off an edge.
      player.isGrounded = false;
      player.velocityY = 0;
      this.canHover = true;
    }

    const hoverStep = Math.min(step, this.hoverTimeLeft);
    this.hoverTimeLeft -= hoverStep;
    player.isHovering = this.hoverTimeLeft > 0;

    const previousVelocity = player.velocityY;
    player.velocityY += GRAVITY * (step - hoverStep + hoverStep * HOVER_GRAVITY_MULT);
    // The mean of both speeds makes the jump equally high at every frame rate.
    player.position.y += ((previousVelocity + player.velocityY) / 2) * step;

    if (player.feet > player.groundLevel) {
      return;
    }
    this.standOnGround();
    // While rising, a ramp only lifts the player: landing would swallow the jump.
    if (player.velocityY <= 0) {
      player.velocityY = 0;
      player.isGrounded = true;
      player.isHovering = false;
      this.hoverTimeLeft = 0;
    }
  }

  private findGround(maxLevel: number, climb: number): void {
    const { player } = this;
    const { x, z } = player.position;
    const surface = this.terrain.findSurface(x, z, FOOT_RADIUS, maxLevel, maxLevel + climb);
    player.groundLevel = surface
      ? levelAt(surface, x, z)
      : this.terrain.getHeightAt(x, z);
    player.platform = surface?.platform ?? null;
  }

  private standOnGround(): void {
    this.player.position.y = this.player.groundLevel + PLAYER_SIZE / 2;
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
