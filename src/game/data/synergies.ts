import type { IconId } from './icons';
import type { UpgradableStats } from './upgrades';
import { BANANARANG } from './weapons';

/** An item that is carried, or a weapon that is used. An evolved weapon counts as its base. */
export type SynergyPart = { readonly kind: 'item' | 'weapon'; readonly id: string };

/** Works for as long as the player has both parts, on top of what each of them does. */
export type SynergyDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
  readonly parts: readonly [SynergyPart, SynergyPart];
  readonly apply: (stats: UpgradableStats) => void;
};

export const SYNERGIES: readonly SynergyDefinition[] = [
  {
    id: 'rotten-banana',
    name: 'Çürük Muz',
    description: 'Her vuruşun fazladan patlar',
    icon: 'banana',
    parts: [
      { kind: 'weapon', id: BANANARANG.id },
      { kind: 'item', id: 'tainted-sword' },
    ],
    apply: (stats) => {
      stats.blastChance += 1;
    },
  },
  {
    id: 'plague-blood',
    name: 'Vebalı Kan',
    description: 'Zehrin 2 kat hasar verir, vuruşların +%15 zehirler',
    icon: 'demon-blood',
    parts: [
      { kind: 'item', id: 'moldy-cheese' },
      { kind: 'item', id: 'demon-blood' },
    ],
    apply: (stats) => {
      stats.poisonDamage *= 2;
      stats.poisonChance += 0.15;
    },
  },
  {
    id: 'thermal-shock',
    name: 'Isı Şoku',
    description: 'Vuruşların +%20 yavaşlatır, yavaşlayana +%40 hasar verirsin',
    icon: 'flame',
    parts: [
      { kind: 'item', id: 'ice-heart' },
      { kind: 'item', id: 'fire-spirit' },
    ],
    apply: (stats) => {
      stats.chillChance += 0.2;
      stats.slowedDamage += 0.4;
    },
  },
  {
    id: 'sharpshooter',
    name: 'Kusursuz Kesik',
    description: 'Kritik vuruşların +%60 hasar verir',
    icon: 'whetstone',
    parts: [
      { kind: 'item', id: 'critical-eye' },
      { kind: 'item', id: 'whetstone' },
    ],
    apply: (stats) => {
      stats.critDamage += 0.6;
    },
  },
  {
    id: 'treasure-map',
    name: 'Hazine Haritası',
    description: '+%35 altın kazanımı ve +%15 şans',
    icon: 'compass',
    parts: [
      { kind: 'item', id: 'clover' },
      { kind: 'item', id: 'golden-compass' },
    ],
    apply: (stats) => {
      stats.coinBonusPercent += 35;
      stats.luck += 0.15;
    },
  },
  {
    id: 'wind-walker',
    name: 'Rüzgârın Çocuğu',
    description: '+%10 hareket hızı, dash 2 kat çabuk dolar',
    icon: 'feather',
    parts: [
      { kind: 'item', id: 'swift-shoes' },
      { kind: 'item', id: 'feathers' },
    ],
    apply: (stats) => {
      stats.moveSpeed *= 1.1;
      stats.dashCooldown *= 0.5;
    },
  },
  {
    id: 'workshop',
    name: 'Zırh Atölyesi',
    description: 'Onarım 3 katına çıkar, aldığın hasar %10 azalır',
    icon: 'wrench',
    parts: [
      { kind: 'item', id: 'wrench' },
      { kind: 'item', id: 'armor' },
    ],
    apply: (stats) => {
      stats.repair *= 3;
      stats.damageTaken *= 0.9;
    },
  },
  {
    id: 'hedgehog',
    name: 'Kirpi',
    description: 'Dikenlerin 3 kat hasar verir',
    icon: 'thorn-vest',
    parts: [
      { kind: 'item', id: 'thorn-vest' },
      { kind: 'item', id: 'blood-stone' },
    ],
    apply: (stats) => {
      stats.thorns *= 3;
    },
  },
];
