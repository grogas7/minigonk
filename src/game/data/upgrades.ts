import type { IconId } from './icons';
import { TOMES } from './tomes';
import type { TomeDefinition } from './tomes';
import { BANANARANG, LASER, SHOTGUN } from './weapons';

/**
 * The stats an upgrade or item may change. Declared here because `data` cannot import
 * from `core`; `PlayerStats` implements it.
 */
export type UpgradableStats = {
  damage: number;
  fireRate: number; // Shots or pulses per second.
  moveSpeed: number; // Units per second.
  maxHp: number;
  hp: number;
  /** Extra coins earned. An integer, so that coin totals stay exact. */
  coinBonusPercent: number;
  /** Of every hit by the weapon, from 0 to 1. */
  critChance: number;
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

/** Replaces the current weapon. */
export type WeaponUnlock = {
  readonly kind: 'weapon';
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
  /** Id of the weapon, see `weapons.ts`. */
  readonly weapon: string;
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

/** Offered per level-up. */
export const UPGRADE_CHOICE_COUNT = 3;

/** How many offers the player can remove for the rest of a run. */
export const BANISH_COUNT = 2;

const REROLL_COST = { base: 10, step: 10 }; // Coins.

/** Coins for other offers. Every reroll makes the next one of the run more expensive. */
export function rerollCost(previousRerolls: number): number {
  return REROLL_COST.base + previousRerolls * REROLL_COST.step;
}

const WEAPON_UNLOCKS: readonly WeaponUnlock[] = [
  {
    kind: 'weapon',
    id: 'unlock-shotgun',
    name: SHOTGUN.name,
    description: 'Silahının yerine geçer: kısa menzilde yayılan 6 saçma atar.',
    icon: SHOTGUN.icon,
    weapon: SHOTGUN.id,
    minLevel: WEAPON_UNLOCK_LEVEL,
  },
  {
    kind: 'weapon',
    id: 'unlock-laser',
    name: LASER.name,
    description: 'Silahının yerine geçer: çok hızlı ateş eder, 2 düşmanı delip geçer.',
    icon: LASER.icon,
    weapon: LASER.id,
    minLevel: WEAPON_UNLOCK_LEVEL,
  },
  {
    kind: 'weapon',
    id: 'unlock-bananarang',
    name: BANANARANG.name,
    description: 'Silahının yerine geçer: muz herkesi delip geçer, dönerken bir daha vurur.',
    icon: BANANARANG.icon,
    weapon: BANANARANG.id,
    minLevel: WEAPON_UNLOCK_LEVEL,
  },
];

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
