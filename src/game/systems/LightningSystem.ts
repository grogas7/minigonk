import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { ChainWeapon } from '../data/weapons';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import { LightningArcs } from '../entities/LightningArcs';
import type { Player } from '../entities/Player';
import type { CombatSystem } from './CombatSystem';

const MAX_DT = 1 / 30;

/** Lightning that jumps from one enemy to the next. */
export class LightningSystem {
  private readonly player: Player;
  private readonly combat: CombatSystem;
  private readonly events: EventBus<GameEvents>;
  private readonly arcs = new LightningArcs();
  /** Those that the current bolt has already hit. */
  private readonly struck: Enemy[] = [];
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    player: Player,
    combat: CombatSystem,
    events: EventBus<GameEvents>,
  ) {
    this.player = player;
    this.combat = combat;
    this.events = events;
    scene.add(this.arcs.mesh);
    events.on('stage:entered', () => this.arcs.clear());
  }

  /** Strikes the target, and as many others from there as the weapon can. */
  strike(weapon: ChainWeapon, target: Enemy): void {
    const { stats, position } = this.player;
    const count = stats.projectileCountOf(weapon);
    let damage = stats.damageOf(weapon);
    let next: Enemy | null = target;
    this.struck.length = 0;
    this.from.copy(position);
    for (let i = 0; i < count && next; i++) {
      // Its own copy: a dead enemy can be somewhere else at once.
      this.to.copy(next.position);
      this.direction.subVectors(this.to, this.from).setY(0).normalize();
      this.arcs.add(this.from, this.to, weapon.color);
      this.struck.push(next);
      this.events.emit('weapon:impact', { weapon, position: this.to });
      this.combat.strike(next, { weapon, damage, direction: this.direction });
      damage *= weapon.falloff;
      this.from.copy(this.to);
      next = this.combat.findNearest(
        this.to,
        weapon.jumpRange * stats.rangeMult,
        (enemy) => !this.struck.includes(enemy),
      );
    }
  }

  update(dt: number): void {
    this.arcs.update(Math.min(dt, MAX_DT));
  }

  dispose(): void {
    this.arcs.dispose();
  }
}
