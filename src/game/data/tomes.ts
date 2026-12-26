import type { IconId } from './icons';
import type { StatId, UpgradableStats } from './upgrades';

export type TomeId =
  | 'damage'
  | 'fire-rate'
  | 'crit'
  | 'area'
  | 'quantity'
  | 'health'
  | 'armor'
  | 'range'
  | 'luck'
  | 'vampire';

/** Offered on level-ups. Every level of a tome applies its effect once more. */
export type TomeDefinition = {
  readonly kind: 'tome';
  readonly id: TomeId;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
  readonly maxLevel: number;
  /** Compared in the offer, before and after. */
  readonly shownStats: readonly StatId[];
  /** Not offered with a weapon that fires none. */
  readonly needsProjectiles?: boolean;
  readonly apply: (stats: UpgradableStats) => void;
};

export const TOMES: readonly TomeDefinition[] = [
  {
    kind: 'tome',
    id: 'damage',
    name: 'Hasar Kitabı',
    description: 'Silahın %10 daha fazla hasar verir.',
    icon: 'tome-damage',
    maxLevel: 5,
    shownStats: ['damage'],
    apply: (stats) => {
      stats.damage *= 1.1;
    },
  },
  {
    kind: 'tome',
    id: 'fire-rate',
    name: 'Hız Kitabı',
    description: 'Silahın %10 daha sık vurur.',
    icon: 'tome-fire-rate',
    maxLevel: 5,
    shownStats: ['fireRate'],
    apply: (stats) => {
      stats.fireRate *= 1.1;
    },
  },
  {
    kind: 'tome',
    id: 'crit',
    name: 'Keskinlik Kitabı',
    description: '+%8 ihtimalle 2 kat hasar vurursun.',
    icon: 'tome-crit',
    maxLevel: 5,
    shownStats: ['critChance'],
    apply: (stats) => {
      stats.critChance += 0.08;
    },
  },
  {
    kind: 'tome',
    id: 'area',
    name: 'Büyüklük Kitabı',
    description: 'Mermilerin, patlamaların ve auran %15 büyür.',
    icon: 'tome-area',
    maxLevel: 5,
    shownStats: ['areaSize'],
    apply: (stats) => {
      stats.areaSize += 0.15;
    },
  },
  {
    kind: 'tome',
    id: 'quantity',
    name: 'Çokluk Kitabı',
    description: 'Her atışta 1 mermi, mayın, hortum veya yıldırım hedefi daha.',
    icon: 'tome-quantity',
    maxLevel: 5,
    shownStats: ['projectileCount'],
    needsProjectiles: true,
    apply: (stats) => {
      stats.quantity += 1;
    },
  },
  {
    kind: 'tome',
    id: 'health',
    name: 'Can Kitabı',
    description: 'Maksimum canın 25 artar ve 25 can yenilersin.',
    icon: 'tome-health',
    maxLevel: 5,
    shownStats: ['maxHp'],
    apply: (stats) => {
      stats.maxHp += 25;
    },
  },
  {
    kind: 'tome',
    id: 'armor',
    name: 'Zırh Kitabı',
    description: 'Aldığın hasar %5 azalır.',
    icon: 'tome-armor',
    maxLevel: 5,
    shownStats: ['damageReduction'],
    apply: (stats) => {
      stats.armor += 0.05;
    },
  },
  {
    kind: 'tome',
    id: 'range',
    name: 'Menzil Kitabı',
    description: 'Silahın %10 daha uzağa erişir, XP %10 daha uzaktan gelir.',
    icon: 'tome-range',
    maxLevel: 5,
    shownStats: ['range', 'magnetRange'],
    apply: (stats) => {
      stats.rangeMult += 0.1;
    },
  },
  {
    kind: 'tome',
    id: 'luck',
    name: 'Şans Kitabı',
    description: 'Elitler +%15 ihtimalle sandık düşürür, nadir eşyalar %15 sıklaşır.',
    icon: 'tome-luck',
    maxLevel: 5,
    shownStats: ['luck'],
    apply: (stats) => {
      stats.luck += 0.15;
    },
  },
  {
    kind: 'tome',
    id: 'vampire',
    name: 'Vampir Kitabı',
    description: 'Vurduğun canın %2’si sana geçer, saniyede en çok maks. canının %1’i.',
    icon: 'tome-vampire',
    maxLevel: 5,
    shownStats: ['lifesteal'],
    apply: (stats) => {
      stats.lifesteal += 0.02;
    },
  },
];
