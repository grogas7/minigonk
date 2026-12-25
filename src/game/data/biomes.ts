import { BOSS, GOLEM, SKELETON_KING, STORM_WITCH } from './bosses';
import type { BossDefinition } from './bosses';
import {
  BAT,
  BOOMCAP,
  CACTUS,
  CURSED_URN,
  GHOST,
  GRAVEWALKER,
  JACK_O_LANTERN,
  LOCUST,
  RUNNER,
  SCARAB,
  SCORPION,
  SHOOTER,
  SKELETON_BALL,
  SLIME,
  TANK,
  WASP,
  ZOMBIE,
} from './enemies';
import type { EnemyDefinition } from './enemies';
import type { IconId } from './icons';
import { DESERT_SCENERY, FOREST_SCENERY, GRAVEYARD_SCENERY } from './scenery';
import type { Scenery } from './scenery';
import { STRUCTURES } from './structures';
import type { StructureId } from './structures';
import type { EnemyMixes } from './waves';

export type BiomeId = 'forest' | 'desert' | 'graveyard';

/** How the places of `arena.ts` are used by a stage, so that no two stages are alike. */
export type LayoutVariant = {
  /**
   * Of the hills, the props and the hidden places. Before using another one, check that every plateau
   * can be reached on foot.
   */
  readonly seed: number;
  /** Quarter turns of the whole arena, counterclockwise. */
  readonly turns: 0 | 1 | 2 | 3;
  /** Swaps east and west, before the turns. */
  readonly isMirrored: boolean;
};

/** Takes the sight for a moment, every now and then. */
export type SandstormDefinition = {
  /** From the end of one to the next. */
  readonly minPause: number; // Seconds.
  readonly maxPause: number; // Seconds.
  readonly duration: number; // Seconds.
  readonly fadeDuration: number; // Seconds.
  readonly fogDensity: number;
  readonly color: number;
};

export type BiomeDefinition = {
  readonly id: BiomeId;
  readonly name: string;
  readonly icon: IconId;
  readonly description: string;
  readonly color: number;
  readonly scenery: Scenery;
  /** One for each stage. */
  readonly layouts: readonly [LayoutVariant, LayoutVariant, LayoutVariant];
  readonly enemyMixes: EnemyMixes;
  /** The one of the first stage. Later ones are stronger, see `stagesOf`. */
  readonly boss: BossDefinition;
  readonly sandstorm?: SandstormDefinition;
  /** The hidden places, and what belongs to them. All of them are in every stage. */
  readonly structures: readonly StructureId[];
};

/** A level of difficulty, which the player chooses together with the biome. */
export type TierDefinition = {
  readonly number: 1 | 2 | 3;
  readonly stageCount: number;
  /** Factors on the values of all enemies. */
  readonly enemyHp: number;
  readonly enemyDamage: number;
  /** Added to the bonus of the player. An integer, so that coin totals stay exact. */
  readonly coinBonusPercent: number;
};

/** Each one opens once the one before has been won in the same biome. */
export const TIERS: readonly TierDefinition[] = [
  { number: 1, stageCount: 1, enemyHp: 1, enemyDamage: 1, coinBonusPercent: 0 },
  { number: 2, stageCount: 2, enemyHp: 1.2, enemyDamage: 1.1, coinBonusPercent: 25 },
  { number: 3, stageCount: 3, enemyHp: 1.4, enemyDamage: 1.2, coinBonusPercent: 50 },
];

/** How a stage differs from the first one. */
type StageStep = {
  /** The enemies begin as if so much time had passed. */
  readonly headStart: number; // Seconds.
  readonly enemyHp: number;
  readonly enemyDamage: number;
  /** Before the name of the boss. */
  readonly bossTitle: string;
  readonly bossHp: number;
  readonly bossSize: number;
};

