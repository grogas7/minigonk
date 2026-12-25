import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { Terrain } from '../core/Terrain';
import { WEAPON_TRAIL_INTERVAL } from '../data/effects';
import type { AuraWeapon } from '../data/weapons';
import { AuraField } from '../entities/AuraField';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import { forEachEnemyWithin, hitEnemy } from './weaponHits';

const MAX_DT = 1 / 30;

/**
 * The area around the player in which an aura hits everyone, at every height. `WeaponSystem`
 * decides when it pulses.
 */
export class AuraSystem {
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly events: EventBus<GameEvents>;
  private readonly field: AuraField;
  private readonly effectPosition = new THREE.Vector3();
  private timeSincePulse = 0;
  private trailCooldown = 0;

  constructor(
    scene: THREE.Scene,
    player: Player,
    enemies: readonly Enemy[],
    events: EventBus<GameEvents>,
    terrain: Terrain,
  ) {
    this.player = player;
    this.enemies = enemies;
    this.events = events;
    this.field = new AuraField(terrain);
    scene.add(this.field.mesh);
  }

  /** Hits everyone in the area once. Returns whether there was anyone. */
  pulse(weapon: AuraWeapon): boolean {
    const { stats, position } = this.player;
    let hasHit = false;
    this.timeSincePulse = 0;
    forEachEnemyWithin(this.enemies, position, stats.range, (enemy) => {
      hasHit = true;
      // On the side of the enemy that faces the player.
      this.effectPosition
        .subVectors(position, enemy.position)
        .setY(0)
        .setLength(enemy.radius)
        .add(enemy.position);
      this.events.emit('weapon:impact', { weapon, position: this.effectPosition });
      hitEnemy(enemy, stats.hitDamage, stats.critChance);
    });
    return hasHit;
  }

  /** Moves the visible area along with the player. */
  update(dt: number): void {
    const { weapon, stats, position, groundLevel, isDead } = this.player;
    this.field.mesh.visible = weapon.kind === 'aura' && !isDead;
    if (weapon.kind !== 'aura' || isDead) {
      return;
    }
    const step = Math.min(dt, MAX_DT);
    this.timeSincePulse += step;
    const wave = Math.min(1, this.timeSincePulse * stats.fireRate);
    this.field.update(step, position, groundLevel, stats.range, weapon.color, wave);

    this.trailCooldown -= step;
    if (this.trailCooldown <= 0) {
      // Assigned, or slow frames would bank particles for later.
      this.trailCooldown = WEAPON_TRAIL_INTERVAL;
      this.field.pickRimPoint(this.effectPosition);
      this.events.emit('weapon:trail', { weapon, position: this.effectPosition });
    }
  }

  dispose(): void {
    this.field.dispose();
  }
}
