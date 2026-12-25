import type { CharacterDefinition } from '../data/characters';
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
  moveSpeed: number;
  maxHp: number;
  hp: number;
  projectileSpeed = 1;
  coinBonusPercent = 0;
  critChance = 0;
  fireDamage = 0;
  damageTaken = 1;
  pickupRange = 1;
  enemySpeed = 1;

  /** How often each passive was taken during the run. Missing ones were never taken. */
  readonly passiveLevels: Partial<Record<PassiveId, number>> = {};
  private readonly evolutions = new Set<string>();

  constructor({ baseStats, startingWeapon }: CharacterDefinition) {
    this.weapon = startingWeapon;
    this.damage = startingWeapon.damage;
    this.fireRate = startingWeapon.fireRate;
    this.range = startingWeapon.range;
    this.moveSpeed = baseStats.moveSpeed;
    this.maxHp = baseStats.maxHp;
    this.hp = baseStats.maxHp;
  }

  get currentWeaponId(): string {
    return this.weapon.id;
  }

  /** Of one hit, before the factors of critical hits and explosions. */
  get hitDamage(): number {
    return this.damage * (1 + this.fireDamage);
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
    const { weapon: previous } = this;
    // Dividing first keeps the values exact when there are no upgrades.
    this.damage = (this.damage / previous.damage) * weapon.damage;
    this.fireRate = (this.fireRate / previous.fireRate) * weapon.fireRate;
    this.range = (this.range / previous.range) * weapon.range;
    this.weapon = weapon;
  }
}
