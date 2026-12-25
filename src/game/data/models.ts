import type { CreatureDefinition } from './creatureParts';
import {
  BAT,
  BOOMCAP,
  CACTUS_CREATURE,
  GHOST,
  LOCUST,
  MUSHLING,
  SCORPION,
  SKELETON_BALL,
  WASP,
} from './creatures';
import {
  BUSH_BEAST,
  CURSED_URN,
  GOLEM,
  GRAVEWALKER,
  JACK_O_LANTERN,
  SCARAB,
} from './heavyCreatures';
import {
  BONES,
  BONE_SHAPE,
  BOULDER_SHAPE,
  CACTUS_PROP,
  CAGE_BARS,
  CRYPT_FLAME,
  CRYSTAL,
  DEAD_TREE,
  FLASK_SHAPE,
  FROST_WAND_SHAPE,
  GLOWCAPS,
  GOLDEN_KEY,
  GRAVE_CROSS,
  GRAVE_KEY,
  LIGHTNING_STAFF_SHAPE,
  MICROWAVE,
  MICROWAVE_LIGHT,
  MINE_SHAPE,
  MOAI_EYES,
  PALM,
  PUMPKIN_LANTERN,
  REVOLVER_SHAPE,
  STORM_ORB,
  STORM_WHIRL_SHAPE,
  SUSPICIOUS_BUSH,
  TOMBSTONE,
  TORNADO_ROD_SHAPE,
  WATER,
  WEAPON_CHEST,
  WHIRL_SHAPE,
} from './shapes';
import type { ShapePart } from './shapes';

export type ModelId =
  | 'slime'
  | 'runner'
  | 'tank'
  | 'shooter'
  | 'scorpion'
  | 'cactus'
  | 'skeletonBall'
  | 'ghost'
  | 'zombie'
  | 'bat'
  | 'mushling'
  | 'boomcap'
  | 'wasp'
  | 'scarab'
  | 'locust'
  | 'cursedUrn'
  | 'gravewalker'
  | 'jackOLantern'
  | 'bushBeast'
  | 'graveLord'
  | 'boss'
  | 'golem'
  | 'skeletonKing'
  | 'stormWitch'
  | 'knight'
  | 'mage'
  | 'rogue'
  | 'berserker'
  | 'wizard'
  | 'assassin'
  | 'wand'
  | 'staff'
  | 'dagger'
  | 'crossbow'
  | 'blaster'
  | 'banana'
  | 'revolver'
  | 'bone'
  | 'lightningStaff'
  | 'frostWand'
  | 'flask'
  | 'mine'
  | 'tornadoRod'
  | 'whirl'
  | 'stormWhirl'
  | 'rock'
  | 'tree'
  | 'pine'
  | 'pillar'
  | 'bush'
  | 'pebble'
  | 'grassTuft'
  | 'flower'
  | 'cactusProp'
  | 'palm'
  | 'dryBush'
  | 'dryGrass'
  | 'bones'
  | 'deadTree'
  | 'deadBush'
  | 'deadGrass'
  | 'tombstone'
  | 'graveCross'
  | 'pumpkin'
  | 'glowcaps'
  | 'moaiEyes'
  | 'goldenKey'
  | 'graveKey'
  | 'cageBars'
  | 'suspiciousBush'
  | 'crystal'
  | 'water'
  | 'weaponChest'
  | 'stormOrb'
  | 'cryptFlame'
  | 'microwave'
  | 'microwaveLight'
  | 'boulder'
  | 'cliffRidge'
  | 'cliffCrag'
  | 'cliffBoulder';

/** Shapes without a model file; see `core/createOrnament`. */
export type OrnamentId = 'banana' | 'crown' | 'halo';

/** Where something sits on a bone, in the units of the skeleton. */
export type Mount = {
  readonly position?: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number]; // Euler angles in radians.
};

/** Something that a model carries or wears, and that becomes part of it. */
export type Attachment = Mount & {
  /** A file relative to `public/`, or a shape without one. */
  readonly source:
    | {
        readonly file: string;
        /** Only this part of the file, which must not be bound to a skeleton. */
        readonly node?: string;
      }
    | { readonly ornament: OrnamentId }
    | { readonly parts: readonly ShapePart[] };
  /** Without a bone it is attached to the model itself. */
  readonly bone?: string;
  readonly scale?: number;
};

