import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { GroundPoint } from '../core/GroundPoint';
import { EXTRA_BLAST_COLOR, EXTRA_BLAST_IMPACT } from '../data/effects';
import {
  BACKSTAB_ANGLE,
  EXTRA_BLAST,
  ITEM_CHILL,
  ITEM_POISON,
  LOW_HP_SHARE,
} from '../data/weapons';
import type { WeaponDefinition } from '../data/weapons';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';

const BACKSTAB_COS = Math.cos(BACKSTAB_ANGLE);

/** One hit by a weapon of the player, before everything that the stats add to it. */
export type Hit = {
  readonly weapon: WeaponDefinition;
  readonly damage: number;
  /** The one in which it flies, along the ground. Without one, it cannot come from behind. */
  readonly direction?: Readonly<THREE.Vector3>;
  /** Comes as an extra or again and again, so it cannot cause anything else. */
  readonly isMinor?: boolean;
};

/** Applies the hits of the player's weapons, with everything that the stats add to them. */
export class CombatSystem {
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly events: EventBus<GameEvents>;
  private readonly outward = new THREE.Vector3();
  private readonly blastPosition = new THREE.Vector3();

  constructor(player: Player, enemies: readonly Enemy[], events: EventBus<GameEvents>) {
    this.player = player;
    this.enemies = enemies;
    this.events = events;
  }

  strike(enemy: Enemy, hit: Hit): void {
    const { stats } = this.player;
    const { weapon, isMinor = false } = hit;
    const isCrit = Math.random() < stats.critChance;
    const damage = hit.damage * this.bonusAgainst(enemy, hit) * (isCrit ? stats.critDamage : 1);
    // Before the damage, which can end its life and put it back into the pool.
    this.blastPosition.copy(enemy.position);
    enemy.lastWeapon = weapon;
    enemy.takeDamage(damage, isCrit ? 'crit' : 'normal');
    if (enemy.hp > 0) {
      this.applyEffects(enemy, weapon);
    }
    if (!isMinor && Math.random() < stats.blastChance) {
      this.causeBlast(weapon, damage * EXTRA_BLAST.damageShare);
    }
  }

  /** Hits everyone whose hit area is within `radius` on the ground plane, at every height. */
  strikeAround(center: GroundPoint, radius: number, hit: Omit<Hit, 'direction'>): void {
    this.forEachWithin(center, radius, (enemy) => {
      this.outward.set(enemy.position.x - center.x, 0, enemy.position.z - center.z).normalize();
      this.strike(enemy, { ...hit, direction: this.outward });
    });
  }

  /** Visits everyone whose hit area is within `radius` on the ground plane, at every height. */
  forEachWithin({ x, z }: GroundPoint, radius: number, visit: (enemy: Enemy) => void): void {
    // Backwards, because dying enemies leave the list during the loop.
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (
        enemy &&
        Math.hypot(enemy.position.x - x, enemy.position.z - z) < radius + enemy.radius
      ) {
        visit(enemy);
      }
    }
  }

  /** The one whose middle is the closest on the ground plane, out of those that are allowed. */
  findNearest(
    { x, z }: GroundPoint,
    range: number,
    isAllowed: (enemy: Enemy) => boolean = () => true,
  ): Enemy | null {
    let nearest: Enemy | null = null;
    let nearestDistanceSq = range * range;
    for (const enemy of this.enemies) {
      const dx = enemy.position.x - x;
      const dz = enemy.position.z - z;
      const distanceSq = dx * dx + dz * dz;
      if (distanceSq <= nearestDistanceSq && isAllowed(enemy)) {
        nearest = enemy;
        nearestDistanceSq = distanceSq;
      }
    }
    return nearest;
  }

  /** Factor on the damage. All bonuses add up before they are applied. */
  private bonusAgainst(enemy: Enemy, { direction }: Hit): number {
    const { stats, hp, maxHp } = this.player;
    let bonus = 1;
    if (hp < maxHp * LOW_HP_SHARE) {
      bonus += stats.lowHpDamage;
    }
    if (enemy.isBoss || enemy.isElite) {
      bonus += stats.bossDamage;
    }
    if (enemy.isSlowed) {
      bonus += stats.slowedDamage;
    }
    if (stats.backstabDamage > 0 && direction && isFromBehind(enemy, direction)) {
      bonus += stats.backstabDamage;
    }
    return bonus;
  }

  private applyEffects(enemy: Enemy, { slow, poison }: WeaponDefinition): void {
    const { stats } = this.player;
    if (slow) {
      enemy.slow(slow);
    } else if (Math.random() < stats.chillChance) {
      enemy.slow(ITEM_CHILL);
    }
    const venom = poison ?? (Math.random() < stats.poisonChance ? ITEM_POISON : null);
    if (venom) {
      enemy.poison({
        damagePerSecond: venom.damagePerSecond * stats.poisonDamage,
        duration: venom.duration,
      });
    }
  }

  /** Around the enemy that was hit last. */
  private causeBlast(weapon: WeaponDefinition, damage: number): void {
    const { blastPosition } = this;
    // Its own copy, because the hits of the blast use the same vector.
    const center = { x: blastPosition.x, z: blastPosition.z };
    this.events.emit('blast:caused', {
      position: blastPosition,
      effect: EXTRA_BLAST_IMPACT,
      color: EXTRA_BLAST_COLOR,
      sound: 'extra_blast',
    });
    this.strikeAround(center, EXTRA_BLAST.radius, { weapon, damage, isMinor: true });
  }
}

/** Whether something that flies in this direction hits the enemy in its back. */
function isFromBehind({ yaw }: Enemy, { x, z }: Readonly<THREE.Vector3>): boolean {
  return Math.sin(yaw) * x + Math.cos(yaw) * z > BACKSTAB_COS;
}
