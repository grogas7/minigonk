import type * as THREE from 'three';
import { distanceToRect, levelAt } from '../core/Terrain';
import type { Rect, Surface, Terrain } from '../core/Terrain';
import { ARENA_SIZE, PLATFORM_THICKNESS, RAMP_SLOPE } from '../data/arena';
import {
  ENEMY_DUCK_DISTANCE,
  ENEMY_PROJECTILE_RADIUS,
  ENEMY_RAMP_HEIGHT,
  MIN_ENEMY_DUCK,
} from '../data/enemies';
import { FOOT_RADIUS, STEP_HEIGHT } from '../data/player';
import type { Obstacle } from '../entities/ArenaProps';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { EnemyProjectileSystem } from './EnemyProjectileSystem';

const MAX_DT = 1 / 30;

/** What an enemy may have to walk around. */
type EnemyBlocker = {
  readonly surface: Surface;
  /** Without the foot of a ramp, which enemies walk over. */
  readonly rect: Rect;
  /** Height of the room underneath the platform. */
  readonly clearance: number;
};

/**
 * Keeps the player and the enemies inside the arena and outside of the props, platforms and
 * ramps, and the enemies on the ground. Enemy projectiles end at the edge and at the hills.
 */
export class BoundarySystem {
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly obstacles: readonly Obstacle[];
  private readonly enemyProjectiles: EnemyProjectileSystem;
  private readonly terrain: Terrain;
  private readonly surfaces: readonly Surface[];
  private readonly enemyBlockers: readonly EnemyBlocker[];
  /** Of the latest `pushOut`: its direction, and how deep the position was inside. */
  private readonly push = { x: 0, z: 0, depth: 0 };

  constructor(
    player: Player,
    enemies: readonly Enemy[],
    obstacles: readonly Obstacle[],
    enemyProjectiles: EnemyProjectileSystem,
    terrain: Terrain,
  ) {
    this.player = player;
    this.enemies = enemies;
    this.obstacles = obstacles;
    this.enemyProjectiles = enemyProjectiles;
    this.terrain = terrain;
    this.surfaces = terrain.surfaces;
    this.enemyBlockers = terrain.surfaces.map(createEnemyBlocker);
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    this.keepOutOfPlatforms(this.player);
    this.confine(this.player.position, this.player.radius, null);
    for (const enemy of this.enemies) {
      this.walkAroundPlatforms(enemy, clampedDt);
      this.confine(enemy.position, enemy.radius, enemy.goal);
      this.putOnGround(enemy);
    }
    this.stopProjectiles();
  }

  /** The player cannot go below a platform, only on top of it. */
  private keepOutOfPlatforms({ position, feet }: Player): void {
    for (const surface of this.surfaces) {
      if (levelAt(surface, position.x, position.z) > feet + STEP_HEIGHT) {
        this.pushOut(position, FOOT_RADIUS, surface);
      }
    }
  }

  /** Enemies duck below the platforms, and walk around the ramps and what is too low for them. */
  private walkAroundPlatforms(enemy: Enemy, dt: number): void {
    const { position, radius, goal, height } = enemy;
    enemy.duck = 1;
    for (const { surface, rect, clearance } of this.enemyBlockers) {
      const { rampDirection } = surface;
      const duck = Math.min(1, clearance / height);
      if (!rampDirection && duck >= MIN_ENEMY_DUCK) {
        const distance = distanceToRect(rect, position.x, position.z) - radius;
        const share = Math.min(1, Math.max(0, distance / ENEMY_DUCK_DISTANCE));
        enemy.duck = Math.min(enemy.duck, duck + (1 - duck) * share);
        continue;
      }
      if (!this.pushOut(position, radius, rect)) {
        continue;
      }
      const { push } = this;
      const goalX = goal.x - position.x;
      const goalZ = goal.z - position.z;
      const goalDistance = Math.hypot(goalX, goalZ);
      const outward = goalX * push.x + goalZ * push.z;
      if (outward >= 0 || goalDistance === 0) {
        continue;
      }
      if (
        rampDirection &&
        enemy.orbitedPlatform === surface.platform &&
        push.x * rampDirection.x + push.z * rampDirection.z === 0
      ) {
        // The way around a ramp leads far off the circle, so it turns back instead.
        enemy.orbitDirection *= -1;
        continue;
      }
      // Spends the whole step on the shorter way around. Keeping the part of it toward the
      // goal could cancel that out, and leave the enemy standing at the side.
      const sideways = (goalZ * push.x - goalX * push.z) / goalDistance;
      // Zero if both are at the same corner, where the goal is in sight.
      const side = shorterWayAround(rect, position, goal) || Math.sign(sideways);
      const slide = enemy.speed * dt * (side - sideways);
      position.x -= push.z * slide;
      position.z += push.x * slide;
    }
  }

  private putOnGround(enemy: Enemy): void {
    const { position, radius } = enemy;
    enemy.groundLevel = this.terrain.getHeightAt(position.x, position.z);
    position.y = enemy.groundLevel + radius;
  }

