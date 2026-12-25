import type { IconId } from './icons';
import type { UpgradableStats } from './upgrades';

export type ItemRarity = 'common' | 'rare' | 'epic';

export type RarityDefinition = {
  /** Share of the items found without any luck; all of them add up to 1. */
  readonly chance: number;
  readonly color: number;
};

export const RARITIES: Readonly<Record<ItemRarity, RarityDefinition>> = {
  common: { chance: 0.6, color: 0xb8c4cc },
  rare: { chance: 0.3, color: 0x3d9bff },
  epic: { chance: 0.1, color: 0xc65bff },
};

/** A find that helps for the rest of the run. Finding it again adds its effect again. */
export type ItemDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly rarity: ItemRarity;
  readonly icon: IconId;
  readonly apply: (stats: UpgradableStats) => void;
};

export const ITEMS: readonly ItemDefinition[] = [
  {
    id: 'swift-shoes',
    name: 'Hızlı Ayakkabı',
    description: '+%15 hareket hızı',
    rarity: 'common',
    icon: 'boots',
    apply: (stats) => {
      stats.moveSpeed *= 1.15;
    },
  },
  {
    id: 'blood-stone',
    name: 'Kan Taşı',
    description: '+25 maksimum can ve 25 can',
    rarity: 'common',
    icon: 'ruby',
    apply: (stats) => {
      stats.maxHp += 25;
      stats.hp += 25;
    },
  },
  {
    id: 'magnet',
    name: 'Mıknatıs',
    description: '+%50 XP çekim menzili',
    rarity: 'common',
    icon: 'magnet',
    apply: (stats) => {
      stats.pickupRange *= 1.5;
    },
  },
  {
    id: 'keen-aim',
    name: 'Keskin Nişan',
    description: '+%20 hasar',
    rarity: 'rare',
    icon: 'target',
    apply: (stats) => {
      stats.damage *= 1.2;
    },
  },
  {
    id: 'golden-compass',
    name: 'Altın Pusula',
    description: '+%25 altın kazanımı',
    rarity: 'rare',
    icon: 'compass',
    apply: (stats) => {
      stats.coinBonusPercent += 25;
    },
  },
  {
    id: 'critical-eye',
    name: 'Kritik Göz',
    description: '+%10 ihtimalle 2 kat hasar',
    rarity: 'rare',
    icon: 'eye',
    apply: (stats) => {
      stats.critChance += 0.1;
    },
  },
  {
    id: 'armor',
    name: 'Zırh',
    description: '-%15 alınan hasar',
    rarity: 'rare',
    icon: 'helmet',
    apply: (stats) => {
      stats.damageTaken *= 0.85;
    },
  },
  {
    id: 'fire-rate-charm',
    name: 'Atış Hızı Tılsımı',
    description: '+%15 atış hızı',
    rarity: 'rare',
    icon: 'amulet',
    apply: (stats) => {
      stats.fireRate *= 1.15;
    },
  },
  {
    id: 'ice-heart',
    name: 'Buz Kalbi',
    description: 'Düşmanlar %10 yavaşlar',
    rarity: 'epic',
    icon: 'ice-heart',
    apply: (stats) => {
      stats.enemySpeed *= 0.9;
    },
  },
  {
    id: 'fire-spirit',
    name: 'Ateş Ruhu',
    description: 'Silahın %20 ekstra hasar verir',
    rarity: 'epic',
    icon: 'flame',
    apply: (stats) => {
      stats.fireDamage += 0.2;
    },
  },
];

/** A chest opens by itself once the player is this close. */
export const CHEST_OPEN_DISTANCE = 2; // Units.
/** Share of the chests that hold a skill instead of an item. */
export const CHEST_SKILL_CHANCE = 0.25;
