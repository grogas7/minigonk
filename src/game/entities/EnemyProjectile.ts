import * as THREE from 'three';
import { ENEMY_PROJECTILE_COLOR } from '../data/enemies';
import type { RangedAttack } from '../data/enemies';
import { PLAYER_SIZE } from '../data/player';
import type { Enemy } from './Enemy';

/** State only: `EnemyProjectileSystem` draws all of them at once. */
export class EnemyProjectile {
  readonly position = new THREE.Vector3();
  readonly direction = new THREE.Vector3();
  readonly color = ENEMY_PROJECTILE_COLOR;
  speed = 0;
  damage = 0;

  /** Where it hits something, which is where it is. */
  get hitPoint(): THREE.Vector3 {
    return this.position;
  }

  /** Prepares a new or pooled projectile for a straight shot at the target. */
  reset(
    attack: RangedAttack,
    { position, groundLevel }: Enemy,
    target: Readonly<THREE.Vector3>,
  ): void {
    this.speed = attack.projectileSpeed;
    this.damage = attack.projectileDamage;
    // At the height of the player's body, whatever the size of the enemy.
    this.position.copy(position).setY(groundLevel + PLAYER_SIZE / 2);
    this.direction.subVectors(target, this.position).normalize();
  }
}