const STAGE_STEPS: readonly [StageStep, ...StageStep[]] = [
  { headStart: 0, enemyHp: 1, enemyDamage: 1, bossTitle: '', bossHp: 1, bossSize: 1 },
  { headStart: 120, enemyHp: 1.5, enemyDamage: 1.25, bossTitle: 'Öfkeli ', bossHp: 2, bossSize: 1.1 },
  { headStart: 240, enemyHp: 2.2, enemyDamage: 1.5, bossTitle: 'Kadim ', bossHp: 3.6, bossSize: 1.25 },
];

/** A part of a run, with an arena and a boss of its own. */
export type StageDefinition = {
  readonly biome: BiomeDefinition;
  readonly tier: TierDefinition;
  /** Counted from 1. */
  readonly number: number;
  readonly isLast: boolean;
  readonly headStart: number; // Seconds.
  readonly enemyHp: number;
  readonly enemyDamage: number;
  readonly boss: BossDefinition;
};

/** The stages of a run, in their order. */
export type Stages = readonly [StageDefinition, ...StageDefinition[]];

export function stagesOf(biome: BiomeDefinition, tier: TierDefinition): Stages {
  const [first, ...later] = STAGE_STEPS;
  const createStage = (step: StageStep, index: number): StageDefinition => ({
    biome,
    tier,
    number: index + 1,
    isLast: index === tier.stageCount - 1,
    headStart: step.headStart,
    enemyHp: step.enemyHp * tier.enemyHp,
    enemyDamage: step.enemyDamage * tier.enemyDamage,
    boss: {
      ...biome.boss,
      name: `${step.bossTitle}${biome.boss.name}`,
      hp: Math.round(biome.boss.hp * step.bossHp * tier.enemyHp),
      size: biome.boss.size * step.bossSize,
    },
  });
  return [
    createStage(first, 0),
    ...later.slice(0, tier.stageCount - 1).map((step, index) => createStage(step, index + 1)),
  ];
}

/** All types of enemies that regularly appear in a biome. Each of them can also be an elite. */
export function regularEnemiesOf({ enemyMixes }: BiomeDefinition): readonly EnemyDefinition[] {
  return [...new Set(enemyMixes.flatMap(({ shares }) => shares.map(([enemy]) => enemy)))];
}

/** Everyone who can appear in a biome, also those that only a boss or a structure brings. */
export function enemiesOf(biome: BiomeDefinition): readonly EnemyDefinition[] {
  const guests = biome.structures.flatMap((id) => STRUCTURES[id].guests ?? []);
  const bosses = [BOSS, biome.boss, ...guests];
  const helpers = bosses.flatMap(({ moves }) =>
    (moves?.attacks ?? []).flatMap((attack) => (attack.kind === 'summon' ? [attack.enemy] : [])),
  );
  return [...new Set([...regularEnemiesOf(biome), ...bosses, ...helpers])];
}