/** A part of a clip. */
export type ClipCut = {
  readonly name: string;
  readonly from: number; // Seconds.
  readonly to: number; // Seconds.
};

/** The ways to attack. What the player does depends on the weapon at hand. */
export type AttackId = 'strike' | 'cast' | 'throw' | 'shoot';

/** Played by the upper body, while the legs go on with whatever the model is doing. */
export type AttackClip = ClipCut & {
  /**
   * Plays at its own speed and keeps the pose until the last of several quick attacks, instead of
   * fitting a whole movement into each of them. For weapons that are aimed.
   */
  readonly isHeld?: boolean;
};

export type DeathClip = ClipCut & {
  /** Until an enemy disappears. The player stays in the last pose. */
  readonly duration: number; // Seconds.
};

/** Another color for a part of a texture, found by its hue: green cloth can become red. */
export type Dye = {
  /** Degrees of the hue. Without them, it is for black, gray and white, which have none. */
  readonly from?: number;
  readonly to?: number;
  /** Tell skin from leather, which only is darker. Default to 0 and 1. */
  readonly minLightness?: number;
  readonly maxLightness?: number;
  /** Only its hue and saturation count, so that the shades stay. */
  readonly color: number;
  /** Factor on the lightness. Defaults to 1. */
  readonly brightness?: number;
  /** Added to the lightness, for what is black. Defaults to 0. */
  readonly lift?: number;
};

export type ModelDefinition = {
  /**
   * Relative to `public/`. Without one, and without a creature, the model is made of its attachments
   * alone.
   */
  readonly file?: string;
  /** Built by the game, with its own animations. */
  readonly creature?: CreatureDefinition;
  /**
   * The axis along which the model is scaled to `size`, and then centered and put on the ground.
   * Without it, `size` is a factor on the size in the file, whose origin is kept. That way,
   * models that share a skeleton stay in proportion, whatever they wear on their heads.
   */
  readonly fitAxis?: 'x' | 'y' | 'z';
  /** Units, or a factor without a `fitAxis`. Relative to the enemy's own size for enemies. */
  readonly size: number;
  /** Factor on the width and the depth. Defaults to 1. */
  readonly stretch?: number;
  /** Files with animations, for models that come without their own. */
  readonly animationFiles?: readonly string[];
  /** Names of the animation clips; models without them stand still. */
  readonly idleClip?: string;
  readonly walkClip?: string;
  /** Played in the air. Defaults to the walk clip. */
  readonly airClip?: string;
  /** Defaults to the walk clip. */
  readonly dashClip?: string;
  readonly attackClips?: Readonly<Partial<Record<AttackId, AttackClip>>>;
  /** Added on top of everything else, from the hips upward. Has to end in the pose it starts in. */
  readonly flinchClip?: string;
  readonly deathClip?: DeathClip;
  /** Playback speeds of the walk and dash clips. Default to 1. */
  readonly walkClipSpeed?: number;
  readonly dashClipSpeed?: number;
  /**
   * Draws all parts as one with toon shading and an outline, which also keeps crowds fast. For
   * models that need no fine textures, because only their colors at the vertices are kept.
   */
  readonly isToon?: boolean;
  /** Only for toon models. */
  readonly attachments?: readonly Attachment[];
  /**
   * How the player holds a weapon that does not point along the socket of the hand by itself.
   * While they aim, its X points ahead and its Y up; while the arm hangs, X points down.
   */
  readonly grip?: Mount;
  /**
   * Replaces the colors of materials, by the names they have in the file. Multiplied with the
   * texture of those that have one, and the color of the light of those that glow.
   */
  readonly colors?: Readonly<Record<string, number>>;
  /** The first one that fits counts. Only for toon models, and not for what is attached to them. */
  readonly dyes?: readonly Dye[];
  /** Parts of the file that are not wanted in the game. */
  readonly hiddenNodes?: readonly string[];
};

const ADVENTURERS = 'models/kaykit/adventurers';
const SKELETONS = 'models/kaykit/skeletons';

