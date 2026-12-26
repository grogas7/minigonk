import type { IconId } from './icons';
import type { UpgradableStats } from './upgrades';

/** A permanent upgrade, bought between runs and applied at the start of each one. */
export type MetaUpgradeDefinition = {
  readonly id: string;
  readonly name: string;
  readonly icon: IconId;
  readonly description: string;
  readonly maxLevel: number;
  readonly baseCost: number; // Coins for the first level.
  readonly costMultiplier: number; // Per level already owned.
  readonly apply: (stats: UpgradableStats, level: number) => void;
};

export const META_UPGRADES: readonly MetaUpgradeDefinition[] = [
  {
    id: 'starting-damage',
    name: 'Başlangıç Hasarı',
    icon: 'sword',
    description: 'Seviye başına +%15 hasar.',
    maxLevel: 5,
    baseCost: 30,
    costMultiplier: 2,
    apply: (stats, level) => {
      // A share, because all weapons follow the starting weapon in proportion. A fixed amount would
      // multiply everything for those who start with many weak hits.
      stats.damage *= 1 + 0.15 * level;
    },
  },
  {
    id: 'starting-hp',
    name: 'Başlangıç Canı',
    icon: 'heart',
    description: 'Seviye başına +15 maksimum can.',
    maxLevel: 5,
    baseCost: 25,
    costMultiplier: 2,
    apply: (stats, level) => {
      stats.maxHp += 15 * level;
    },
  },
  {
    id: 'move-speed',
    name: 'Hareket Hızı',
    icon: 'boots',
    description: 'Seviye başına +%5 hareket hızı.',
    maxLevel: 5,
    baseCost: 25,
    costMultiplier: 2,
    apply: (stats, level) => {
      stats.moveSpeed *= 1 + 0.05 * level;
    },
  },
  {
    id: 'coin-bonus',
    name: 'Altın Şansı',
    icon: 'coins',
    description: 'Seviye başına +%20 altın kazanımı.',
    maxLevel: 5,
    baseCost: 40,
    costMultiplier: 2,
    apply: (stats, level) => {
      stats.coinBonusPercent += 20 * level;
    },
  },
];

/** Coins needed to advance from `currentLevel` to the next one. */
export function metaUpgradeCost(
  { baseCost, costMultiplier }: MetaUpgradeDefinition,
  currentLevel: number,
): number {
  // Rounded, because a fractional multiplier must not lead to fractional coins.
  return Math.round(baseCost * costMultiplier ** currentLevel);
}
