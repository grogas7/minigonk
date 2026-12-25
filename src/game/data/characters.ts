import type { IconId } from './icons';
import type { ModelId } from './models';
import type { UpgradableStats } from './upgrades';
import { AURA, BONE, FIRESTAFF, LIGHTNING_STAFF, REVOLVER, SHURIKEN } from './weapons';
import type { WeaponDefinition } from './weapons';

/** Everything else comes from the weapon and the passive. */
export type CharacterStats = {
  readonly maxHp: number;
  readonly moveSpeed: number; // Units per second.
  /** Factor on the damage of all weapons. Defaults to 1. */
  readonly power?: number;
};

/** What only this character can do, during the whole run. */
export type PassiveDefinition = {
  readonly name: string;
  readonly description: string;
  readonly apply: (stats: UpgradableStats) => void;
};

export type CharacterDefinition = {
  readonly id: string;
  readonly name: string;
  readonly icon: IconId;
  readonly description: string;
  readonly model: ModelId;
  /** Of the card in the selection, and of the primitive shape shown when the model is missing. */
  readonly color: number;
  readonly baseStats: CharacterStats;
  readonly startingWeapon: WeaponDefinition;
  readonly passive: PassiveDefinition;
};

/** Some of them have to be unlocked first, see `quests.ts`. */
export const CHARACTERS: readonly [CharacterDefinition, ...CharacterDefinition[]] = [
  {
    id: 'warrior',
    name: 'Savaşçı',
    icon: 'knight',
    description:
      'Aurası etrafındaki herkese durmadan vurur. Dayanıklıdır, ama yavaştır ve ' +
      'düşmana yaklaşması gerekir.',
    model: 'knight',
    color: 0xff9933,
    baseStats: { maxHp: 180, moveSpeed: 4.5 },
    startingWeapon: AURA,
    passive: {
      name: 'Demir Deri',
      description: 'Aldığın her hasar %10 azalır.',
      apply: (stats) => {
        stats.damageTaken *= 0.9;
      },
    },
  },
  {
    id: 'marksman',
    name: 'Nişancı',
    icon: 'wizard',
    description:
      'Çarptığı yerde patlayan ateş topları atar. Kalabalığı uzaktan devirir, ama fazla ' +
      'darbe kaldıramaz.',
    model: 'mage',
    color: 0xaa66ff,
    baseStats: { maxHp: 70, moveSpeed: 5 },
    startingWeapon: FIRESTAFF,
    passive: {
      name: 'Barut Ustası',
      description: 'Mermilerin ve patlamaların %15 daha büyük.',
      apply: (stats) => {
        stats.areaSize += 0.15;
      },
    },
  },
  {
    id: 'runner',
    name: 'Hızlı',
    icon: 'rogue',
    description:
      '2 düşmanı delip geçen bıçaklar yağdırır. Hızlı koşar, ama her bıçağı zayıftır.',
    model: 'rogue',
    color: 0x44cc66,
    baseStats: { maxHp: 90, moveSpeed: 7 },
    startingWeapon: SHURIKEN,
    passive: {
      name: 'Rüzgâr Gibi',
      description: 'Dash %40 daha çabuk dolar.',
      apply: (stats) => {
        stats.dashCooldown *= 0.6;
      },
    },
  },
  {
    id: 'berserker',
    name: 'Berserker',
    icon: 'berserker',
    description:
      'Düşmandan düşmana seken kemikler fırlatır. Çok sert vurur, ama canı azdır ve ' +
      'en tehlikeli hâli ölmek üzereykendir.',
    model: 'berserker',
    color: 0xff5a3c,
    baseStats: { maxHp: 65, moveSpeed: 5.6, power: 1.3 },
    startingWeapon: BONE,
    passive: {
      name: 'Kan Öfkesi',
      description: "Canın %30'un altındayken +%40 hasar verirsin.",
      apply: (stats) => {
        stats.lowHpDamage += 0.4;
      },
    },
  },
  {
    id: 'wizard',
    name: 'Büyücü',
    icon: 'sorcerer',
    description:
      'Yıldırımı düşmandan düşmana sıçrar ve herkesten uzağa erişir. Yaklaşan olursa ' +
      'kendini koruyamaz.',
    model: 'wizard',
    color: 0x5caaff,
    baseStats: { maxHp: 75, moveSpeed: 5 },
    startingWeapon: LIGHTNING_STAFF,
    passive: {
      name: 'Arkan Dalga',
      description: '+%20 menzil. Her 5. atışta patlayan bir büyü mermisi de atarsın.',
      apply: (stats) => {
        stats.rangeMult += 0.2;
        stats.magicShotInterval = 5;
      },
    },
  },
  {
    id: 'assassin',
    name: 'Suikastçı',
    icon: 'assassin',
    description:
      'Tek hedefe hızlı ve sert ateş eder. Kalabalıkta zorlanır, ama düşmanın arkasına ' +
      'geçince affetmez.',
    model: 'assassin',
    color: 0xe0405c,
    baseStats: { maxHp: 80, moveSpeed: 6.4 },
    startingWeapon: REVOLVER,
    passive: {
      name: 'Gölge Vuruşu',
      description: '+%10 kritik şans. Arkadan vurduğun düşmana +%30 hasar verirsin.',
      apply: (stats) => {
        stats.critChance += 0.1;
        stats.backstabDamage += 0.3;
      },
    },
  },
];
