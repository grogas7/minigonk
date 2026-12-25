import { ATTACK_RANGE_TOLERANCE } from '../data/enemies';
import type { RangedAttack } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { EnemyProjectileSystem } from './EnemyProjectileSystem';

const MAX_DT = 1 / 30;

/** Steers the enemies, and lets the ranged ones shoot. */
export class EnemyAISystem {
  private readonly enemies: readonly Enemy[];
  private readonly player: Player;
  private readonly projectiles: EnemyProjectileSystem;

  constructor(enemies: readonly Enemy[], player: Player, projectiles: EnemyProjectileSystem) {
    this.enemies = enemies;
    this.player = player;
    this.projectiles = projectiles;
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
      const { ranged } = enemy.definition;
      const gap = ranged ? this.gapToRange(enemy, ranged, distance) : distance;
      // Capped so that a fast enemy cannot overshoot and jitter.
      const maxStep = enemy.speed * clampedDt;
      const step = Math.max(-maxStep, Math.min(maxStep, gap)) / distance;
      enemy.position.x += dx * step;
      enemy.position.z += dz * step;
      enemy.face(dx, dz);
      if (ranged) {
        this.attack(enemy, ranged, distance, clampedDt);
      }
    }
  }

  /**
   * How far a ranged enemy still has to walk toward the player; negative if it is too close.
   * Once in place it stays there until the player has moved a bit, or it would never stand still.
   */
  private gapToRange(enemy: Enemy, { attackRange }: RangedAttack, distance: number): number {
    const gap = distance - attackRange;
    const tolerance = enemy.isMoving ? 0.01 : ATTACK_RANGE_TOLERANCE;
    enemy.isMoving = Math.abs(gap) > tolerance;
    enemy.isRetreating = enemy.isMoving && gap < 0;
    return enemy.isMoving ? gap : 0;
  }

  private attack(enemy: Enemy, ranged: RangedAttack, distance: number, dt: number): void {
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
    // The tolerance lets it shoot wherever it may stand still.
    if (
      enemy.attackCooldown > 0 ||
      distance > ranged.attackRange + ATTACK_RANGE_TOLERANCE
    ) {
      return;
    }
    this.projectiles.spawn(ranged, enemy.position, this.player.position);
    enemy.attackCooldown = ranged.attackCooldown;
  }
}
