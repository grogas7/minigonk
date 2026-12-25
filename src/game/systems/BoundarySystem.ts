import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { Terrain } from '../core/Terrain';
import { ARENA_SIZE } from '../data/arena';
import { CLIMB_SPEED, ENEMY_PROJECTILE_RADIUS } from '../data/enemies';
import type { Arena } from '../entities/Arena';
import type { Obstacle } from '../entities/ArenaProps';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { EnemyProjectileSystem } from './EnemyProjectileSystem';
import { SpatialHash } from './SpatialHash';

const MAX_DT = 1 / 30;

/**
 * Keeps the player and the enemies inside the arena and outside of the props, and the enemies on
 * the ground, unless they fly over all of that. Enemy projectiles end at the edge and at the hills.
 */
export class BoundarySystem {
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly enemyHash: SpatialHash<Enemy>;
  private readonly obstacles = new SpatialHash<Obstacle>();
  private readonly enemyProjectiles: EnemyProjectileSystem;
  private readonly arena: Arena;
  /** Reused by every search. */
  private readonly nearObstacles: Obstacle[] = [];

  constructor(
    player: Player,
    enemies: readonly Enemy[],
    enemyHash: SpatialHash<Enemy>,
    arena: Arena,
    enemyProjectiles: EnemyProjectileSystem,
    events: EventBus<GameEvents>,
  ) {
    this.player = player;
    this.enemies = enemies;
    this.enemyHash = enemyHash;
    this.enemyProjectiles = enemyProjectiles;
    this.arena = arena;
    this.collectObstacles();
    events.on('stage:entered', this.collectObstacles);
  }

  private get terrain(): Terrain {
    return this.arena.terrain;
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    this.confine(this.player.position, this.player.radius, null);
    for (const enemy of this.enemies) {
      if (enemy.canFly) {
        this.keepInside(enemy.position, enemy.radius);
        this.hover(enemy, clampedDt);
      } else {
        this.confine(enemy.position, enemy.radius, enemy.goal);
        this.putOnGround(enemy);
      }
      this.enemyHash.place(enemy, enemy.position.x, enemy.position.z, enemy.radius);
    }
    this.stopProjectiles();
  }

  /** Everything that stands in the way in the current stage. */
  private readonly collectObstacles = (): void => {
    this.obstacles.clear();
    for (const obstacle of this.arena.obstacles) {
      this.obstacles.place(obstacle, obstacle.x, obstacle.z, obstacle.radius);
    }
  };

  private putOnGround(enemy: Enemy): void {
    const { position, radius } = enemy;
    enemy.groundLevel = this.terrain.getHeightAt(position.x, position.z);
    position.y = enemy.groundLevel + radius;
  }

  /** Above the ground, which it follows gradually. */
  private hover(enemy: Enemy, dt: number): void {
    const { position, radius, definition } = enemy;
    const ground = this.terrain.getHeightAt(position.x, position.z);
    const climb = CLIMB_SPEED * dt;
    enemy.groundLevel += THREE.MathUtils.clamp(ground - enemy.groundLevel, -climb, climb);
    // Not into a cliff that rises faster than that.
    enemy.groundLevel = Math.max(enemy.groundLevel, ground - (definition.flightHeight ?? 0));
    position.y = enemy.groundLevel + radius + (definition.flightHeight ?? 0);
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
    for (const obstacle of this.obstacles.query(
      position.x,
      position.z,
      radius,
      this.nearObstacles,
    )) {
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
    this.keepInside(position, radius);
  }

  private keepInside(position: THREE.Vector3, radius: number): void {
    const limit = ARENA_SIZE / 2 - radius;
    position.x = Math.min(limit, Math.max(-limit, position.x));
    position.z = Math.min(limit, Math.max(-limit, position.z));
  }
}
