import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';
import type { OrbitCamera } from '../core/OrbitCamera';
import type { Slope, Terrain } from '../core/Terrain';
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
  MAX_WALK_SLOPE,
  PLAYER_SIZE,
  SLIDE_SPEED,
  STEP_HEIGHT,
} from '../data/player';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;
/** The steepest cliffs that the ground has, and more. */
const MAX_SLIDE_SLOPE = 4;

/**
 * Walks, dashes, jumps and hovers the player over the hills. Nobody walks up a cliff, but everyone
 * can slide down. The edge of the arena and the props are up to BoundarySystem.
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
  /** Down a cliff, on which there is no hold for a jump. */
  private isSliding = false;
  /** Reused for every step. */
  private readonly way = { x: 0, z: 0 };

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
    const distance = this.moveHorizontally(step, this.updateDash(step)) + this.slide(step);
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
        this.dashCooldown = DASH_COOLDOWN * player.stats.dashCooldown;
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
      this.walk(
        Math.sin(player.heading) * dashDistance,
        Math.cos(player.heading) * dashDistance,
      );
      return dashDistance;
    }
    const distance = dashDistance + moveSpeed * (step - dashStep);
    // Input "up" points away from the camera, which is -Z at a yaw of 0.
    const sin = Math.sin(this.view.yaw);
    const cos = Math.cos(this.view.yaw);
    this.walk(
      (axis.x * cos - axis.y * sin) * distance,
      (-axis.x * sin - axis.y * cos) * distance,
    );
    return distance;
  }

  /** As far as the cliffs let the player go, or else along them. */
  private walk(dx: number, dz: number): void {
    const { player, way } = this;
    way.x = dx;
    way.z = dz;
    if (this.isBlocked()) {
      const { x, z } = player.position;
      const slope = this.terrain.getSlopeAt(x + dx, z + dz, FOOT_RADIUS);
      this.removeClimb(slope);
      if (this.isBlocked()) {
        way.x = 0;
        way.z = 0;
      }
    }
    player.move(way.x, way.z);
  }

  /** Whether the ground rises too much at the end of the way. */
  private isBlocked(): boolean {
    const { player, way } = this;
    const distance = Math.hypot(way.x, way.z);
    if (distance === 0) {
      return false;
    }
    const { x, z } = player.position;
    // Not the feet, which are still where they were before BoundarySystem has moved the player.
    const level = player.isGrounded ? this.terrain.getHeightAt(x, z) : player.feet;
    const rise = this.terrain.getHeightAt(x + way.x, z + way.z) - level;
    return rise > (player.isGrounded ? distance * MAX_WALK_SLOPE : STEP_HEIGHT);
  }

  /** Leaves only the part of the way that leads along the slope. */
  private removeClimb({ x, z }: Slope): void {
    const { way } = this;
    const steepness = Math.hypot(x, z);
    if (steepness === 0) {
      return;
    }
    const climb = Math.max(0, (way.x * x + way.z * z) / steepness);
    way.x -= (x / steepness) * climb;
    way.z -= (z / steepness) * climb;
  }

  /** Down a cliff that the player stands on. Returns the distance covered. */
  private slide(step: number): number {
    const { player } = this;
    const { x, z } = player.position;
    const slope = this.terrain.getSlopeAt(x, z, FOOT_RADIUS);
    const steepness = Math.hypot(slope.x, slope.z);
    this.isSliding = player.isGrounded && steepness > MAX_WALK_SLOPE;
    if (!this.isSliding) {
      return 0;
    }
    // Along the cliff, so that a steeper one is not faster to cross.
    const distance = (SLIDE_SPEED * step) / Math.hypot(1, steepness);
    player.position.x -= (slope.x / steepness) * distance;
    player.position.z -= (slope.z / steepness) * distance;
    return distance;
  }

  private moveVertically(step: number, distance: number): void {
    const { player } = this;
    player.groundLevel = this.terrain.getHeightAt(player.position.x, player.position.z);
    // Always consumed: a press on a cliff must not cause a jump at its foot.
    if (this.input.consumeJump() && !player.isDead && !this.isSliding) {
      this.jumpOrHover();
    }
    if (player.isGrounded) {
      // Down a cliff, the player keeps to its face instead of falling along it.
      if (player.feet - player.groundLevel <= STEP_HEIGHT + distance * MAX_SLIDE_SLOPE) {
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
    // While rising, a hill only lifts the player: landing would swallow the jump.
    if (player.velocityY <= 0) {
      player.velocityY = 0;
      player.isGrounded = true;
      player.isHovering = false;
      this.hoverTimeLeft = 0;
    }
  }

  private standOnGround(): void {
    this.player.position.y = this.player.groundLevel + PLAYER_SIZE / 2;
  }

  private jumpOrHover(): void {
    const { player } = this;
    if (player.isGrounded) {
      player.isGrounded = false;
      // The height grows with the square of the speed.
      player.velocityY = JUMP_VELOCITY * Math.sqrt(player.stats.jumpHeight);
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
