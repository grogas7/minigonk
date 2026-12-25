import type { BuffDefinition } from '../data/buffs';
import type { CharacterDefinition } from '../data/characters';
import { BASE_ITEM_SLOTS } from '../data/items';
import type { ItemDefinition } from '../data/items';
import { META_UPGRADES } from '../data/metaUpgrades';
import { XP_ORB_MAGNET_RANGE } from '../data/pickups';
import { SYNERGIES } from '../data/synergies';
import type { SynergyDefinition, SynergyPart } from '../data/synergies';
import { TOMES } from '../data/tomes';
import type { TomeDefinition, TomeId } from '../data/tomes';
import type { UpgradableStats, UpgradeDefinition } from '../data/upgrades';
import { baseWeaponOf } from '../data/weaponEvolutions';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
import { CRIT_DAMAGE, weaponById } from '../data/weapons';
import type { WeaponDefinition } from '../data/weapons';

/** What the player has earned in earlier runs, or chosen before this one. */
export type Perks = {
  /** Of the permanent upgrades, by their ids. */
  readonly metaLevels: Readonly<Record<string, number>>;
  /** Of the tier. */
  readonly coinBonusPercent: number;
  /** Weapons that can be used at the same time. */
  readonly weaponSlots: number;
  /** Added to `BASE_ITEM_SLOTS`. */
  readonly extraItemSlots: number;
};

const NO_PERKS: Perks = {
  metaLevels: {},
  coinBonusPercent: 0,
  weaponSlots: 1,
  extraItemSlots: 0,
};

/** Everything that changes the stats, from which they are computed again after every change. */
type Sources = {
  readonly tomes: Map<TomeDefinition, number>;
  readonly items: Map<ItemDefinition, number>;
  readonly buffs: Set<BuffDefinition>;
  readonly weapons: WeaponDefinition[];
  /** Ids of those that have already happened. */
  readonly evolutions: Set<string>;
};

/**
 * The player's current stats, starting from the chosen character. Shared by
 * reference: read them when needed instead of caching, or upgrades are missed.
 */
export class PlayerStats implements UpgradableStats {
  damage = 0;
  fireRate = 0;
  moveSpeed = 0;
  maxHp = 0;
  hp = 0;
  coinBonusPercent = 0;
  critChance = 0;
  critDamage = CRIT_DAMAGE;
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
  itemSlots = 0;
  dashCooldown = 1;
  jumpHeight = 1;
  xpGain = 1;
  repair = 0;
  dodgeChance = 0;
  thorns = 0;
  lowHpDamage = 0;
  backstabDamage = 0;
  bossDamage = 0;
  slowedDamage = 0;
  magicShotInterval = 0;
  blastChance = 0;
  chillChance = 0;
  poisonChance = 0;
  poisonDamage = 1;

  private readonly character: CharacterDefinition;
  private readonly perks: Perks;
  private readonly sources: Sources;
  private activeSynergies: readonly SynergyDefinition[] = [];

  constructor(character: CharacterDefinition, perks: Perks = NO_PERKS, sources?: Sources) {
    this.character = character;
    this.perks = perks;
    this.sources = sources ?? {
      tomes: new Map(),
      items: new Map(),
      buffs: new Set(),
      weapons: [character.startingWeapon],
      evolutions: new Set(),
    };
    this.recompute();
  }

  /** In the order of their slots. The first one is in the hand. */
  get weapons(): readonly WeaponDefinition[] {
    return this.sources.weapons;
  }

  get weapon(): WeaponDefinition {
    return this.weapons[0] ?? this.character.startingWeapon;
  }

  /** Whose place another weapon would take, or null while there is a free slot. */
  get weaponToReplace(): WeaponDefinition | null {
    return this.weapons.length < this.perks.weaponSlots ? null : (this.weapons.at(-1) ?? null);
  }

  get items(): ReadonlyMap<ItemDefinition, number> {
    return this.sources.items;
  }

  /** Of the items and weapons that the player has now. */
  get synergies(): readonly SynergyDefinition[] {
    return this.activeSynergies;
  }

