export type ModelId =
  | 'slime'
  | 'runner'
  | 'tank'
  | 'shooter'
  | 'boss'
  | 'player'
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

export type ModelDefinition = {
  readonly file: string; // Relative to `public/`.
  /** The axis along which the model is scaled to `size`. */
  readonly fitAxis: 'x' | 'y' | 'z';
  /** Units. Relative to the enemy's own size for enemies. */
  readonly size: number;
  /** Names of the animation clips; models without them stand still. */
  readonly idleClip?: string;
  readonly walkClip?: string;
  /** Played in the air. Defaults to the walk clip. */
  readonly airClip?: string;
  /** Playback speed of the walk clip. Defaults to 1. */
  readonly walkClipSpeed?: number;
  /**
   * Draws all skinned parts as one, which keeps crowds fast. Only for models with plain
   * colors: textures are lost, and the parts can no longer be recolored separately.
   */
  readonly mergeParts?: boolean;
  /** Factor on the colors, for models too dark to stand out in the arena. Defaults to 1. */
  readonly brightness?: number;
  /** Replaces the colors of materials, by the names they have in the file. */
  readonly colors?: Readonly<Record<string, number>>;
  /** Parts of the file that are not wanted in the game. */
  readonly hiddenNodes?: readonly string[];
};

const IDLE = 'CharacterArmature|Idle';
const WALK = 'CharacterArmature|Walk';
const RUN = 'CharacterArmature|Run';

export const MODELS: Readonly<Record<ModelId, ModelDefinition>> = {
  slime: {
    file: 'models/monsters/slime.glb',
    mergeParts: true,
    brightness: 3,
    fitAxis: 'y',
    size: 1.1,
    idleClip: IDLE,
    walkClip: WALK,
  },
  runner: {
    file: 'models/monsters/runner.glb',
    mergeParts: true,
    brightness: 2,
    fitAxis: 'y',
    size: 1.8,
    idleClip: IDLE,
    walkClip: RUN,
    walkClipSpeed: 1.4,
  },
  tank: {
    file: 'models/monsters/tank.glb',
    mergeParts: true,
    brightness: 1.5,
    fitAxis: 'y',
    size: 1.4,
    idleClip: IDLE,
    walkClip: WALK,
  },
  // The slime in another color.
  shooter: {
    file: 'models/monsters/slime.glb',
    mergeParts: true,
    brightness: 3,
    colors: { Green_Main: 0x7a2a7a },
    fitAxis: 'y',
    size: 1.1,
    idleClip: IDLE,
    walkClip: WALK,
  },
  boss: {
    file: 'models/monsters/boss.glb',
    mergeParts: true,
    brightness: 2,
    fitAxis: 'y',
    size: 1.5,
    idleClip: IDLE,
    walkClip: WALK,
  },
  player: {
    file: 'models/characters/player.glb',
    fitAxis: 'y',
    size: 1.92,
    idleClip: IDLE,
    // The model has no walk clip.
    walkClip: 'CharacterArmature|Run_Gun',
    airClip: 'CharacterArmature|Jump_Idle',
    // The file carries a whole arsenal in the right hand.
    hiddenNodes: [
      'AK',
      'GrenadeLauncher',
      'Knife_1',
      'Knife_2',
      'Pistol',
      'Revolver',
      'Revolver_Small',
      'RocketLauncher',
      'ShortCannon',
      'Shotgun',
      'Shovel',
      'SMG',
      'Sniper',
      'Sniper_2',
    ],
  },
  blaster: { file: 'models/blaster/blaster.glb', fitAxis: 'z', size: 0.84 },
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

/** Material of the player model that takes the character's color. */
export const PLAYER_TINT_MATERIAL = 'Character_Main';

/** Where the player holds the weapon, relative to a bone of the player model. */
export const PLAYER_WEAPON_MOUNT = {
  bone: 'Index1R',
  position: [0.35, 0.14, -0.068], // Units.
  rotation: [1.501, -0.518, 1.327], // Euler angles in radians.
} as const;

export const ANIMATION_FADE = 0.15; // Seconds to blend from one clip into the next.

/** Models that take longer to load are skipped, so that they never block the game. */
export const MODEL_LOAD_TIMEOUT = 15; // Seconds.

/** Enemies farther from the camera than this are drawn without animation. */
export const ANIMATED_ENEMY_DISTANCE = 25; // Units.
/** How much farther an animated enemy may get before it loses its animation. */
export const ANIMATED_ENEMY_MARGIN = 2; // Units.
/** Each one costs a draw call and an animation mixer, so only the closest are animated. */
export const MAX_ANIMATED_ENEMIES = 30;
