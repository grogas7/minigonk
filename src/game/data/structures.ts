import type { StructureBuilding } from './arena';
import { MOAI_BUFFS, TEMPLE_BLESSING } from './buffs';
import type { BuffDefinition } from './buffs';
import { BUSH_BEAST, GRAVE_LORD } from './bosses';
import { MUSHLING } from './enemies';
import type { EnemyDefinition } from './enemies';
import type { IconId } from './icons';
import type { ModelId } from './models';
import { TORNADO } from './weapons';

export type StructureId =
  | 'moai'
  | 'golden-key'
  | 'cage'
  | 'bush'
  | 'temple'
  | 'grove'
  | 'oasis'
  | 'pyramid'
  | 'storm-temple'
  | 'grave-key'
  | 'crypt'
  | 'microwave';

export type KeyDefinition = {
  readonly name: string;
  readonly icon: IconId;
  readonly color: number;
  /** How many of them the lock needs. */
  readonly needed: number;
};

export type KeyId = 'golden' | 'grave';

export const KEYS: Readonly<Record<KeyId, KeyDefinition>> = {
  golden: { name: 'Altın Anahtar', icon: 'golden-key', color: 0xffd53d, needed: 1 },
  grave: { name: 'Mezar Anahtarı', icon: 'grave-key', color: 0x8fb4ff, needed: 4 },
};

/** What the player has to do. The radius counts from the token, or from where it would be. */
export type StructureTrigger =
  /** Come this close. */
  | { readonly kind: 'touch'; readonly radius: number }
  /** Spend this much time inside, not necessarily at once. */
  | { readonly kind: 'charge'; readonly radius: number; readonly duration: number }
  /** Stay inside, for an effect that repeats. */
  | { readonly kind: 'rest'; readonly radius: number; readonly interval: number }
  /** Press the key for it. The refusal is what the player reads if nothing comes of it. */
  | {
      readonly kind: 'press';
      readonly radius: number;
      readonly prompt: string;
      readonly refusal: string;
    };

/** What stands or floats in the middle for as long as the structure has something to give. */
export type StructureToken = {
  readonly model: ModelId;
  readonly height: number; // Units above the ground.
  readonly motion: 'still' | 'float' | 'shake';
  /** Becomes smaller with every use, instead of disappearing after the last one. */
  readonly drains?: boolean;
};

/**
 * What a structure can do. Declared here because `data` cannot import from `systems`;
 * `StructureSystem` implements it.
 */
export type StructureContext = {
  gainBuff(buff: BuffDefinition): void;
  /** Returns whether anything was missing. */
  heal(amount: number): boolean;
  gainKey(key: KeyId): void;
  gainCoins(amount: number): void;
  /** Around the structure. Bosses come with it as well. */
  summon(enemy: EnemyDefinition, count: number): void;
  /** Adds a copy of any item that the player carries. Returns whether there was one. */
  duplicateItem(): boolean;
  /** Lets the player take a certain weapon, or any rare one without an id. */
  offerWeapon(id?: string): void;
  startStorm(duration: number): void;
};

export type StructureDefinition = {
  readonly id: StructureId;
  readonly name: string;
  /** What the player reads when they find it. */
  readonly description: string;
  readonly icon: IconId;
  readonly color: number;
  readonly building: StructureBuilding;
  /** From the middle of the building to the token, toward its front. Defaults to 0. */
  readonly front?: number; // Units.
  /** In every stage of its biome. Defaults to 1. */
  readonly count?: number;
  /** Whether finding it is worth a message, and counts as a discovery. */
  readonly isSecret: boolean;
  readonly token?: StructureToken;
  /** Stands at the height of the token, but stays when that disappears. */
  readonly body?: ModelId;
  /** Waits inside until the structure is used. */
  readonly prisoner?: ModelId;
  readonly trigger: StructureTrigger;
  /** The enemies that it can bring, so that they are ready when it does. */
  readonly guests?: readonly EnemyDefinition[];
  readonly lock?: KeyId;
  /** How often it can be used in a stage. Defaults to 1. */
  readonly uses?: number;
  /** From one use to the next. Defaults to 0. */
  readonly cooldown?: number; // Seconds.
  /** Returns whether that has used it up. */
  readonly activate: (context: StructureContext) => boolean;
};

