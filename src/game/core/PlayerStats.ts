import type { CharacterDefinition, CharacterStats } from '../data/characters';
import type { PassiveId, UpgradableStats, UpgradeDefinition } from '../data/upgrades';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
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
  critChance = 0;
  fireDamage = 0;
  damageTaken = 1;
  pickupRange = 1;
  enemySpeed = 1;

  private readonly baseStats: CharacterStats;
  /** How often each passive was taken during the run. Missing ones were never taken. */
  readonly passiveLevels: Partial<Record<PassiveId, number>> = {};
  private readonly evolutions = new Set<string>();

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

  get currentWeaponId(): string {
    return this.weapon.id;
  }

  passiveLevel(id: PassiveId): number {
    return this.passiveLevels[id] ?? 0;
  }

  /** Changes the stats and counts passives. Unlocked weapons are equipped separately. */
  applyUpgrade({ apply, passiveId }: UpgradeDefinition): void {
    apply?.(this);
    if (passiveId !== undefined) {
      this.passiveLevels[passiveId] = this.passiveLevel(passiveId) + 1;
    }
  }

  hasEvolved({ id }: EvolutionDefinition): boolean {
    return this.evolutions.has(id);
  }

  canEvolve(evolution: EvolutionDefinition): boolean {
    return (
      !this.hasEvolved(evolution) &&
      this.currentWeaponId === evolution.baseWeapon &&
      this.passiveLevel(evolution.requiredPassive) >= evolution.requiredPassiveLevel
    );
  }

  /** Every evolution happens at most once per run. */
  evolve(evolution: EvolutionDefinition, weapon: WeaponDefinition): void {
    this.evolutions.add(evolution.id);
    this.equipWeapon(weapon);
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
