import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

export class EnemyAISystem {
  private readonly enemies: readonly Enemy[];
  private readonly player: Player;

  constructor(enemies: readonly Enemy[], player: Player) {
    this.enemies = enemies;
    this.player = player;
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    const target = this.player.position;

    for (const enemy of this.enemies) {
      const dx = target.x - enemy.position.x;
      const dz = target.z - enemy.position.z;
      const distance = Math.hypot(dx, dz);
      // There is no direction to normalize when both are at the same spot.
      if (distance === 0) {
        continue;
      }
      // Capped so that a fast enemy cannot overshoot and jitter.
      const step = Math.min(enemy.definition.speed * clampedDt, distance) / distance;
      enemy.position.x += dx * step;
      enemy.position.z += dz * step;
      enemy.face(dx, dz);
    }
  }
}
