import type * as THREE from 'three';
import { ARENA_SIZE } from '../data/arena';
import type { Obstacle } from '../entities/ArenaProps';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';

/** Keeps the player and the enemies inside the walls and outside of the props. */
export class BoundarySystem {
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly obstacles: readonly Obstacle[];

  constructor(player: Player, enemies: readonly Enemy[], obstacles: readonly Obstacle[]) {
    this.player = player;
    this.enemies = enemies;
    this.obstacles = obstacles;
  }

  update(): void {
    this.confine(this.player.position, this.player.radius, null);
    for (const enemy of this.enemies) {
      this.confine(enemy.position, enemy.radius, this.player.position);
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
