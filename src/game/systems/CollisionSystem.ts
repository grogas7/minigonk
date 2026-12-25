import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import {
  ENEMY_PROJECTILE_RADIUS,
  REACH_ABOVE,
  REACH_BELOW,
} from '../data/enemies';
import { PROJECTILE_HIT_HEIGHT } from '../data/weapons';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { EnemyProjectileSystem } from './EnemyProjectileSystem';
import type { SpawnSystem } from './SpawnSystem';

const MAX_DT = 1 / 30;

/** Lets the enemies and their projectiles hit the player. */
export class CollisionSystem {
  private readonly spawnSystem: SpawnSystem;
  private readonly enemyProjectiles: EnemyProjectileSystem;
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly burstOrigin = new THREE.Vector3();

  constructor(
    spawnSystem: SpawnSystem,
    enemyProjectiles: EnemyProjectileSystem,
    player: Player,
    events: EventBus<GameEvents>,
  ) {
    this.spawnSystem = spawnSystem;
    this.enemyProjectiles = enemyProjectiles;
    this.player = player;
    this.events = events;
  }

  update(dt: number): void {
    this.hitWithProjectiles();
    this.hitWithEnemies(Math.min(dt, MAX_DT));
  }

  private hitWithEnemies(dt: number): void {
    const { enemies } = this.spawnSystem;
    // Backwards, because despawning removes entries during the loop.
    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (!enemy) {
        continue;
      }
      // Also runs out of contact, so stepping away does not delay the next hit.
      enemy.contactCooldown = Math.max(0, enemy.contactCooldown - dt);

      const dx = enemy.position.x - this.player.position.x;
      const dz = enemy.position.z - this.player.position.z;
      const reach = enemy.radius + this.player.radius;
      if (
        dx * dx + dz * dz >= reach * reach ||
        enemy.contactCooldown > 0 ||
        !this.isInReach(enemy)
      ) {
        continue;
      }
      const { contactDamageInterval, color, venom, deathBlast } = enemy.definition;
      // The top of the enemy: a burst between the two would be hidden inside the player.
      this.burstOrigin.copy(enemy.position);
      this.burstOrigin.y += enemy.radius;
      this.events.emit('enemy:contacted', { position: this.burstOrigin, color });
      this.player.takeDamage(enemy.damage);
      if (venom) {
        this.player.poison(venom);
      }
      enemy.contactCooldown = contactDamageInterval;
      // Those that blow up have just done so. Dying as well, they would do it a second time.
      if (this.player.stats.thorns > 0 && !deathBlast) {
        enemy.lastWeapon = null;
        enemy.takeDamage(this.player.stats.thorns);
      }
      // Whoever has died from the thorns is gone already.
      if (contactDamageInterval === 0 && enemy.hp > 0) {
        this.events.emit('enemy:spent', enemy);
        this.spawnSystem.despawn(enemy);
      }
    }
  }

  /** By their heights alone. */
  private isInReach(enemy: Enemy): boolean {
    const { player } = this;
    // On a hillside, the large ones stand far above or below a player whom they touch.
    const distance = enemy.radius + player.radius;
    const height = player.feet - enemy.groundLevel;
    return height <= Math.max(REACH_ABOVE, distance) && -height <= Math.max(REACH_BELOW, distance);
  }

  private hitWithProjectiles(): void {
    const { projectiles } = this.enemyProjectiles;
    const reach = ENEMY_PROJECTILE_RADIUS + this.player.radius;
    // Backwards, because despawning removes entries during the loop.
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const projectile = projectiles[i];
      if (!projectile) {
        continue;
      }
      // Too slow to skip over the player within a frame, so its path is not checked.
      const dx = projectile.position.x - this.player.position.x;
      const dz = projectile.position.z - this.player.position.z;
      const heightGap =
        Math.abs(projectile.position.y - this.player.position.y) - this.player.radius;
      if (dx * dx + dz * dz < reach * reach && heightGap < PROJECTILE_HIT_HEIGHT) {
        this.enemyProjectiles.despawn(projectile);
        this.player.takeDamage(projectile.damage);
      }
    }
  }
}
