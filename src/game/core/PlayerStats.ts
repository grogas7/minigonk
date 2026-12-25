import type { CharacterDefinition, CharacterStats } from '../data/characters';
import type { UpgradableStats } from '../data/upgrades';
import type { WeaponDefinition } from '../data/weapons';

/**
 * The player's current stats, starting from the chosen character. Shared by
 * reference: read them when needed instead of caching, or upgrades are missed.
 */
export class PlayerStats implements UpgradableStats {
  /** The equipped weapon; change it through `equipWeapon`. */
  weapon: WeaponDefinition;
  damage: number;
  fireRate: number;
  range: number;
  projectileSpeed: number;
  moveSpeed: number;
  maxHp: number;
  hp: number;
  coinBonusPercent = 0;

  private readonly baseStats: CharacterStats;

  constructor({ baseStats, startingWeapon }: CharacterDefinition) {
    this.baseStats = baseStats;
    this.weapon = startingWeapon;
    this.damage = startingWeapon.damage ?? baseStats.damage;
    this.fireRate = startingWeapon.fireRate ?? baseStats.fireRate;
    this.range = startingWeapon.range ?? baseStats.range;
    this.projectileSpeed = startingWeapon.projectileSpeed;
    this.moveSpeed = baseStats.moveSpeed;
    this.maxHp = baseStats.maxHp;
    this.hp = baseStats.maxHp;
  }

  /** Replaces the weapon. Upgrades carry over as a ratio to the old weapon's values. */
  equipWeapon(weapon: WeaponDefinition): void {
    const { baseStats, weapon: previous } = this;
    // Dividing first keeps the values exact when there are no upgrades.
    this.damage =
      (this.damage / (previous.damage ?? baseStats.damage)) * (weapon.damage ?? baseStats.damage);
    this.fireRate =
      (this.fireRate / (previous.fireRate ?? baseStats.fireRate)) *
      (weapon.fireRate ?? baseStats.fireRate);
    this.range =
      (this.range / (previous.range ?? baseStats.range)) * (weapon.range ?? baseStats.range);
    this.projectileSpeed =
      (this.projectileSpeed / previous.projectileSpeed) * weapon.projectileSpeed;
    this.weapon = weapon;
  }
}
