import type { EventBus } from '../core/EventBus';
import { WEAPON_EVOLUTIONS } from '../data/weaponEvolutions';
import { EXTRA_PROJECTILE_ANGLE } from '../data/weapons';
import type { ProjectileWeapon } from '../data/weapons';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { AuraSystem } from './AuraSystem';
import type { ProjectileSystem } from './ProjectileSystem';

const MAX_DT = 1 / 30;

/**
 * Fires the player's weapon at the nearest enemy in range, or lets their aura pulse. Also evolves
 * the weapon on level-ups.
 */
export class WeaponSystem {
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly projectileSystem: ProjectileSystem;
  private readonly auraSystem: AuraSystem;
  private cooldown = 0;

  constructor(
    player: Player,
    enemies: readonly Enemy[],
    projectileSystem: ProjectileSystem,
    auraSystem: AuraSystem,
    events: EventBus<GameEvents>,
  ) {
    this.player = player;
    this.enemies = enemies;
    this.projectileSystem = projectileSystem;
    this.auraSystem = auraSystem;
    events.on('player:levelup', this.evolveIfReady);
  }

  update(dt: number): void {
    this.cooldown -= Math.min(dt, MAX_DT);
    if (this.cooldown > 0) {
      return;
    }
    const { stats, position, weapon } = this.player;
    if (weapon.kind === 'aura') {
      // Pulses without a target too, so that it is always seen to be active.
      if (this.auraSystem.pulse(weapon)) {
        this.player.attack();
      }
      this.cooldown += 1 / stats.fireRate;
      return;
    }
    const target = this.findNearestEnemy(stats.range);
    if (!target) {
      // Stay ready, without banking the idle time as extra shots.
      this.cooldown = 0;
      return;
    }
    const { projectileCount } = stats;
    for (let i = 0; i < projectileCount; i++) {
      const angle = fanAngle(weapon, i, projectileCount);
      this.projectileSystem.spawn(weapon, stats, position, target.position, angle);
    }
    this.player.attack();
    // Added rather than assigned, so the frame overshoot does not slow the rate.
    this.cooldown += 1 / stats.fireRate;
  }

  private readonly evolveIfReady = (): void => {
    const { player } = this;
    const evolution = WEAPON_EVOLUTIONS.find((candidate) => player.stats.canEvolve(candidate));
    if (evolution) {
      player.evolveWeapon(evolution);
    }
  };

  private findNearestEnemy(range: number): Enemy | null {
    const origin = this.player.position;
    let nearest: Enemy | null = null;
    let nearestDistanceSq = range * range;
    for (const enemy of this.enemies) {
      const dx = enemy.position.x - origin.x;
      const dz = enemy.position.z - origin.z;
      const distanceSq = dx * dx + dz * dz;
      if (distanceSq <= nearestDistanceSq) {
        nearest = enemy;
        nearestDistanceSq = distanceSq;
      }
    }
    return nearest;
  }
}

/** The direction of one projectile of a shot, in radians off the target. */
function fanAngle(
  { pellets = 1, spread = 0 }: ProjectileWeapon,
  index: number,
  count: number,
): number {
  if (pellets === 1) {
    // One always flies straight: with an even number, the target would slip through the middle.
    return (index - Math.floor((count - 1) / 2)) * EXTRA_PROJECTILE_ANGLE;
  }
  // Additional pellets widen the fan instead of thinning it out.
  return (index - (count - 1) / 2) * (spread / (pellets - 1));
}