  /** Those that need this part, and whose other part is already there. */
  synergiesWith(part: SynergyPart): readonly SynergyDefinition[] {
    const isPart = ({ kind, id }: SynergyPart): boolean => kind === part.kind && id === part.id;
    return SYNERGIES.filter(
      ({ parts }) =>
        parts.some(isPart) &&
        parts.every((candidate) => isPart(candidate) || this.has(candidate)),
    );
  }

  /** How many of the slots are taken. */
  get usedItemSlots(): number {
    let count = 0;
    for (const { needsNoSlot = false } of this.items.keys()) {
      count += needsNoSlot ? 0 : 1;
    }
    return count;
  }

  /** The distance from which XP orbs fly to the player. */
  get magnetRange(): number {
    return XP_ORB_MAGNET_RANGE * this.pickupRange * this.rangeMult;
  }

  /** Share of the damage by enemies that the player does not take, from 0 to 1. */
  get damageReduction(): number {
    return 1 - this.damageTaken * (1 - this.armor);
  }

  /** Of one hit, before the factors of critical hits and explosions. */
  damageOf(weapon: WeaponDefinition): number {
    // Dividing first keeps the values exact when there are no upgrades.
    return (
      (this.damage / this.character.startingWeapon.damage) *
      weapon.damage *
      (1 + this.fireDamage)
    );
  }

  /** Shots or pulses per second. */
  fireRateOf(weapon: WeaponDefinition): number {
    return (this.fireRate / this.character.startingWeapon.fireRate) * weapon.fireRate;
  }

  /** How far a weapon reaches. An aura is an area, so its size counts too. */
  rangeOf(weapon: WeaponDefinition): number {
    return weapon.range * this.rangeMult * (weapon.kind === 'aura' ? this.areaSize : 1);
  }

  /** Projectiles, mines or whirls at a time, or those that lightning hits. An aura has none. */
  projectileCountOf(weapon: WeaponDefinition): number {
    switch (weapon.kind) {
      case 'aura':
        return 0;
      case 'projectile':
        return (weapon.pellets ?? 1) + this.quantity;
      case 'chain':
        return 1 + weapon.jumps + this.quantity;
      case 'mine':
      case 'orbit':
        return weapon.count + this.quantity;
    }
  }

  tomeLevel(id: TomeId): number {
    for (const [tome, level] of this.sources.tomes) {
      if (tome.id === id) {
        return level;
      }
    }
    return 0;
  }

  itemCount(item: ItemDefinition): number {
    return this.items.get(item) ?? 0;
  }

  /** Whether an item can be taken without giving another one away. */
  hasRoomFor(item: ItemDefinition): boolean {
    return (
      (item.needsNoSlot ?? false) ||
      this.itemCount(item) > 0 ||
      this.usedItemSlots < this.itemSlots
    );
  }

  /** An independent copy, to try out what an upgrade would change. */
  copy(): PlayerStats {
    const { tomes, items, buffs, weapons, evolutions } = this.sources;
    const copy = new PlayerStats(this.character, this.perks, {
      tomes: new Map(tomes),
      items: new Map(items),
      buffs: new Set(buffs),
      weapons: [...weapons],
      evolutions: new Set(evolutions),
    });
    copy.hp = this.hp;
    return copy;
  }

  applyUpgrade(upgrade: UpgradeDefinition): void {
    switch (upgrade.kind) {
      case 'weapon':
        this.addWeapon(weaponById(upgrade.weapon));
        return;
      case 'tome':
        this.sources.tomes.set(upgrade, this.tomeLevel(upgrade.id) + 1);
        this.recompute();
        return;
      case 'bonus':
        // Only once, so it is no source of the stats.
        upgrade.apply(this);
    }
  }

  /** Uses a free slot, or replaces `weaponToReplace`. */
  addWeapon(weapon: WeaponDefinition): void {
    const { weapons } = this.sources;
    if (this.weaponToReplace) {
      weapons.pop();
    }
    weapons.push(weapon);
    this.recompute();
  }

