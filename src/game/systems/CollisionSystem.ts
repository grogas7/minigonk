import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { SpawnSystem } from './SpawnSystem';

const MAX_DT = 1 / 30;

/** Applies contact damage itself until CombatSystem exists and takes that over. */
export class CollisionSystem {
  private readonly spawnSystem: SpawnSystem;
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly burstOrigin = new THREE.Vector3();

  constructor(spawnSystem: SpawnSystem, player: Player, events: EventBus<GameEvents>) {
    this.spawnSystem = spawnSystem;
    this.player = player;
    this.events = events;
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    const { enemies } = this.spawnSystem;
    // Backwards, because despawning removes entries during the loop.
    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (!enemy) {
        continue;
      }
      // Also runs out of contact, so stepping away does not delay the next hit.
      enemy.contactCooldown = Math.max(0, enemy.contactCooldown - clampedDt);

      const dx = enemy.position.x - this.player.position.x;
      const dz = enemy.position.z - this.player.position.z;
      const reach = enemy.radius + this.player.radius;
      if (dx * dx + dz * dz >= reach * reach || enemy.contactCooldown > 0) {
        continue;
      }
      const { damage, contactDamageInterval, color } = enemy.definition;
      // The top of the enemy: a burst between the two would be hidden inside the player.
      this.burstOrigin.copy(enemy.position);
      this.burstOrigin.y += enemy.radius;
      this.events.emit('enemy:contacted', { position: this.burstOrigin, color });
      this.player.takeDamage(damage);
      if (contactDamageInterval === 0) {
        this.spawnSystem.despawn(enemy);
      } else {
        enemy.contactCooldown = contactDamageInterval;
      }
    }
  }
}