/** All KayKit characters share a skeleton, and with it the animations. */
const KAYKIT = {
  isToon: true,
  animationFiles: [
    'models/kaykit-anims/Rig_Medium_General.glb',
    'models/kaykit-anims/Rig_Medium_MovementBasic.glb',
    'models/kaykit-anims/Rig_Medium_CombatMelee.glb',
    'models/kaykit-anims/Rig_Medium_CombatRanged.glb',
    'models/kaykit-anims/Rig_Medium_Special.glb',
  ],
  idleClip: 'Idle_A',
  flinchClip: 'Hit_B',
} as const;

// The attacks of the enemies land in the middle of the cut, see `ENEMY_ATTACK_DURATION`.
const PUNCH = { name: 'Melee_Unarmed_Attack_Punch_A', from: 0.25, to: 0.85 } as const;
const CHOP = { name: 'Melee_1H_Attack_Chop', from: 0.32, to: 0.92 } as const;
const HEAVY_CHOP = { name: 'Melee_2H_Attack_Chop', from: 0.4, to: 1.4 } as const;
const CAST = { name: 'Ranged_Magic_Shoot', from: 0, to: 0.5 } as const;

const SKELETON = {
  ...KAYKIT,
  colors: { Glow: 0xffa81a },
  attackClips: { strike: PUNCH },
  // The bones fall apart. Until they lie still, it would take 2 seconds.
  deathClip: { name: 'Skeletons_Death', from: 0, to: 0.7, duration: 0.55 },
} as const;

/** The animations that every creature has, by the names in `data/creatures.ts`. */
const CREATURE = {
  isToon: true,
  size: 1,
  idleClip: 'idle',
  walkClip: 'walk',
  flinchClip: 'flinch',
  attackClips: {
    strike: { name: 'attack', from: 0, to: 0.6 },
    cast: { name: 'attack', from: 0, to: 0.6 },
  },
  deathClip: { name: 'death', from: 0, to: 0.6, duration: 0.55 },
} as const;

/** Drawn like the characters, so that they stand out from the arena. */
const TOKEN = { isToon: true, size: 1 } as const;

/** Skin as green as that of the dead. Has to come before the dyes of the clothes. */
const DEAD_SKIN: Dye = { from: 12, to: 40, minLightness: 0.66, color: 0x6f9a55, brightness: 0.72 };

// The bones as three.js names them, which leaves out the dots. The hands have sockets in which the
// weapons of KayKit fit as they are.
export const RIGHT_HAND = 'handslotr';
export const LEFT_HAND = 'handslotl';
const HEAD = 'head';
const CHEST = 'chest';

// At size 1 and speed 1, the feet cover this many units per second: Walking_A 0.8, Walking_B 1.3,
// Walking_C 0.6, Running_A 3.4, Running_B 7.5. The speeds below make them match the ground.
const PLAYER = {
  ...KAYKIT,
  size: 0.85,
  walkClip: 'Running_A',
  walkClipSpeed: 1.5,
  airClip: 'Jump_Idle',
  dashClip: 'Running_B',
  dashClipSpeed: 1.8,
  // The projectile leaves at the beginning of the cut, so they start right before the arm comes
  // down.
  attackClips: {
    strike: { name: 'Melee_1H_Attack_Chop', from: 0.42, to: 0.95 },
    cast: { name: 'Ranged_Magic_Shoot', from: 0.1, to: 0.55 },
    throw: { name: 'Throw', from: 0.55, to: 1.15 },
    shoot: { name: 'Ranged_1H_Shoot', from: 0.45, to: 1, isHeld: true },
  },
  deathClip: { name: 'Death_A', from: 0, to: 0.8, duration: 0.8 },
} as const;

