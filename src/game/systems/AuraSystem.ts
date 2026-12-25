import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { Terrain } from '../core/Terrain';
import { WEAPON_TRAIL_INTERVAL } from '../data/effects';
import type { AuraWeapon } from '../data/weapons';
import { AuraField } from '../entities/AuraField';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { CombatSystem } from './CombatSystem';

const MAX_DT = 1 / 30;

/**
 * The area around the player in which an aura hits everyone, at every height. `WeaponSystem`
 * decides when it pulses.
 */
export class AuraSystem {
  private readonly player: Player;
  private readonly combat: CombatSystem;
  private readonly events: EventBus<GameEvents>;
  private readonly field: AuraField;
  private readonly effectPosition = new THREE.Vector3();
  private readonly outward = new THREE.Vector3();
  private timeSincePulse = 0;
  private trailCooldown = 0;

  constructor(
    scene: THREE.Scene,
    player: Player,
    combat: CombatSystem,
    events: EventBus<GameEvents>,
    terrain: Terrain,
  ) {
    this.player = player;
    this.combat = combat;
    this.events = events;
    this.field = new AuraField(terrain);
    scene.add(this.field.mesh);
  }

  /** Hits everyone in the area once. Returns whether there was anyone. */
  pulse(weapon: AuraWeapon): boolean {
    const { stats, position } = this.player;
    let hasHit = false;
    this.timeSincePulse = 0;
    this.combat.forEachWithin(position, stats.rangeOf(weapon), (enemy) => {
      hasHit = true;
      this.outward.subVectors(enemy.position, position).setY(0).normalize();
      // On the side of the enemy that faces the player.
      this.effectPosition
        .copy(enemy.position)
        .addScaledVector(this.outward, -enemy.radius);
      this.events.emit('weapon:impact', { weapon, position: this.effectPosition });
      const damage = stats.damageOf(weapon);
      this.combat.strike(enemy, { weapon, damage, direction: this.outward });
    });
    return hasHit;
  }

  /** Moves the visible area along with the player. */
  update(dt: number): void {
    const { weapons, stats, position, isDead } = this.player;
    const weapon = weapons.find(({ kind }) => kind === 'aura');
    this.field.mesh.visible = weapon !== undefined && !isDead;
    if (!weapon || isDead) {
      return;
    }
    const step = Math.min(dt, MAX_DT);
    this.timeSincePulse += step;
    const wave = Math.min(1, this.timeSincePulse * stats.fireRateOf(weapon));
    this.field.update(step, position, stats.rangeOf(weapon), weapon.color, wave);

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
