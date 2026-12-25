import type { Enemy } from '../entities/Enemy';

const MAX_DT = 1 / 30;

/** Lets the poison of the player's weapons work in the enemies. */
export class StatusSystem {
  private readonly enemies: readonly Enemy[];

  constructor(enemies: readonly Enemy[]) {
    this.enemies = enemies;
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    // Backwards, because dying enemies leave the list during the loop.
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const damage = enemy?.advancePoison(step) ?? 0;
      if (damage > 0) {
        enemy?.takeDamage(damage, 'poison');
      }
    }
  }
}
