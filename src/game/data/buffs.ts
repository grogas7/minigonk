import type { IconId } from './icons';
import type { UpgradableStats } from './upgrades';

/** Changes the stats for a while. Gaining it again only starts its time anew. */
export type BuffDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
  readonly color: number;
  readonly duration: number; // Seconds.
  readonly apply: (stats: UpgradableStats) => void;
};

/** A moai grants one of these at random. */
export const MOAI_BUFFS: readonly BuffDefinition[] = [
  {
    id: 'moai-strength',
    name: 'Moai Gücü',
    description: '10 saniye +%15 hasar',
    icon: 'sword',
    color: 0xff8a5c,
    duration: 10,
    apply: (stats) => {
      stats.damage *= 1.15;
    },
  },
  {
    id: 'moai-haste',
    name: 'Moai Çevikliği',
    description: '10 saniye +%15 hareket hızı',
    icon: 'boots',
    color: 0x7fe0ff,
    duration: 10,
    apply: (stats) => {
      stats.moveSpeed *= 1.15;
    },
  },
];

/** Luck is what decides about chests and rare items, see `UpgradableStats`. */
export const TEMPLE_BLESSING: BuffDefinition = {
  id: 'temple-blessing',
  name: 'Tapınağın Lütfu',
  description: '60 saniye elitler +%30 sandık düşürür, nadir eşyalar %30 sıklaşır',
  icon: 'tome-luck',
  color: 0xffd53d,
  duration: 60,
  apply: (stats) => {
    stats.luck += 0.3;
  },
};
