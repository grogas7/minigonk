import * as THREE from 'three';
import { ARENA_SIZE } from '../data/arena';
import { ENEMY_PROJECTILE_RADIUS } from '../data/enemies';
import type { Obstacle } from '../entities/ArenaProps';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { EnemyProjectileSystem } from './EnemyProjectileSystem';

/** Keeps the player and the enemies inside the walls and outside of the props. Enemy projectiles end at a wall. */
export class BoundarySystem {
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly obstacles: readonly Obstacle[];
  private readonly enemyProjectiles: EnemyProjectileSystem;
  private readonly retreatGoal = new THREE.Vector3();

  constructor(
    player: Player,
    enemies: readonly Enemy[],
    obstacles: readonly Obstacle[],
    enemyProjectiles: EnemyProjectileSystem,
  ) {
    this.player = player;
    this.enemies = enemies;
    this.obstacles = obstacles;
    this.enemyProjectiles = enemyProjectiles;
  }

  update(): void {
    this.confine(this.player.position, this.player.radius, null);
    for (const enemy of this.enemies) {
      this.confine(enemy.position, enemy.radius, this.goalOf(enemy));
    }
    this.stopProjectiles();
  }

  private goalOf(enemy: Enemy): Readonly<THREE.Vector3> {
    const { position } = this.player;
    // Straight away from the player.
    return enemy.isRetreating
      ? this.retreatGoal.copy(enemy.position).multiplyScalar(2).sub(position)
      : position;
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
      const { x, z } = projectile.position;
      if (Math.abs(x) >= limit || Math.abs(z) >= limit) {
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
    // Last, because nothing may push anyone through a wall.
    const limit = ARENA_SIZE / 2 - radius;
    position.x = Math.min(limit, Math.max(-limit, position.x));
    position.z = Math.min(limit, Math.max(-limit, position.z));
  }
}
