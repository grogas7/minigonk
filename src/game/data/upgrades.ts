/**
 * The stats an upgrade may change. Declared here because `data` cannot import
 * from `core`; `PlayerStats` implements it.
 */
export type UpgradableStats = {
  damage: number;
  fireRate: number; // Shots per second.
  projectileSpeed: number; // Units per second.
  moveSpeed: number; // Units per second.
  maxHp: number;
  hp: number;
  /** Extra coins earned. An integer, so that coin totals stay exact. */
  coinBonusPercent: number;
};

export type UpgradeDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly apply?: (stats: UpgradableStats) => void;
  /** Id of the weapon that replaces the current one, see `weapons.ts`. */
  readonly weaponUnlock?: string;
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
    name: 'Hasar +%20',
    description: 'Mermilerin daha fazla hasar verir.',
    apply: (stats) => {
      stats.damage *= 1.2;
    },
  },
  {
    id: 'fire-rate',
    name: 'Atış hızı +%25',
    description: 'Silahın daha sık ateş eder.',
    apply: (stats) => {
      stats.fireRate *= 1.25;
    },
  },
  {
    id: 'move-speed',
    name: 'Hareket hızı +%15',
    description: 'Daha hızlı koşarsın.',
    apply: (stats) => {
      stats.moveSpeed *= 1.15;
    },
  },
  {
    id: 'max-hp',
    name: 'Maks HP +20',
    description: 'Maksimum canın artar ve 20 can yenilersin.',
    apply: (stats) => {
      stats.maxHp += 20;
      stats.hp += 20;
    },
  },
  {
    id: 'projectile-speed',
    name: 'Mermi hızı +%30',
    description: 'Mermilerin hedefe daha çabuk ulaşır.',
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
