import type { BiomeId } from './biomes';
import type { IconId } from './icons';
import type { StructureId } from './structures';

/** What counts toward a quest. Those that `reach` something need it within a single run. */
export type QuestTask =
  | {
      readonly kind: 'kill';
      readonly target?: 'elite' | 'boss' | 'hidden-boss';
      /** Id of the weapon that has to land the last hit. Its evolution counts too. */
      readonly weapon?: string;
    }
  | { readonly kind: 'deal-damage' }
  | { readonly kind: 'land-crit' }
  | { readonly kind: 'open-chest' }
  | { readonly kind: 'collect-item' }
  | { readonly kind: 'discover' }
  | { readonly kind: 'use-structure'; readonly structure: StructureId }
  | { readonly kind: 'evolve' }
  | { readonly kind: 'combine' }
  | { readonly kind: 'reach-streak' }
  | { readonly kind: 'reach-level' }
  | {
      readonly kind: 'win';
      /** Id of the character. */
      readonly character?: string;
      readonly biome?: BiomeId;
      readonly tier?: number;
    };

/** Closed until its quest is completed. Whatever no quest unlocks is open from the start. */
export type Unlock =
  | { readonly kind: 'character'; readonly id: string }
  | { readonly kind: 'weapon'; readonly id: string }
  | { readonly kind: 'item-slot' };

export type QuestDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
  readonly task: QuestTask;
  readonly goal: number;
  readonly coins: number;
  readonly unlocks?: Unlock;
};

