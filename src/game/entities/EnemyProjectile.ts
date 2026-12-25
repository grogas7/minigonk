import * as THREE from 'three';
import { ENEMY_PROJECTILE_COLOR } from '../data/enemies';
import type { RangedAttack } from '../data/enemies';
import { PLAYER_START } from '../data/player';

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

  /** Prepares a new or pooled projectile for a shot along the ground plane. */
  reset(
    attack: RangedAttack,
    origin: Readonly<THREE.Vector3>,
    target: Readonly<THREE.Vector3>,
  ): void {
    this.speed = attack.projectileSpeed;
    this.damage = attack.projectileDamage;
    this.direction.subVectors(target, origin).setY(0).normalize();
    // At the height of the player's body, whatever the size of the enemy.
    this.position.copy(origin).setY(PLAYER_START.y);
  }
}
