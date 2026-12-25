import type { EventBus } from '../core/EventBus';
import { WEAPON_EVOLUTIONS } from '../data/weaponEvolutions';
import { EXTRA_PROJECTILE_ANGLE, MAGIC_MISSILE } from '../data/weapons';
import type { ProjectileWeapon, WeaponDefinition } from '../data/weapons';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { AuraSystem } from './AuraSystem';
import type { CombatSystem } from './CombatSystem';
import type { LightningSystem } from './LightningSystem';
import type { MineSystem } from './MineSystem';
import type { ProjectileSystem } from './ProjectileSystem';

const MAX_DT = 1 / 30;

/** Whatever carries out what the weapons do. Whirls need no trigger, see `OrbitSystem`. */
export type WeaponSystems = {
  readonly projectiles: ProjectileSystem;
  readonly auras: AuraSystem;
  readonly mines: MineSystem;
  readonly lightning: LightningSystem;
};

/** Uses the player's weapons, each at its own pace, and evolves them on level-ups. */
export class WeaponSystem {
  private readonly player: Player;
  private readonly combat: CombatSystem;
  private readonly systems: WeaponSystems;
  /** Seconds until each weapon can be used again. */
  private readonly cooldowns = new Map<WeaponDefinition, number>();
  /** Of all weapons together, for the magic missiles. */
  private shots = 0;

  constructor(
    player: Player,
    combat: CombatSystem,
    systems: WeaponSystems,
    events: EventBus<GameEvents>,
  ) {
    this.player = player;
    this.combat = combat;
    this.systems = systems;
    events.on('player:levelup', this.evolveIfReady);
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    const { stats } = this.player;
    for (const weapon of stats.weapons) {
      const cooldown = (this.cooldowns.get(weapon) ?? 0) - step;
      if (cooldown > 0) {
        this.cooldowns.set(weapon, cooldown);
      } else {
        // Added rather than assigned, so the frame overshoot does not slow the rate. Without a
        // target it stays ready, without banking the idle time as extra shots.
        const wasUsed = this.use(weapon);
        this.cooldowns.set(weapon, wasUsed ? cooldown + 1 / stats.fireRateOf(weapon) : 0);
      }
    }
  }

  /** Returns whether there was a reason to use it. */
  private use(weapon: WeaponDefinition): boolean {
    const { stats, position } = this.player;
    if (weapon.kind === 'orbit') {
      return false;
    }
    if (weapon.kind === 'aura') {
      // Pulses without a target too, so that it is always seen to be active.
      if (this.systems.auras.pulse(weapon)) {
        this.finishShot(weapon);
      }
      return true;
    }
    const target = this.combat.findNearest(position, stats.rangeOf(weapon));
    if (!target) {
      return false;
    }
    switch (weapon.kind) {
      case 'projectile':
        this.fire(weapon, target.position);
        break;
      case 'chain':
        this.systems.lightning.strike(weapon, target);
        break;
      case 'mine':
        this.systems.mines.drop(weapon);
    }
    this.finishShot(weapon);
    return true;
  }

  private fire(weapon: ProjectileWeapon, target: Player['position']): void {
    const { stats, position } = this.player;
    const count = stats.projectileCountOf(weapon);
    for (let i = 0; i < count; i++) {
      const angle = fanAngle(weapon, i, count);
      this.systems.projectiles.spawn(weapon, stats, position, target, angle);
    }
  }

  /** Moves the arms, and lets a magic missile follow if it is its turn. */
  private finishShot(weapon: WeaponDefinition): void {
    const { stats, position } = this.player;
    this.player.attack(weapon);
    this.shots++;
    if (stats.magicShotInterval === 0 || this.shots % stats.magicShotInterval !== 0) {
      return;
    }
    const target = this.combat.findNearest(position, stats.rangeOf(MAGIC_MISSILE));
    if (target) {
      this.systems.projectiles.spawn(MAGIC_MISSILE, stats, position, target.position, 0);
    }
  }

  /** One at a time, because every level only shows a single evolution. */
  private readonly evolveIfReady = (): void => {
    const { player } = this;
    const evolution = WEAPON_EVOLUTIONS.find((candidate) => player.stats.canEvolve(candidate));
    if (evolution) {
      player.evolveWeapon(evolution);
    }
  };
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