export const QUESTS: readonly QuestDefinition[] = [
  {
    id: 'kills-100',
    name: 'Acemi Avcı',
    description: '100 düşman öldür',
    icon: 'sword',
    task: { kind: 'kill' },
    goal: 100,
    coins: 25,
  },
  {
    id: 'kills-500',
    name: 'Usta Avcı',
    description: '500 düşman öldür',
    icon: 'sword',
    task: { kind: 'kill' },
    goal: 500,
    coins: 75,
  },
  {
    id: 'kills-1000',
    name: 'Kıyım',
    description: '1000 düşman öldür',
    icon: 'sword',
    task: { kind: 'kill' },
    goal: 1000,
    coins: 150,
  },
  {
    id: 'bosses-3',
    name: 'Dev Avcısı',
    description: '3 boss yen',
    icon: 'crown',
    task: { kind: 'kill', target: 'boss' },
    goal: 3,
    coins: 50,
  },
  {
    id: 'bosses-5',
    name: 'Taç Koleksiyonu',
    description: '5 boss yen',
    icon: 'crown',
    task: { kind: 'kill', target: 'boss' },
    goal: 5,
    coins: 75,
  },
  {
    id: 'bosses-10',
    name: 'Kral Deviren',
    description: '10 boss yen',
    icon: 'crown',
    task: { kind: 'kill', target: 'boss' },
    goal: 10,
    coins: 150,
  },
  {
    id: 'elites-20',
    name: 'Altına Hücum',
    description: '20 elit düşman öldür',
    icon: 'coins',
    task: { kind: 'kill', target: 'elite' },
    goal: 20,
    coins: 60,
  },
  {
    id: 'damage-10000',
    name: 'Ağır El',
    description: 'Toplam 10.000 hasar ver',
    icon: 'fist',
    task: { kind: 'deal-damage' },
    goal: 10000,
    coins: 50,
  },
  {
    id: 'damage-100000',
    name: 'Yıkım Makinesi',
    description: 'Toplam 100.000 hasar ver',
    icon: 'fist',
    task: { kind: 'deal-damage' },
    goal: 100000,
    coins: 200,
  },
  {
    id: 'crits-250',
    name: 'Ölümcül Vuruş',
    description: '250 kritik vuruş yap',
    icon: 'target',
    task: { kind: 'land-crit' },
    goal: 250,
    coins: 60,
    unlocks: { kind: 'character', id: 'assassin' },
  },
  {
    id: 'chests-5',
    name: 'Meraklı',
    description: '5 sandık aç',
    icon: 'chest',
    task: { kind: 'open-chest' },
    goal: 5,
    coins: 40,
  },
  {
    id: 'chests-20',
    name: 'Hazine Avcısı',
    description: '20 sandık aç',
    icon: 'chest',
    task: { kind: 'open-chest' },
    goal: 20,
    coins: 100,
  },
  {
    id: 'secrets-3',
    name: 'Kâşif',
    description: '3 gizli alan keşfet',
    icon: 'compass',
    task: { kind: 'discover' },
    goal: 3,
    coins: 40,
  },
  {
    id: 'secrets-10',
    name: 'Haritacı',
    description: '10 gizli alan keşfet',
    icon: 'compass',
    task: { kind: 'discover' },
    goal: 10,
    coins: 100,
  },
  {
    id: 'items-10',
    name: 'Toplayıcı',
    description: '10 eşya topla',
    icon: 'amulet',
    task: { kind: 'collect-item' },
    goal: 10,
    coins: 50,
  },
  {
    id: 'items-25',
    name: 'Koleksiyoncu',
    description: '25 eşya topla',
    icon: 'amulet',
    task: { kind: 'collect-item' },
    goal: 25,
    coins: 100,
    unlocks: { kind: 'item-slot' },
  },
  {
    id: 'cage',
    name: 'Kafesteki Yabancı',
    description: 'Ormandaki kilitli kafesi aç',
    icon: 'cage',
    task: { kind: 'use-structure', structure: 'cage' },
    goal: 1,
    coins: 50,
    unlocks: { kind: 'character', id: 'berserker' },
  },
  {
    id: 'storm-temple',
    name: 'Fırtınayı Uyandır',
    description: 'Çöldeki Kum Fırtınası Tapınağını şarj et',
    icon: 'storm',
    task: { kind: 'use-structure', structure: 'storm-temple' },
    goal: 1,
    coins: 50,
    unlocks: { kind: 'weapon', id: 'tornado' },
  },
  {
    id: 'crypt',
    name: 'Mezar Soyguncusu',
    description: 'Mezarlıktaki Lanetli Mezarı aç',
    icon: 'crypt',
    task: { kind: 'use-structure', structure: 'crypt' },
    goal: 1,
    coins: 80,
  },
  {
    id: 'hidden-bosses-3',
    name: 'Saklananlar',
    description: '3 gizli boss yen',
    icon: 'bush',
    task: { kind: 'kill', target: 'hidden-boss' },
    goal: 3,
    coins: 120,
  },
  {
    id: 'firestaff-kills',
    name: 'Ateşle Oyun',
    description: 'Firestaff ile 200 düşman öldür',
    icon: 'firestaff',
    task: { kind: 'kill', weapon: 'firestaff' },
    goal: 200,
    coins: 60,
    unlocks: { kind: 'character', id: 'wizard' },
  },
  {
    id: 'bananarang-kills',
    name: 'Muz Cumhuriyeti',
    description: 'Bananarang ile 200 düşman öldür',
    icon: 'banana',
    task: { kind: 'kill', weapon: 'bananarang' },
    goal: 200,
    coins: 60,
  },
  {
    id: 'evolutions-3',
    name: 'Evrim Teorisi',
    description: '3 silahı evrimleştir',
    icon: 'plasma-blaster',
    task: { kind: 'evolve' },
    goal: 3,
    coins: 100,
  },
  {
    id: 'synergies-3',
    name: 'Kimyager',
    description: '3 kez sinerji kur',
    icon: 'potion',
    task: { kind: 'combine' },
    goal: 3,
    coins: 80,
  },
  {
    id: 'streak-50',
    name: 'Durdurulamaz',
    description: "Tek koşuda 50x combo'ya ulaş",
    icon: 'flame',
    task: { kind: 'reach-streak' },
    goal: 50,
    coins: 60,
  },
  {
    id: 'level-15',
    name: 'Olgunluk',
    description: 'Tek koşuda 15. seviyeye ulaş',
    icon: 'tome-damage',
    task: { kind: 'reach-level' },
    goal: 15,
    coins: 60,
  },
  {
    id: 'win-warrior',
    name: 'Şövalye Onuru',
    description: 'Savaşçı ile bir koşu kazan',
    icon: 'knight',
    task: { kind: 'win', character: 'warrior' },
    goal: 1,
    coins: 100,
  },
  {
    id: 'win-desert-runner',
    name: 'Kum Rüzgârı',
    description: "Hızlı ile Çöl'de bir koşu kazan",
    icon: 'rogue',
    task: { kind: 'win', character: 'runner', biome: 'desert' },
    goal: 1,
    coins: 100,
  },
  {
    id: 'win-graveyard',
    name: 'Huzur Bozan',
    description: "Mezarlık'ta bir koşu kazan",
    icon: 'graveyard',
    task: { kind: 'win', biome: 'graveyard' },
    goal: 1,
    coins: 100,
  },
  {
    id: 'win-tier-3',
    name: 'Zirve',
    description: "Herhangi bir bölgede Tier 3'ü bitir",
    icon: 'portal',
    task: { kind: 'win', tier: 3 },
    goal: 1,
    coins: 300,
  },
];

export type MilestoneId = 'reroll' | 'weapon-slot' | 'banish';

/** What a number of completed quests opens for good. */
export type MilestoneDefinition = {
  readonly id: MilestoneId;
  /** Completed ones that it takes. 0 if everyone has it anyway. */
  readonly questCount: number;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
};

export const MILESTONES: readonly MilestoneDefinition[] = [
  {
    id: 'banish',
    questCount: 0,
    name: 'Yok Et',
    description: 'İstemediğin teklifi koşudan çıkarırsın',
    icon: 'bomb',
  },
  {
    id: 'reroll',
    questCount: 10,
    name: 'Yenile',
    description: 'Seviye tekliflerini altınla değiştirirsin',
    icon: 'dice',
  },
  {
    id: 'weapon-slot',
    questCount: 20,
    name: 'İkinci Silah',
    description: 'Aynı anda 2 silah taşırsın',
    icon: 'two-weapons',
  },
];
