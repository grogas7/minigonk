export type ModelId =
  | 'slime'
  | 'runner'
  | 'tank'
  | 'shooter'
  | 'boss'
  | 'knight'
  | 'mage'
  | 'rogue'
  | 'wand'
  | 'staff'
  | 'dagger'
  | 'crossbow'
  | 'blaster'
  | 'rock'
  | 'tree'
  | 'pine'
  | 'pillar'
  | 'bush'
  | 'pebble'
  | 'grassTuft'
  | 'flower'
  | 'cliffRidge'
  | 'cliffCrag'
  | 'cliffBoulder';

/** Shapes without a model file; see `core/createOrnament`. */
export type OrnamentId = 'crown' | 'halo';

/** Where something sits on a bone, in the units of the skeleton. */
export type Mount = {
  readonly position?: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number]; // Euler angles in radians.
};

/** Something that a model carries or wears, and that becomes part of it. */
export type Attachment = Mount & {
  /** A file relative to `public/`, or a shape. */
  readonly source: { readonly file: string } | { readonly ornament: OrnamentId };
  /** Without a bone it is attached to the model itself. */
  readonly bone?: string;
  readonly scale?: number;
};

/** A part of a clip that is played on top of whatever the model is doing. */
export type AttackClip = {
  readonly name: string;
  readonly from: number; // Seconds.
  readonly to: number; // Seconds.
};

export type ModelDefinition = {
  readonly file: string; // Relative to `public/`.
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
  readonly attackClip?: AttackClip;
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
  /** How the player holds a weapon that does not point along the socket of the hand by itself. */
  readonly grip?: Mount;
  /**
   * Replaces the colors of materials, by the names they have in the file. Multiplied with the
   * texture of those that have one, and the color of the light of those that glow.
   */
  readonly colors?: Readonly<Record<string, number>>;
  /** Parts of the file that are not wanted in the game. */
  readonly hiddenNodes?: readonly string[];
};

const ADVENTURERS = 'models/kaykit/adventurers';
const SKELETONS = 'models/kaykit/skeletons';

/** All KayKit characters share a skeleton, and with it the animations. */
const KAYKIT = {
  isToon: true,
  animationFiles: [
    'models/kaykit/animations/Rig_Medium_General.glb',
    'models/kaykit/animations/Rig_Medium_MovementBasic.glb',
  ],
  idleClip: 'Idle_A',
} as const;

const SKELETON = { ...KAYKIT, colors: { Glow: 0xffa81a } } as const;

// The bones as three.js names them, which leaves out the dots. The hands have sockets in which the
// weapons of KayKit fit as they are.
export const RIGHT_HAND = 'handslotr';
const LEFT_HAND = 'handslotl';
const HEAD = 'head';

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
  // From the arm drawn back to the end of the throw.
  attackClip: { name: 'Throw', from: 0.5, to: 1.2 },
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
    attachments: [{ source: { file: `${SKELETONS}/Skeleton_Staff.gltf` }, bone: RIGHT_HAND }],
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
    attachments: [
      { source: { ornament: 'crown' }, bone: HEAD, position: [0, 0.72, 0], scale: 0.9 },
      { source: { file: `${SKELETONS}/Skeleton_Axe.gltf` }, bone: RIGHT_HAND, scale: 1.2 },
    ],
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
    grip: { rotation: [-Math.PI / 2, 0, Math.PI / 2] },
  },
  blaster: {
    isToon: true,
    file: 'models/blaster/blaster.glb',
    fitAxis: 'z',
    size: 0.95,
    grip: { position: [0.16, 0.12, 0], rotation: [Math.PI / 2, 0, Math.PI / 2] },
  },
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
/** Share of an attack in which it blends in, and out again at the end. */
export const ATTACK_FADE = 0.25;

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