export const MODELS: Readonly<Record<ModelId, ModelDefinition>> = {
  slime: {
    ...SKELETON,
    file: `${SKELETONS}/Skeleton_Minion.glb`,
    size: 0.6,
    walkClip: 'Running_A',
  },
  runner: {
    ...SKELETON,
    file: `${SKELETONS}/Skeleton_Rogue.glb`,
    size: 0.95,
    stretch: 0.8,
    walkClip: 'Running_B',
  },
  tank: {
    ...SKELETON,
    file: `${SKELETONS}/Skeleton_Warrior.glb`,
    size: 0.72,
    stretch: 1.15,
    walkClip: 'Walking_C',
    walkClipSpeed: 1.5,
    attackClips: { strike: CHOP },
    attachments: [
      { source: { file: `${SKELETONS}/Skeleton_Blade.gltf` }, bone: RIGHT_HAND },
      { source: { file: `${SKELETONS}/Skeleton_Shield_Large_A.gltf` }, bone: LEFT_HAND },
    ],
  },
  shooter: {
    ...SKELETON,
    file: `${SKELETONS}/Skeleton_Mage.glb`,
    size: 0.65,
    walkClip: 'Walking_B',
    walkClipSpeed: 2,
    attackClips: { cast: CAST },
    attachments: [{ source: { file: `${SKELETONS}/Skeleton_Staff.gltf` }, bone: RIGHT_HAND }],
  },
  scorpion: { ...CREATURE, creature: SCORPION, walkClipSpeed: 1.2 },
  cactus: { ...CREATURE, creature: CACTUS_CREATURE },
  skeletonBall: { ...CREATURE, creature: SKELETON_BALL, walkClipSpeed: 1.3 },
  ghost: { ...CREATURE, creature: GHOST },
  zombie: {
    ...KAYKIT,
    file: `${ADVENTURERS}/Mage.glb`,
    size: 0.62,
    hiddenNodes: ['Mage_Hat', 'Mage_Cape'],
    dyes: [
      DEAD_SKIN,
      // Black hair would be all that one sees of them in the dark.
      { maxLightness: 0.2, color: 0x7d8a5c, lift: 0.26 },
      { from: 220, to: 275, color: 0x6b5a44, brightness: 0.95 },
      { from: 0, to: 60, color: 0x5c4a3a, brightness: 0.8 },
    ],
    walkClip: 'Skeletons_Walking',
    walkClipSpeed: 1.7,
    attackClips: { strike: PUNCH },
    deathClip: { name: 'Death_A', from: 0, to: 0.8, duration: 0.7 },
  },
  bat: { ...CREATURE, creature: BAT },
  mushling: { ...CREATURE, creature: MUSHLING, walkClipSpeed: 1.3 },
  boomcap: { ...CREATURE, creature: BOOMCAP, walkClipSpeed: 1.2 },
  wasp: { ...CREATURE, creature: WASP },
  scarab: { ...CREATURE, creature: SCARAB },
  locust: { ...CREATURE, creature: LOCUST },
  cursedUrn: { ...CREATURE, creature: CURSED_URN },
  gravewalker: { ...CREATURE, creature: GRAVEWALKER },
  jackOLantern: { ...CREATURE, creature: JACK_O_LANTERN, walkClipSpeed: 1.1 },
  bushBeast: { ...CREATURE, creature: BUSH_BEAST },
  graveLord: {
    ...SKELETON,
    file: `${SKELETONS}/Skeleton_Rogue.glb`,
    size: 0.85,
    stretch: 1.05,
    colors: { Glow: 0x4f8cff },
    // Black cloth instead of the red one.
    dyes: [{ from: 320, to: 360, color: 0x2c3358, brightness: 0.75 }],
    walkClip: 'Walking_A',
    walkClipSpeed: 1.2,
    attackClips: { strike: HEAVY_CHOP, cast: CAST },
    deathClip: { name: 'Death_B', from: 0.3, to: 2.2, duration: 1.7 },
    attachments: [
      { source: { file: `${SKELETONS}/Skeleton_Axe.gltf` }, bone: RIGHT_HAND, scale: 1.35 },
    ],
  },
  // The tank without its helmet. The golem of the pack is not free.
  boss: {
    ...SKELETON,
    file: `${SKELETONS}/Skeleton_Warrior.glb`,
    size: 0.95,
    stretch: 1.1,
    colors: { skeleton: 0xff8c84, Glow: 0xff2a10 },
    hiddenNodes: ['Skeleton_Warrior_Helmet'],
    walkClip: 'Walking_A',
    attackClips: { strike: HEAVY_CHOP },
    // Sways for a moment before it falls on its face.
    deathClip: { name: 'Death_B', from: 0.3, to: 2.2, duration: 1.7 },
    attachments: [
      { source: { ornament: 'crown' }, bone: HEAD, position: [0, 0.72, 0], scale: 0.9 },
      { source: { file: `${SKELETONS}/Skeleton_Axe.gltf` }, bone: RIGHT_HAND, scale: 1.2 },
    ],
  },
  golem: {
    ...CREATURE,
    creature: GOLEM,
    attackClips: { strike: { name: 'attack', from: 0, to: 1 } },
    deathClip: { name: 'death', from: 0, to: 1.2, duration: 1.6 },
  },
  // The boss in gold, with the cape of the runner.
  skeletonKing: {
    ...SKELETON,
    file: `${SKELETONS}/Skeleton_Warrior.glb`,
    size: 0.92,
    stretch: 1.05,
    colors: { skeleton: 0xffe2a0, Glow: 0xb85cff },
    hiddenNodes: ['Skeleton_Warrior_Helmet', 'Skeleton_Warrior_Cloak'],
    walkClip: 'Walking_A',
    walkClipSpeed: 1.3,
    attackClips: { strike: HEAVY_CHOP },
    deathClip: { name: 'Death_B', from: 0.3, to: 2.2, duration: 1.7 },
    attachments: [
      { source: { ornament: 'crown' }, bone: HEAD, position: [0, 0.7, 0], scale: 1.12 },
      {
        source: { file: `${SKELETONS}/Skeleton_Rogue.glb`, node: 'Skeleton_Rogue_Cape' },
        bone: CHEST,
        position: [0, 0.24, 0],
        scale: 1.15,
      },
      { source: { file: `${SKELETONS}/Skeleton_Blade.gltf` }, bone: RIGHT_HAND, scale: 1.6 },
    ],
  },
  // The mage with green skin, in the colors of a thunderstorm.
  stormWitch: {
    ...KAYKIT,
    file: `${ADVENTURERS}/Mage.glb`,
    size: 0.86,
    dyes: [
      { from: 12, to: 40, minLightness: 0.66, color: 0x8fc46a, brightness: 0.85 },
      { from: 225, to: 275, color: 0x2f3f7a, brightness: 0.7 },
      { from: 315, to: 345, color: 0xffd23a, brightness: 1.15 },
      { maxLightness: 0.2, color: 0x8a5fc0, lift: 0.22 },
    ],
    // Her feet never touch the ground.
    walkClip: 'Jump_Idle',
    attackClips: { strike: CAST, cast: CAST },
    deathClip: { name: 'Death_A', from: 0, to: 0.8, duration: 1.2 },
    attachments: [{ source: { parts: LIGHTNING_STAFF_SHAPE }, bone: RIGHT_HAND }],
  },
  knight: {
    ...PLAYER,
    file: `${ADVENTURERS}/Knight.glb`,
    attachments: [
      { source: { file: `${ADVENTURERS}/shield_round_color.gltf` }, bone: LEFT_HAND },
    ],
  },
  mage: { ...PLAYER, file: `${ADVENTURERS}/Mage.glb` },
  rogue: {
    ...PLAYER,
    file: `${ADVENTURERS}/Rogue_Hooded.glb`,
    walkClip: 'Running_B',
    walkClipSpeed: 1.1,
  },
  // The knight without his armor for the head, but with the helmet of a skeleton.
  berserker: {
    ...PLAYER,
    file: `${ADVENTURERS}/Knight.glb`,
    size: 0.9,
    hiddenNodes: ['Knight_Helmet', 'Knight_HelmetVisor', 'Knight_Cape'],
    // Red hair and beard.
    dyes: [{ from: 28, to: 48, minLightness: 0.45, color: 0xd8502a, brightness: 0.72 }],
    attachments: [
      {
        source: {
          file: `${SKELETONS}/Skeleton_Warrior.glb`,
          node: 'Skeleton_Warrior_Helmet',
        },
        bone: HEAD,
      },
    ],
  },
  // The mage in ice blue.
  wizard: {
    ...PLAYER,
    file: `${ADVENTURERS}/Mage.glb`,
    dyes: [
      { from: 225, to: 270, color: 0x2f8fd8, brightness: 1.25 },
      { from: 315, to: 345, color: 0xe8b23a, brightness: 1.1 },
      { from: 18, to: 28, maxLightness: 0.66, color: 0xe0c25a, brightness: 1.1 },
    ],
  },
  // The rogue in black and crimson.
  assassin: {
    ...PLAYER,
    file: `${ADVENTURERS}/Rogue_Hooded.glb`,
    walkClip: 'Running_B',
    walkClipSpeed: 1.1,
    dyes: [
      { from: 145, to: 163, color: 0x8a2438, brightness: 0.85 },
      { from: 163, to: 200, color: 0x3a3048, brightness: 0.8 },
    ],
  },
  wand: {
    isToon: true,
    file: `${ADVENTURERS}/wand.gltf`,
    size: 1,
    attachments: [{ source: { ornament: 'halo' }, position: [0, 0.85, 0], scale: 0.4 }],
  },
  staff: { isToon: true, file: `${ADVENTURERS}/staff.gltf`, size: 1 },
  dagger: { isToon: true, file: `${ADVENTURERS}/dagger.gltf`, size: 1 },
  crossbow: {
    isToon: true,
    file: `${ADVENTURERS}/crossbow_1handed.gltf`,
    size: 1,
    grip: { rotation: [0, Math.PI / 2, 0] },
  },
  blaster: {
    isToon: true,
    file: 'models/blaster/blaster.glb',
    fitAxis: 'z',
    size: 0.95,
    grip: { position: [0.12, -0.16, 0], rotation: [0, -Math.PI / 2, 0] },
  },
  banana: {
    isToon: true,
    size: 1,
    attachments: [{ source: { ornament: 'banana' }, position: [0, 0.35, 0], scale: 0.85 }],
  },
  revolver: { ...TOKEN, attachments: [{ source: { parts: REVOLVER_SHAPE } }] },
  bone: {
    ...TOKEN,
    attachments: [{ source: { parts: BONE_SHAPE }, position: [0, 0.32, 0], scale: 0.9 }],
  },
  lightningStaff: { ...TOKEN, attachments: [{ source: { parts: LIGHTNING_STAFF_SHAPE } }] },
  frostWand: { ...TOKEN, attachments: [{ source: { parts: FROST_WAND_SHAPE } }] },
  flask: {
    ...TOKEN,
    attachments: [{ source: { parts: FLASK_SHAPE }, position: [0, 0.2, 0], scale: 0.6 }],
  },
  mine: { ...TOKEN, attachments: [{ source: { parts: MINE_SHAPE } }] },
  tornadoRod: { ...TOKEN, attachments: [{ source: { parts: TORNADO_ROD_SHAPE } }] },
  whirl: { ...TOKEN, attachments: [{ source: { parts: WHIRL_SHAPE } }] },
  stormWhirl: { ...TOKEN, attachments: [{ source: { parts: STORM_WHIRL_SHAPE } }] },
  // The props and cliffs come in bright turquoise, which would not fit the dark arena.
  rock: {
    file: 'models/props/rock.glb',
    fitAxis: 'y',
    size: 0.8,
    colors: { stone: 0x6b7078 },
  },
  tree: {
    file: 'models/props/tree.glb',
    fitAxis: 'y',
    size: 4,
    colors: { leafsGreen: 0x3f6b35, woodBark: 0x5a4030 },
  },
  pine: {
    file: 'models/props/pine.glb',
    fitAxis: 'y',
    size: 4.5,
    colors: { leafsDark: 0x2c5040, woodBarkDark: 0x4a3528 },
  },
  pillar: {
    file: 'models/props/pillar.glb',
    fitAxis: 'y',
    size: 3,
    colors: { stone: 0x8a8f98, stoneDark: 0x5f646e, _defaultMat: 0x8a8f98 },
  },
  bush: {
    file: 'models/props/bush.glb',
    fitAxis: 'y',
    size: 0.8,
    colors: { grass: 0x47703a },
  },
  pebble: {
    file: 'models/props/pebble.glb',
    fitAxis: 'y',
    size: 0.3,
    colors: { stone: 0x6b7078 },
  },
  grassTuft: {
    file: 'models/props/grass_tuft.glb',
    fitAxis: 'y',
    size: 0.4,
    colors: { grass: 0x5d8a3c },
  },
  // The bush again, small and white, so that every copy can have a color of its own.
  flower: {
    file: 'models/props/bush.glb',
    fitAxis: 'y',
    size: 0.32,
    colors: { grass: 0xffffff },
  },
  cactusProp: { size: 1, attachments: [{ source: { parts: CACTUS_PROP } }] },
  palm: { size: 1, attachments: [{ source: { parts: PALM } }] },
  dryBush: {
    file: 'models/props/bush.glb',
    fitAxis: 'y',
    size: 0.7,
    colors: { grass: 0x9a7f4c },
  },
  dryGrass: {
    file: 'models/props/grass_tuft.glb',
    fitAxis: 'y',
    size: 0.38,
    colors: { grass: 0xb0935a },
  },
  bones: { size: 1, attachments: [{ source: { parts: BONES } }] },
  deadTree: { size: 1, attachments: [{ source: { parts: DEAD_TREE } }] },
  deadBush: {
    file: 'models/props/bush.glb',
    fitAxis: 'y',
    size: 0.75,
    colors: { grass: 0x4a4f4c },
  },
  deadGrass: {
    file: 'models/props/grass_tuft.glb',
    fitAxis: 'y',
    size: 0.4,
    colors: { grass: 0x5d6a5a },
  },
  tombstone: { size: 1, attachments: [{ source: { parts: TOMBSTONE } }] },
  graveCross: { size: 1, attachments: [{ source: { parts: GRAVE_CROSS } }] },
  pumpkin: { size: 1, attachments: [{ source: { parts: PUMPKIN_LANTERN } }] },
  glowcaps: { size: 1, attachments: [{ source: { parts: GLOWCAPS } }] },
  moaiEyes: { ...TOKEN, attachments: [{ source: { parts: MOAI_EYES } }] },
  goldenKey: { ...TOKEN, attachments: [{ source: { parts: GOLDEN_KEY } }] },
  graveKey: { ...TOKEN, attachments: [{ source: { parts: GRAVE_KEY } }] },
  cageBars: { ...TOKEN, attachments: [{ source: { parts: CAGE_BARS } }] },
  suspiciousBush: { ...TOKEN, attachments: [{ source: { parts: SUSPICIOUS_BUSH } }] },
  crystal: { ...TOKEN, attachments: [{ source: { parts: CRYSTAL } }] },
  water: { ...TOKEN, attachments: [{ source: { parts: WATER } }] },
  weaponChest: { ...TOKEN, attachments: [{ source: { parts: WEAPON_CHEST } }] },
  stormOrb: { ...TOKEN, attachments: [{ source: { parts: STORM_ORB } }] },
  cryptFlame: { ...TOKEN, attachments: [{ source: { parts: CRYPT_FLAME } }] },
  microwave: { ...TOKEN, attachments: [{ source: { parts: MICROWAVE } }] },
  microwaveLight: { ...TOKEN, attachments: [{ source: { parts: MICROWAVE_LIGHT } }] },
  boulder: { ...TOKEN, attachments: [{ source: { parts: BOULDER_SHAPE } }] },
  // One unit tall, so that the scale of a cliff is its height.
  cliffRidge: {
    file: 'models/props/cliff_ridge.glb',
    fitAxis: 'y',
    size: 1,
    colors: { stone: 0x6d7276, _defaultMat: 0x585d62 },
  },
  cliffCrag: {
    file: 'models/props/cliff_crag.glb',
    fitAxis: 'y',
    size: 1,
    colors: { stone: 0x74736e, _defaultMat: 0x5c5b57 },
  },
  cliffBoulder: {
    file: 'models/props/cliff_boulder.glb',
    fitAxis: 'y',
    size: 1,
    colors: { stone: 0x676d6c, _defaultMat: 0x535857 },
  },
};

export const ANIMATION_FADE = 0.15; // Seconds to blend from one clip into the next.
/** The same for a death, which is over so soon that a longer one would swallow its beginning. */
export const DEATH_FADE = 0.06; // Seconds.
/** Share of an attack in which it blends in, and out again at the end. */
export const ATTACK_FADE = 0.25;
/** Of a flinch. Hits during one do not start another, or fast weapons would freeze the pose. */
export const FLINCH_DURATION = 0.35; // Seconds.

/** Models that take longer to load are skipped, so that they never block the game. */
export const MODEL_LOAD_TIMEOUT = 15; // Seconds.

/** Share of the triangles that the enemies without animation keep. */
export const CROWD_DETAIL = 0.35;

/** Enemies farther from the camera than this are drawn without animation. */
export const ANIMATED_ENEMY_DISTANCE = 25; // Units.
/** How much farther an animated enemy may get before it loses its animation. */
export const ANIMATED_ENEMY_MARGIN = 2; // Units.
/** Each one costs a draw call and an animation mixer, so only the closest are animated. */
export const MAX_ANIMATED_ENEMIES = 30;
/** Falling enemies come on top of those. Any more just disappear, but never a boss. */
export const MAX_DYING_ENEMIES = 16;