  /** Moves a circle out of a rectangle by the shortest way. Returns whether it had to. */
  private pushOut(position: THREE.Vector3, radius: number, rect: Rect): boolean {
    const { push } = this;
    const dx = position.x - Math.min(rect.maxX, Math.max(rect.minX, position.x));
    const dz = position.z - Math.min(rect.maxZ, Math.max(rect.minZ, position.z));
    const distance = Math.hypot(dx, dz);
    if (distance >= radius) {
      return false;
    }
    if (distance > 0) {
      push.x = dx / distance;
      push.z = dz / distance;
      push.depth = radius - distance;
    } else {
      // The center is inside, so there is no direction yet: take the closest side.
      const west = position.x - rect.minX;
      const east = rect.maxX - position.x;
      const north = position.z - rect.minZ;
      const south = rect.maxZ - position.z;
      const nearest = Math.min(west, east, north, south);
      push.x = nearest === west ? -1 : nearest === east ? 1 : 0;
      push.z = push.x !== 0 ? 0 : nearest === north ? -1 : 1;
      push.depth = radius + nearest;
    }
    position.x += push.x * push.depth;
    position.z += push.z * push.depth;
    return true;
  }

  private stopProjectiles(): void {
    const { projectiles } = this.enemyProjectiles;
    const limit = ARENA_SIZE / 2 - ENEMY_PROJECTILE_RADIUS;
    // Backwards, because despawning removes entries during the loop.
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const projectile = projectiles[i];
      if (!projectile) {
        continue;
      }
      const { x, y, z } = projectile.position;
      if (
        Math.abs(x) >= limit ||
        Math.abs(z) >= limit ||
        y <= this.terrain.getHeightAt(x, z)
      ) {
        this.enemyProjectiles.despawn(projectile);
      }
    }
  }

  /**
   * `goal` is where someone without a will of their own is heading: they walk around a prop
   * in the way, while the player only slides along it.
   */
  private confine(
    position: THREE.Vector3,
    radius: number,
    goal: Readonly<THREE.Vector3> | null,
  ): void {
    for (const obstacle of this.obstacles) {
      const dx = position.x - obstacle.x;
      const dz = position.z - obstacle.z;
      const reach = radius + obstacle.radius;
      const distanceSq = dx * dx + dz * dz;
      if (distanceSq >= reach * reach) {
        continue;
      }
      const distance = Math.sqrt(distanceSq);
      // There is no way out to prefer from the exact center.
      const directionX = distance > 0 ? dx / distance : 1;
      const directionZ = distance > 0 ? dz / distance : 0;
      position.x = obstacle.x + directionX * reach;
      position.z = obstacle.z + directionZ * reach;
      if (goal) {
        // The blocked part of the step is spent sideways, on the side closer to the goal.
        // Without it, enemies right behind a prop would push against it forever.
        const cross =
          directionX * (goal.z - obstacle.z) - directionZ * (goal.x - obstacle.x);
        const slide = (cross >= 0 ? 1 : -1) * (reach - distance);
        position.x -= directionZ * slide;
        position.z += directionX * slide;
      }
    }
    // Last, because nothing may push anyone into the cliffs.
    const limit = ARENA_SIZE / 2 - radius;
    position.x = Math.min(limit, Math.max(-limit, position.x));
    position.z = Math.min(limit, Math.max(-limit, position.z));
  }
}

function createEnemyBlocker(surface: Surface): EnemyBlocker {
  const { platform, rampDirection, minX, maxX, minZ, maxZ } = surface;
  const foot = ENEMY_RAMP_HEIGHT / RAMP_SLOPE;
  return {
    surface,
    rect: {
      minX: rampDirection?.x === -1 ? minX + foot : minX,
      maxX: rampDirection?.x === 1 ? maxX - foot : maxX,
      minZ: rampDirection?.z === -1 ? minZ + foot : minZ,
      maxZ: rampDirection?.z === 1 ? maxZ - foot : maxZ,
    },
    clearance: platform.height - PLATFORM_THICKNESS,
  };
}

/** 1 if the shorter way along the sides leads from north to east, -1 if not, 0 if there is none. */
function shorterWayAround(
  rect: Rect,
  from: Readonly<THREE.Vector3>,
  to: Readonly<THREE.Vector3>,
): number {
  const perimeter = 2 * (rect.maxX - rect.minX + rect.maxZ - rect.minZ);
  const way = perimeterPosition(rect, to.x, to.z) - perimeterPosition(rect, from.x, from.z);
  if (way === 0) {
    return 0;
  }
  return (way + perimeter) % perimeter <= perimeter / 2 ? 1 : -1;
}

/** Distance along the sides from the north-west corner to the point closest to this position. */
function perimeterPosition({ minX, maxX, minZ, maxZ }: Rect, x: number, z: number): number {
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const east = Math.min(width, Math.max(0, x - minX));
  const south = Math.min(depth, Math.max(0, z - minZ));
  const nearest = Math.min(east, width - east, south, depth - south);
  if (nearest === south) {
    return east;
  }
  if (nearest === width - east) {
    return width + south;
  }
  return nearest === depth - south ? 2 * width + depth - east : 2 * (width + depth) - south;
}
