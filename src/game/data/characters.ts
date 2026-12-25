import { AURA, FIRESTAFF, SHURIKEN } from './weapons';
import type { WeaponDefinition } from './weapons';

/** Everything else comes from the weapon. */
export type CharacterStats = {
  readonly maxHp: number;
  readonly moveSpeed: number; // Units per second.
};

export type CharacterDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly color: number;
  readonly baseStats: CharacterStats;
  readonly startingWeapon: WeaponDefinition;
};

export const CHARACTERS: readonly CharacterDefinition[] = [
  {
    id: 'warrior',
    name: 'Savaşçı',
    description:
      'Aurası etrafındaki herkese durmadan vurur. Dayanıklıdır, ama yavaştır ve ' +
      'düşmana yaklaşması gerekir.',
    color: 0xff9933,
    baseStats: { maxHp: 180, moveSpeed: 4.5 },
    startingWeapon: AURA,
  },
  {
    id: 'marksman',
    name: 'Nişancı',
    description:
      'Çarptığı yerde patlayan ateş topları atar. Kalabalığı uzaktan devirir, ama fazla ' +
      'darbe kaldıramaz.',
    color: 0x44cc66,
    baseStats: { maxHp: 70, moveSpeed: 5 },
    startingWeapon: FIRESTAFF,
  },
  {
    id: 'runner',
    name: 'Hızlı',
    description:
      '2 düşmanı delip geçen bıçaklar yağdırır. Hızlı koşar, ama her bıçağı zayıftır.',
    color: 0xaa66ff,
    baseStats: { maxHp: 90, moveSpeed: 7 },
    startingWeapon: SHURIKEN,
  },
];
