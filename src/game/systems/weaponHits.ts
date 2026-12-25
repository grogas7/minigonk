import { CRIT_MULTIPLIER } from '../data/weapons';
import type { Enemy } from '../entities/Enemy';

/** One hit by a weapon of the player, which can be critical. `critChance` is from 0 to 1. */
export function hitEnemy(enemy: Enemy, damage: number, critChance: number): void {
  const isCrit = Math.random() < critChance;
  enemy.takeDamage(damage * (isCrit ? CRIT_MULTIPLIER : 1), isCrit);
}

/** Visits everyone whose hit area is within `radius` on the ground plane, at every height. */
export function forEachEnemyWithin(
  enemies: readonly Enemy[],
  { x, z }: { readonly x: number; readonly z: number },
  radius: number,
  visit: (enemy: Enemy) => void,
): void {
  // Backwards, because dying enemies leave the list during the loop.
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    if (
      enemy &&
      Math.hypot(enemy.position.x - x, enemy.position.z - z) < radius + enemy.radius
    ) {
      visit(enemy);
    }
  }
}