export const BIOMES: readonly BiomeDefinition[] = [
  {
    id: 'forest',
    name: 'Orman',
    icon: 'forest',
    description: 'Sık ağaçların arasında iskeletler dolaşır. İlk koşu için en uygun yer.',
    color: 0x5fcf6a,
    scenery: FOREST_SCENERY,
    layouts: [
      { seed: 21, turns: 0, isMirrored: false },
      { seed: 43, turns: 1, isMirrored: false },
      { seed: 73, turns: 2, isMirrored: true },
    ],
    enemyMixes: [
      { startTime: 0, shares: [[SLIME, 1]] },
      { startTime: 60, shares: [[SLIME, 0.94], [WASP, 0.06]] },
      { startTime: 90, shares: [[SLIME, 0.66], [RUNNER, 0.28], [WASP, 0.06]] },
      {
        startTime: 120,
        shares: [[SLIME, 0.5], [RUNNER, 0.23], [SHOOTER, 0.14], [BOOMCAP, 0.08], [WASP, 0.05]],
      },
      {
        startTime: 180,
        shares: [
          [SLIME, 0.36],
          [RUNNER, 0.22],
          [TANK, 0.16],
          [SHOOTER, 0.13],
          [BOOMCAP, 0.08],
          [WASP, 0.05],
        ],
      },
      // The last mix stays for the rest of the stage, so that every type keeps appearing.
      {
        startTime: 300,
        shares: [
          [SLIME, 0.27],
          [RUNNER, 0.22],
          [TANK, 0.2],
          [SHOOTER, 0.16],
          [BOOMCAP, 0.09],
          [WASP, 0.06],
        ],
      },
    ],
    boss: GOLEM,
    structures: ['grove', 'temple', 'cage', 'bush', 'moai', 'golden-key', 'microwave'],
  },
  {
    id: 'desert',
    name: 'Çöl',
    icon: 'desert',
    description: 'Zehirli akrepler, dikenli kaktüsler ve ansızın çöken kum fırtınaları.',
    color: 0xffb84d,
    scenery: DESERT_SCENERY,
    layouts: [
      { seed: 35, turns: 3, isMirrored: true },
      { seed: 45, turns: 0, isMirrored: true },
      { seed: 48, turns: 2, isMirrored: false },
    ],
    enemyMixes: [
      { startTime: 0, shares: [[SCORPION, 0.85], [CACTUS, 0.15]] },
      { startTime: 60, shares: [[SCORPION, 0.79], [CACTUS, 0.15], [LOCUST, 0.06]] },
      {
        startTime: 90,
        shares: [[SCORPION, 0.58], [CACTUS, 0.14], [SKELETON_BALL, 0.22], [LOCUST, 0.06]],
      },
      {
        startTime: 150,
        shares: [
          [SCORPION, 0.46],
          [CACTUS, 0.14],
          [SKELETON_BALL, 0.22],
          [CURSED_URN, 0.12],
          [LOCUST, 0.06],
        ],
      },
      {
        startTime: 210,
        shares: [
          [SCORPION, 0.36],
          [CACTUS, 0.14],
          [SKELETON_BALL, 0.22],
          [SCARAB, 0.12],
          [CURSED_URN, 0.1],
          [LOCUST, 0.06],
        ],
      },
    ],
    boss: STORM_WITCH,
    sandstorm: {
      minPause: 35,
      maxPause: 60,
      duration: 5,
      fadeDuration: 1,
      // The player stays visible from the usual distance of the camera, but hardly anyone else.
      fogDensity: 0.05,
      color: 0xb98a56,
    },
    structures: ['pyramid', 'oasis', 'storm-temple', 'moai', 'microwave'],
  },
  {
    id: 'graveyard',
    name: 'Mezarlık',
    icon: 'graveyard',
    description: 'Hayaletler duvarlardan geçer, yarasalar sürüyle gelir. Hiçbir yer güvenli değil.',
    color: 0x9d8bff,
    scenery: GRAVEYARD_SCENERY,
    layouts: [
      { seed: 29, turns: 1, isMirrored: true },
      { seed: 56, turns: 2, isMirrored: false },
      { seed: 94, turns: 3, isMirrored: false },
    ],
    enemyMixes: [
      { startTime: 0, shares: [[ZOMBIE, 1]] },
      { startTime: 45, shares: [[ZOMBIE, 0.92], [BAT, 0.08]] },
      { startTime: 90, shares: [[ZOMBIE, 0.7], [BAT, 0.09], [GHOST, 0.21]] },
      {
        startTime: 135,
        shares: [[ZOMBIE, 0.58], [BAT, 0.09], [GHOST, 0.22], [JACK_O_LANTERN, 0.11]],
      },
      {
        startTime: 200,
        shares: [
          [ZOMBIE, 0.45],
          [BAT, 0.09],
          [GHOST, 0.24],
          [JACK_O_LANTERN, 0.1],
          [GRAVEWALKER, 0.12],
        ],
      },
      {
        startTime: 300,
        shares: [
          [ZOMBIE, 0.38],
          [BAT, 0.1],
          [GHOST, 0.26],
          [JACK_O_LANTERN, 0.1],
          [GRAVEWALKER, 0.16],
        ],
      },
    ],
    boss: SKELETON_KING,
    structures: ['crypt', 'grove', 'temple', 'moai', 'grave-key', 'microwave'],
  },
];