export const STRUCTURES: Readonly<Record<StructureId, StructureDefinition>> = {
  moai: {
    id: 'moai',
    name: 'Moai Heykeli',
    description: 'Dokunana 10 saniye güç ya da hız verir',
    icon: 'moai',
    color: 0x7fe0ff,
    building: 'moai',
    isSecret: true,
    token: { model: 'moaiEyes', height: 0, motion: 'still' },
    trigger: { kind: 'touch', radius: 2.7 },
    uses: Infinity,
    cooldown: 40,
    activate: (context) => {
      const buff = MOAI_BUFFS[Math.floor(Math.random() * MOAI_BUFFS.length)];
      if (buff) {
        context.gainBuff(buff);
      }
      return true;
    },
  },
  'golden-key': {
    id: 'golden-key',
    name: 'Altın Anahtar',
    description: 'Bir yerlerde bir kafesi açar',
    icon: 'golden-key',
    color: 0xffd53d,
    building: 'pedestal',
    isSecret: false,
    token: { model: 'goldenKey', height: 1.55, motion: 'float' },
    trigger: { kind: 'touch', radius: 1.9 },
    activate: (context) => {
      context.gainKey('golden');
      return true;
    },
  },
  cage: {
    id: 'cage',
    name: 'Kilitli Kafes',
    description: 'İçinde biri var. Altın Anahtar ile açılır',
    icon: 'cage',
    color: 0xffd53d,
    building: 'cage',
    isSecret: true,
    token: { model: 'cageBars', height: 0.3, motion: 'still' },
    prisoner: 'berserker',
    trigger: { kind: 'touch', radius: 3 },
    lock: 'golden',
    activate: (context) => {
      context.gainCoins(50);
      return true;
    },
  },
  bush: {
    id: 'bush',
    name: 'Şüpheli Çalı',
    description: 'İçinde bir şey kıpırdıyor...',
    icon: 'bush',
    color: 0x7bd65a,
    building: 'thicket',
    isSecret: true,
    token: { model: 'suspiciousBush', height: 0, motion: 'shake' },
    trigger: { kind: 'touch', radius: 2.3 },
    guests: [BUSH_BEAST],
    activate: (context) => {
      context.summon(BUSH_BEAST, 1);
      return true;
    },
  },
  temple: {
    id: 'temple',
    name: 'Antik Tapınak',
    description: 'Taşa dokunana 60 saniye şans verir',
    icon: 'temple',
    color: 0xffd53d,
    building: 'shrine',
    isSecret: true,
    token: { model: 'crystal', height: 2.1, motion: 'float' },
    trigger: { kind: 'touch', radius: 2.4 },
    activate: (context) => {
      context.gainBuff(TEMPLE_BLESSING);
      return true;
    },
  },
  grove: {
    id: 'grove',
    name: 'Mantar Koruluğu',
    description: 'Mantarlar uyandı: bol XP!',
    icon: 'mushroom',
    color: 0xd68bff,
    building: 'grove',
    isSecret: true,
    trigger: { kind: 'touch', radius: 4.5 },
    guests: [MUSHLING],
    activate: (context) => {
      context.summon(MUSHLING, 16);
      return true;
    },
  },
  oasis: {
    id: 'oasis',
    name: 'Vaha',
    description: 'Suyun içinde canın yenilenir',
    icon: 'oasis',
    color: 0x5fe0ff,
    building: 'oasis',
    isSecret: true,
    token: { model: 'water', height: 0.06, motion: 'still', drains: true },
    trigger: { kind: 'rest', radius: 3.6, interval: 0.5 },
    uses: 40,
    activate: (context) => context.heal(3),
  },
  pyramid: {
    id: 'pyramid',
    name: 'Piramit',
    description: 'Önündeki sandıkta nadir bir silah var',
    icon: 'pyramid',
    color: 0x6cb8ff,
    building: 'pyramid',
    front: 4.7,
    isSecret: true,
    token: { model: 'weaponChest', height: 0, motion: 'still' },
    trigger: { kind: 'touch', radius: 2.2 },
    activate: (context) => {
      context.offerWeapon();
      return true;
    },
  },
  'storm-temple': {
    id: 'storm-temple',
    name: 'Kum Fırtınası Tapınağı',
    description: 'Dairenin içinde 10 saniye dayan: Tornado uyanacak',
    icon: 'storm',
    color: 0xffb84d,
    building: 'stormTemple',
    isSecret: true,
    token: { model: 'stormOrb', height: 2.3, motion: 'float' },
    trigger: { kind: 'charge', radius: 4.4, duration: 10 },
    activate: (context) => {
      context.startStorm(5);
      context.offerWeapon(TORNADO.id);
      return true;
    },
  },
  'grave-key': {
    id: 'grave-key',
    name: 'Mezar Anahtarı',
    description: 'Lanetli Mezar için dört tane gerekir',
    icon: 'grave-key',
    color: 0x8fb4ff,
    building: 'pedestal',
    count: 4,
    isSecret: false,
    token: { model: 'graveKey', height: 1.55, motion: 'float' },
    trigger: { kind: 'touch', radius: 1.9 },
    activate: (context) => {
      context.gainKey('grave');
      return true;
    },
  },
  crypt: {
    id: 'crypt',
    name: 'Lanetli Mezar',
    description: '4 Mezar Anahtarı ile açılır',
    icon: 'crypt',
    color: 0x8fb4ff,
    building: 'crypt',
    front: 3,
    isSecret: true,
    token: { model: 'cryptFlame', height: 1.7, motion: 'float' },
    trigger: { kind: 'touch', radius: 2.4 },
    guests: [GRAVE_LORD],
    lock: 'grave',
    activate: (context) => {
      context.summon(GRAVE_LORD, 1);
      return true;
    },
  },
  microwave: {
    id: 'microwave',
    name: 'Mikrodalga',
    description: 'Taşıdığın rastgele bir eşyayı bir kez kopyalar',
    icon: 'microwave',
    color: 0xffc46b,
    building: 'counter',
    isSecret: true,
    token: { model: 'microwaveLight', height: 0.75, motion: 'still' },
    body: 'microwave',
    trigger: {
      kind: 'press',
      radius: 2.4,
      prompt: 'Rastgele bir eşyanı kopyala',
      refusal: 'Önce bir eşya bulmalısın',
    },
    activate: (context) => context.duplicateItem(),
  },
};

/** How much farther than its building reaches the player notices a structure. */
export const DISCOVERY_MARGIN = 7; // Units.
