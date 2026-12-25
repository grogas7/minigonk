import type { IconId } from './icons';
import type { ItemRarity } from './items';
import { TOMES } from './tomes';
import type { TomeDefinition } from './tomes';
import { FOUND_WEAPONS } from './weapons';

/**
 * The stats that everything in a run may change, such as upgrades and items. Declared here because
 * `data` cannot import from `core`; `PlayerStats` implements it. It computes them again after every
 * change, so an `apply` must only depend on the stats that it gets.
 */
export type UpgradableStats = {
  /** Of the starting weapon. Those of any other weapon change in proportion. */
  damage: number;
  fireRate: number; // Shots or pulses per second.
  moveSpeed: number; // Units per second.
  /** The HP follow a higher maximum by themselves. */
  maxHp: number;
  /** Only for what helps once, see `BonusDefinition`. */
  hp: number;
  /** Extra coins earned. An integer, so that coin totals stay exact. */
  coinBonusPercent: number;
  /** Of every hit by the weapon, from 0 to 1. */
  critChance: number;
  /** Factor on the damage of a critical hit. */
  critDamage: number;
  /** Added to the damage of the weapon, as a share of it. */
  fireDamage: number;
  /** Factor on the size of projectiles, explosions and auras. */
  areaSize: number;
  /** Projectiles added to every shot. */
  quantity: number;
  /** Factor on the damage the player takes. */
  damageTaken: number;
  /** Share of the remaining damage that is kept away, from 0 to 1. */
  armor: number;
  /** Factor on the range of the weapon, and on the distance from which XP orbs come. */
  rangeMult: number;
  /** Factor on the distance from which XP orbs fly to the player. */
  pickupRange: number;
  /**
   * The chance of an elite to leave a chest, from 0 to 1, and the share by which better items
   * become more likely.
   */
  luck: number;
  /** Share of the HP taken from the enemies that the player gets. */
  lifesteal: number;
  /** Factor on the speed of all enemies. */
  enemySpeed: number;
  /** How many kinds of items the player can carry. */
  itemSlots: number;
  /** Factor on the time from one dash to the next. */
  dashCooldown: number;
  /** Factor on how high a jump goes. */
  jumpHeight: number;
  /** Factor on all XP. */
  xpGain: number;
  /** HP that come back every `REPAIR_INTERVAL`. */
  repair: number;
  /** Chance to take no damage from a hit, from 0 to 1. */
  dodgeChance: number;
  /** Damage to everyone who touches the player. */
  thorns: number;
  /** Added to the damage while the player has little HP left, as a share of it. */
  lowHpDamage: number;
  /** The same for hits that come from behind the enemy. */
  backstabDamage: number;
  /** The same against bosses and elites. */
  bossDamage: number;
  /** The same against enemies that a weapon has slowed down. */
  slowedDamage: number;
  /** Every shot with this number comes with a magic missile. 0 for none. */
  magicShotInterval: number;
  /** Chances of a hit to do more than damage, from 0 to 1. */
  blastChance: number;
  chillChance: number;
  poisonChance: number;
  /** Factor on the damage of every poison that the player causes. */
  poisonDamage: number;
};

/** What the screens can show about the stats, see `ui/statLines.ts`. */
export type StatId =
  | 'weapon'
  | 'damage'
  | 'fireRate'
  | 'range'
  | 'projectileCount'
  | 'critChance'
  | 'areaSize'
  | 'hp'
  | 'maxHp'
  | 'moveSpeed'
  | 'damageReduction'
  | 'magnetRange'
  | 'luck'
  | 'lifesteal';

/** Fills a free slot, or replaces the weapon in the last one. */
export type WeaponUnlock = {
  readonly kind: 'weapon';
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
  /** Id of the weapon, see `weapons.ts`. */
  readonly weapon: string;
  readonly rarity: ItemRarity;
  /** Player level from which it is offered. */
  readonly minLevel: number;
};

/** Helps once. */
export type BonusDefinition = {
  readonly kind: 'bonus';
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
  readonly shownStats: readonly StatId[];
  readonly apply: (stats: UpgradableStats) => void;
};

export type UpgradeDefinition = TomeDefinition | WeaponUnlock | BonusDefinition;

/** Early levels build up the starting weapon before it can be replaced. */
const WEAPON_UNLOCK_LEVEL = 5;

/**
 * How often a weapon is offered compared to a tome. There are about as many weapons as tomes, which
 * would leave too little room for those that a build needs.
 */
export const WEAPON_OFFER_WEIGHTS: Readonly<Record<ItemRarity, number>> = {
  common: 0.4,
  rare: 0.26,
  epic: 0.14,
};

/** Offered per level-up. */
export const UPGRADE_CHOICE_COUNT = 3;

/** How many offers the player can remove for the rest of a run. */
export const BANISH_COUNT = 2;

const REROLL_COST = { base: 10, step: 10 }; // Coins.

/** Coins for other offers. Every reroll makes the next one of the run more expensive. */
export function rerollCost(previousRerolls: number): number {
  return REROLL_COST.base + previousRerolls * REROLL_COST.step;
}

const WEAPON_UNLOCKS: readonly WeaponUnlock[] = FOUND_WEAPONS.map(
  ({ id, name, description, icon, rarity }) => ({
    kind: 'weapon',
    id: `unlock-${id}`,
    name,
    description,
    icon,
    weapon: id,
    rarity,
    minLevel: WEAPON_UNLOCK_LEVEL,
  }),
);

export const UPGRADES: readonly UpgradeDefinition[] = [...TOMES, ...WEAPON_UNLOCKS];

/** Offered once nothing else is left, or a level-up in a very long run would have no way out. */
export const LAST_RESORT: BonusDefinition = {
  kind: 'bonus',
  id: 'feast',
  name: 'Ziyafet',
  description: 'Tüm canını yeniler.',
  icon: 'drumstick',
  shownStats: ['hp'],
  apply: (stats) => {
    stats.hp = stats.maxHp;
  },
};
