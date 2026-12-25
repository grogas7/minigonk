import * as THREE from 'three';
import { ENEMY_PROJECTILE_COLOR } from '../data/enemies';
import type { EnemyShot } from '../data/enemies';
import { PLAYER_SIZE } from '../data/player';
import type { Enemy } from './Enemy';

const UP = new THREE.Vector3(0, 1, 0);

/** State only: `EnemyProjectileSystem` draws all of them at once. */
export class EnemyProjectile {
  readonly position = new THREE.Vector3();
  readonly direction = new THREE.Vector3();
  readonly color = ENEMY_PROJECTILE_COLOR;
  speed = 0;
  damage = 0;

  /**
   * Prepares a new or pooled projectile for a straight shot, turned away from the target by `angle`
   * radians.
   */
  reset(
    shot: EnemyShot,
    { position, groundLevel, radius, damageMultiplier }: Enemy,
    target: Readonly<THREE.Vector3>,
    angle: number,
  ): void {
    this.speed = shot.projectileSpeed;
    this.damage = shot.projectileDamage * damageMultiplier;
    // At the height of the player's body, whatever the size of the enemy.
    this.position.copy(position).setY(groundLevel + PLAYER_SIZE / 2);
    this.direction.subVectors(target, this.position).normalize().applyAxisAngle(UP, angle);
    // Or all projectiles of a ring would hit a player who stands inside of a large shooter.
    this.position.addScaledVector(this.direction, radius);
  }
}
