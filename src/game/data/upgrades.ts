/**
 * The stats an upgrade or item may change. Declared here because `data` cannot import
 * from `core`; `PlayerStats` implements it.
 */
export type UpgradableStats = {
  damage: number;
  fireRate: number; // Shots or pulses per second.
  /** Factor on the speed of the weapon's projectiles. */
  projectileSpeed: number;
  moveSpeed: number; // Units per second.
  maxHp: number;
  hp: number;
  /** Extra coins earned. An integer, so that coin totals stay exact. */
  coinBonusPercent: number;
  /** Of every hit by the weapon, from 0 to 1. */
  critChance: number;
  /** Added to the damage of the weapon, as a share of it. */
  fireDamage: number;
  /** Factor on the damage the player takes. */
  damageTaken: number;
  /** Factor on the distance from which XP orbs fly to the player. */
  pickupRange: number;
  /** Factor on the speed of all enemies. */
  enemySpeed: number;
};

/** Upgrades whose levels are counted during a run, for `weaponEvolutions.ts`. */
export type PassiveId =
  | 'damage_up'
  | 'firerate_up'
  | 'movespeed_up'
  | 'maxhp_up'
  | 'projectilespeed_up';

export type UpgradeDefinition = {
  readonly id: string;
  /** Set for passives, which can be taken again and again. */
  readonly passiveId?: PassiveId;
  readonly name: string;
  readonly description: string;
  readonly apply?: (stats: UpgradableStats) => void;
  /** Id of the weapon that replaces the current one, see `weapons.ts`. */
  readonly weaponUnlock?: string;
  /** Not offered with a weapon that fires none. */
  readonly needsProjectiles?: boolean;
  /** Player level from which the upgrade is offered. Defaults to the start. */
  readonly minLevel?: number;
};

/** Early levels build up the starting weapon before it can be replaced. */
const WEAPON_UNLOCK_LEVEL = 5;

/** Cards offered per level-up. */
export const UPGRADE_CHOICE_COUNT = 3;

export const UPGRADES: readonly UpgradeDefinition[] = [
  {
    id: 'damage',
    passiveId: 'damage_up',
    name: 'Hasar +%20',
    description: 'Silahın daha fazla hasar verir.',
    apply: (stats) => {
      stats.damage *= 1.2;
    },
  },
  {
    id: 'fire-rate',
    passiveId: 'firerate_up',
    name: 'Atış hızı +%25',
    description: 'Silahın daha sık vurur.',
    apply: (stats) => {
      stats.fireRate *= 1.25;
    },
  },
  {
    id: 'move-speed',
    passiveId: 'movespeed_up',
    name: 'Hareket hızı +%15',
    description: 'Daha hızlı koşarsın.',
    apply: (stats) => {
      stats.moveSpeed *= 1.15;
    },
  },
  {
    id: 'max-hp',
    passiveId: 'maxhp_up',
    name: 'Maks HP +20',
    description: 'Maksimum canın artar ve 20 can yenilersin.',
    apply: (stats) => {
      stats.maxHp += 20;
      stats.hp += 20;
    },
  },
  {
    id: 'projectile-speed',
    passiveId: 'projectilespeed_up',
    name: 'Mermi hızı +%30',
    description: 'Mermilerin hedefe daha çabuk ulaşır.',
    needsProjectiles: true,
    apply: (stats) => {
      stats.projectileSpeed *= 1.3;
    },
  },
  {
    id: 'unlock-shotgun',
    name: 'Shotgun Aç',
    description: 'Silahının yerine geçer: kısa menzilde yayılan 6 saçma atar.',
    weaponUnlock: 'shotgun',
    minLevel: WEAPON_UNLOCK_LEVEL,
  },
  {
    id: 'unlock-laser',
    name: 'Laser Aç',
    description: 'Silahının yerine geçer: çok hızlı ateş eder, 2 düşmanı delip geçer.',
    weaponUnlock: 'laser',
    minLevel: WEAPON_UNLOCK_LEVEL,
  },
];
