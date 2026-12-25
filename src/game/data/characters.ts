import { PISTOL } from './weapons';
import type { WeaponDefinition } from './weapons';

export type CharacterStats = {
  readonly maxHp: number;
  readonly damage: number;
  readonly fireRate: number; // Shots per second.
  readonly range: number; // Units.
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
    description: 'Dayanıklı ve sert vurur, ama yavaştır ve düşmana yaklaşması gerekir.',
    color: 0xff9933,
    baseStats: { maxHp: 180, damage: 10, fireRate: 1.5, range: 6, moveSpeed: 4.5 },
    startingWeapon: PISTOL,
  },
  {
    id: 'marksman',
    name: 'Nişancı',
    description: 'Uzaktan tek atışta devirir, ama fazla darbe kaldıramaz.',
    color: 0x44cc66,
    baseStats: { maxHp: 70, damage: 12, fireRate: 2.5, range: 12, moveSpeed: 5 },
    startingWeapon: PISTOL,
  },
  {
    id: 'runner',
    name: 'Hızlı',
    description: 'Hızlı koşar ve mermi yağdırır, ama her mermisi zayıftır.',
    color: 0xaa66ff,
    baseStats: { maxHp: 90, damage: 4, fireRate: 4, range: 7, moveSpeed: 7 },
    startingWeapon: PISTOL,
  },
];
