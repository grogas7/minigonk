import type { IconId } from './icons';
import type { UpgradableStats } from './upgrades';

export type ItemRarity = 'common' | 'rare' | 'epic';

export type RarityDefinition = {
  readonly name: string;
  /** Share of the items found without any luck; all of them add up to 1. */
  readonly chance: number;
  readonly color: number;
};

export const RARITIES: Readonly<Record<ItemRarity, RarityDefinition>> = {
  common: { name: 'SIRADAN', chance: 0.6, color: 0xb8c4cc },
  rare: { name: 'NADİR', chance: 0.3, color: 0x3d9bff },
  epic: { name: 'EPİK', chance: 0.1, color: 0xc65bff },
};

/**
 * A find that helps for as long as it is carried. Finding it again adds its effect again. Some of
 * them do more together, see `synergies.ts`.
 */
export type ItemDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly rarity: ItemRarity;
  readonly icon: IconId;
  /** Whether it can be carried on top of the others, see `BASE_ITEM_SLOTS`. */
  readonly needsNoSlot?: boolean;
  readonly apply: (stats: UpgradableStats) => void;
};

/** Kinds of items that the player can carry. Copies of the same one share a slot. */
export const BASE_ITEM_SLOTS = 3;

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
  {
    id: 'moldy-cheese',
    name: 'Küflü Peynir',
    description: 'Vuruşların %10 ihtimalle zehirler, zehrin +%25 hasar verir',
    rarity: 'common',
    icon: 'cheese',
    apply: (stats) => {
      stats.poisonChance += 0.1;
      stats.poisonDamage *= 1.25;
    },
  },
  {
    id: 'wrench',
    name: 'İngiliz Anahtarı',
    description: 'Her 30 saniyede 5 can onarır',
    rarity: 'common',
    icon: 'wrench',
    apply: (stats) => {
      stats.repair += 5;
    },
  },
  {
    id: 'feathers',
    name: 'Tüyler',
    description: '+%20 zıplama yüksekliği',
    rarity: 'common',
    icon: 'feather',
    apply: (stats) => {
      stats.jumpHeight *= 1.2;
    },
  },
  {
    id: 'clover',
    name: 'Yonca',
    description: '+%15 şans',
    rarity: 'common',
    icon: 'clover',
    apply: (stats) => {
      stats.luck += 0.15;
    },
  },
  {
    id: 'energy-drink',
    name: 'Enerji İçeceği',
    description: 'Dash %25 çabuk dolar, +%5 hareket hızı',
    rarity: 'common',
    icon: 'can',
    apply: (stats) => {
      stats.dashCooldown *= 0.75;
      stats.moveSpeed *= 1.05;
    },
  },
  {
    id: 'thorn-vest',
    name: 'Dikenli Yelek',
    description: 'Sana dokunan düşman 12 hasar alır',
    rarity: 'common',
    icon: 'thorn-vest',
    apply: (stats) => {
      stats.thorns += 12;
    },
  },
  {
    id: 'old-notebook',
    name: 'Eski Defter',
    description: '+%15 XP',
    rarity: 'common',
    icon: 'notebook',
    apply: (stats) => {
      stats.xpGain *= 1.15;
    },
  },
  {
    id: 'whetstone',
    name: 'Bileği Taşı',
    description: 'Kritik vuruşların +%30 hasar verir',
    rarity: 'common',
    icon: 'whetstone',
    apply: (stats) => {
      stats.critDamage += 0.3;
    },
  },
  {
    id: 'backpack',
    name: 'Sırt Çantası',
    description: '+1 eşya yuvası, kendisi yer kaplamaz',
    rarity: 'rare',
    icon: 'backpack',
    needsNoSlot: true,
    apply: (stats) => {
      stats.itemSlots += 1;
    },
  },
  {
    id: 'demon-blood',
    name: 'Şeytan Kanı',
    description: '+%3 can çalma, saniyede en çok maks. canının %1,5’i',
    rarity: 'rare',
    icon: 'demon-blood',
    apply: (stats) => {
      stats.lifesteal += 0.03;
    },
  },
  {
    id: 'tainted-sword',
    name: 'Lekeli Kılıç',
    description: '+%25 hasar, ama aldığın hasar %10 artar',
    rarity: 'rare',
    icon: 'tainted-sword',
    apply: (stats) => {
      stats.damage *= 1.25;
      stats.damageTaken *= 1.1;
    },
  },
  {
    id: 'snow-globe',
    name: 'Kar Küresi',
    description: 'Vuruşların %15 ihtimalle yavaşlatır',
    rarity: 'rare',
    icon: 'snow-globe',
    apply: (stats) => {
      stats.chillChance += 0.15;
    },
  },
  {
    id: 'spyglass',
    name: 'Dürbün',
    description: '+%15 menzil',
    rarity: 'rare',
    icon: 'spyglass',
    apply: (stats) => {
      stats.rangeMult += 0.15;
    },
  },
  {
    id: 'giant-slayer',
    name: 'Dev Avcısı Mızrağı',
    description: 'Boss ve elitlere +%25 hasar',
    rarity: 'rare',
    icon: 'spear',
    apply: (stats) => {
      stats.bossDamage += 0.25;
    },
  },
  {
    id: 'ghost-cloak',
    name: 'Hayalet Pelerin',
    description: 'Darbelerin %8’inden kaçınırsın',
    rarity: 'rare',
    icon: 'cloak',
    apply: (stats) => {
      stats.dodgeChance += 0.08;
    },
  },
  {
    id: 'rage-mask',
    name: 'Öfke Maskesi',
    description: 'Canın %30’un altındayken +%35 hasar',
    rarity: 'rare',
    icon: 'mask',
    apply: (stats) => {
      stats.lowHpDamage += 0.35;
    },
  },
  {
    id: 'spicy-meatball',
    name: 'Acılı Köfte',
    description: 'Vuruşların %12 ihtimalle patlar',
    rarity: 'epic',
    icon: 'meatball',
    apply: (stats) => {
      stats.blastChance += 0.12;
    },
  },
  {
    id: 'glass-cannon',
    name: 'Cam Top',
    description: '+%45 hasar, ama maksimum canın %30 azalır',
    rarity: 'epic',
    icon: 'glass-cannon',
    apply: (stats) => {
      stats.damage *= 1.45;
      stats.maxHp = Math.round(stats.maxHp * 0.7);
    },
  },
  {
    id: 'ammo-belt',
    name: 'Mühimmat Kemeri',
    description: 'Her atışta 1 mermi, mayın, hortum veya hedef daha',
    rarity: 'epic',
    icon: 'ammo',
    apply: (stats) => {
      stats.quantity += 1;
    },
  },
];

/** A chest opens by itself once the player is this close. */
export const CHEST_OPEN_DISTANCE = 2; // Units.
/** Share of the chests that hold a skill instead of an item. */
export const CHEST_SKILL_CHANCE = 0.25;
