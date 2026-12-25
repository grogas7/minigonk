import type { CharacterDefinition } from '../data/characters';
import { XP_ORB_MAGNET_RANGE } from '../data/pickups';
import type { TomeId } from '../data/tomes';
import type { UpgradableStats, UpgradeDefinition } from '../data/upgrades';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
import { weaponById } from '../data/weapons';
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
  moveSpeed: number;
  maxHp: number;
  hp: number;
  coinBonusPercent = 0;
  critChance = 0;
  fireDamage = 0;
  areaSize = 1;
  quantity = 0;
  damageTaken = 1;
  armor = 0;
  rangeMult = 1;
  pickupRange = 1;
  luck = 0;
  lifesteal = 0;
  enemySpeed = 1;

  private readonly character: CharacterDefinition;
  /** Missing ones were never taken. */
  private readonly tomeLevels = new Map<TomeId, number>();
  private readonly evolutions = new Set<string>();

  constructor(character: CharacterDefinition) {
    const { baseStats, startingWeapon } = character;
    this.character = character;
    this.weapon = startingWeapon;
    this.damage = startingWeapon.damage;
    this.fireRate = startingWeapon.fireRate;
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

  /** How far the weapon reaches. An aura is an area, so its size counts too. */
  get range(): number {
    const { weapon, rangeMult, areaSize } = this;
    return weapon.range * rangeMult * (weapon.kind === 'aura' ? areaSize : 1);
  }

  /** Per shot. An aura fires none. */
  get projectileCount(): number {
    return this.weapon.kind === 'projectile' ? (this.weapon.pellets ?? 1) + this.quantity : 0;
  }

  /** The distance from which XP orbs fly to the player. */
  get magnetRange(): number {
    return XP_ORB_MAGNET_RANGE * this.pickupRange * this.rangeMult;
  }

  /** Share of the damage by enemies that the player does not take, from 0 to 1. */
  get damageReduction(): number {
    return 1 - this.damageTaken * (1 - this.armor);
  }

  tomeLevel(id: TomeId): number {
    return this.tomeLevels.get(id) ?? 0;
  }

  /** An independent copy, to try out what an upgrade would change. */
  copy(): PlayerStats {
    return Object.assign(new PlayerStats(this.character), this, {
      tomeLevels: new Map(this.tomeLevels),
      evolutions: new Set(this.evolutions),
    });
  }

  applyUpgrade(upgrade: UpgradeDefinition): void {
    if (upgrade.kind === 'weapon') {
      this.equipWeapon(weaponById(upgrade.weapon));
      return;
    }
    upgrade.apply(this);
    if (upgrade.kind === 'tome') {
      this.tomeLevels.set(upgrade.id, this.tomeLevel(upgrade.id) + 1);
    }
  }

  hasEvolved({ id }: EvolutionDefinition): boolean {
    return this.evolutions.has(id);
  }

  canEvolve(evolution: EvolutionDefinition): boolean {
    return (
      !this.hasEvolved(evolution) &&
      this.currentWeaponId === evolution.baseWeapon &&
      this.tomeLevel(evolution.requiredTome) >= evolution.requiredTomeLevel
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
    this.weapon = weapon;
  }
}