  addItem(item: ItemDefinition): void {
    this.sources.items.set(item, this.itemCount(item) + 1);
    this.recompute();
  }

  /** Takes all copies of an item away. */
  removeItem(item: ItemDefinition): void {
    this.sources.items.delete(item);
    this.recompute();
  }

  /** Has to be called when the perks have changed. */
  refresh(): void {
    this.recompute();
  }

  setBuff(buff: BuffDefinition, isActive: boolean): void {
    if (isActive) {
      this.sources.buffs.add(buff);
    } else {
      this.sources.buffs.delete(buff);
    }
    this.recompute();
  }

  hasEvolved({ id }: EvolutionDefinition): boolean {
    return this.sources.evolutions.has(id);
  }

  canEvolve(evolution: EvolutionDefinition): boolean {
    return (
      !this.hasEvolved(evolution) &&
      this.weapons.some(({ id }) => id === evolution.baseWeapon) &&
      this.tomeLevel(evolution.requiredTome) >= evolution.requiredTomeLevel
    );
  }

  /** Every evolution happens at most once per run. */
  evolve(evolution: EvolutionDefinition): void {
    const { weapons, evolutions } = this.sources;
    const slot = weapons.findIndex(({ id }) => id === evolution.baseWeapon);
    if (slot !== -1) {
      weapons[slot] = weaponById(evolution.evolvedWeapon);
      evolutions.add(evolution.id);
      this.recompute();
    }
  }

  private has({ kind, id }: SynergyPart): boolean {
    return kind === 'weapon'
      ? this.weapons.some((weapon) => baseWeaponOf(weapon.id) === id)
      : [...this.items.keys()].some((item) => item.id === id);
  }

  /**
   * Starts over from the character. Always in the same order, so that it does not matter when
   * something was found.
   */
  private recompute(): void {
    const { character, perks, sources } = this;
    const { baseStats, startingWeapon } = character;
    const previousMaxHp = this.maxHp;
    this.damage = startingWeapon.damage * (baseStats.power ?? 1);
    this.fireRate = startingWeapon.fireRate;
    this.moveSpeed = baseStats.moveSpeed;
    this.maxHp = baseStats.maxHp;
    this.coinBonusPercent = perks.coinBonusPercent;
    this.critChance = 0;
    this.critDamage = CRIT_DAMAGE;
    this.fireDamage = 0;
    this.areaSize = 1;
    this.quantity = 0;
    this.damageTaken = 1;
    this.armor = 0;
    this.rangeMult = 1;
    this.pickupRange = 1;
    this.luck = 0;
    this.lifesteal = 0;
    this.enemySpeed = 1;
    this.itemSlots = BASE_ITEM_SLOTS + perks.extraItemSlots;
    this.dashCooldown = 1;
    this.jumpHeight = 1;
    this.xpGain = 1;
    this.repair = 0;
    this.dodgeChance = 0;
    this.thorns = 0;
    this.lowHpDamage = 0;
    this.backstabDamage = 0;
    this.bossDamage = 0;
    this.slowedDamage = 0;
    this.magicShotInterval = 0;
    this.blastChance = 0;
    this.chillChance = 0;
    this.poisonChance = 0;
    this.poisonDamage = 1;

    character.passive.apply(this);
    for (const upgrade of META_UPGRADES) {
      upgrade.apply(this, perks.metaLevels[upgrade.id] ?? 0);
    }
    for (const tome of TOMES) {
      repeat(sources.tomes.get(tome) ?? 0, () => tome.apply(this));
    }
    for (const [item, count] of sources.items) {
      repeat(count, () => item.apply(this));
    }
    this.activeSynergies = SYNERGIES.filter(({ parts }) => parts.every((part) => this.has(part)));
    for (const synergy of this.activeSynergies) {
      synergy.apply(this);
    }
    for (const buff of sources.buffs) {
      buff.apply(this);
    }

    // More of it also heals that much. Less of it only takes what is above the new limit.
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - previousMaxHp));
  }
}

function repeat(count: number, action: () => void): void {
  for (let i = 0; i < count; i++) {
    action();
  }
}
