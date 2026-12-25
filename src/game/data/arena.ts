import type { ModelId } from './models';

/** Length of each side of the walkable square. Nobody can leave it. */
export const ARENA_SIZE = 150; // Units.
/** Of level ground, below the platforms and at the player's start. The hills start from it. */
export const GROUND_HEIGHT = 0; // Units.

/** The noise rises and sinks by up to this much; `LANDFORMS` come on top of it. */
export const TERRAIN_HEIGHT = 2.8; // Units.
/** Squares along each side of the hilly part of the ground. */
export const TERRAIN_SEGMENTS = 128;
/** How far the hills go on behind the edge of the arena. */
export const TERRAIN_MARGIN = 14; // Units.
/** Radius of the level ground around the player's start. */
export const TERRAIN_SPAWN_RADIUS = 8; // Units.
/** The hills begin over this distance around level ground: the start, platforms and landmarks. */
export const TERRAIN_FLAT_MARGIN = 10; // Units.
/** Fractal noise: every octave adds smaller and lower hills to those of the one before. */
export const TERRAIN_NOISE = {
  seed: 21,
  hillSize: 30, // Units from one of the largest hills to the next, roughly.
  octaves: 3,
  /** How much smaller the hills of the next octave are. */
  lacunarity: 2.2,
  /** Height of the next octave, as a share of this one's. */
  gain: 0.3,
};

export type Landform = {
  readonly x: number;
  readonly z: number;
  /** From the middle to the foot. */
  readonly radiusX: number; // Units.
  readonly radiusZ: number; // Units.
  /** Of a hill in the middle; negative for a valley. */
  readonly height: number; // Units.
};

/** The large hills and valleys, away from the platforms, which would flatten them. */
export const LANDFORMS: readonly Landform[] = [
  { x: 40, z: -16, radiusX: 23, radiusZ: 19, height: 3.6 },
  { x: 37, z: 32, radiusX: 24, radiusZ: 20, height: 3.2 },
  { x: -37, z: 6, radiusX: 18, radiusZ: 20, height: 3.2 },
  { x: 66, z: -28, radiusX: 14, radiusZ: 26, height: -2 },
  { x: -40, z: 44, radiusX: 28, radiusZ: 15, height: -1.8 },
];
/** Above it, no trees grow, and rocks take their place. */
export const HIGHLAND_HEIGHT = 1.5; // Units.

export type GroundId = 'meadow' | 'grass' | 'sand' | 'stone' | 'rock';

export type GroundDefinition = {
  readonly file: string; // Relative to `public/`.
  readonly tileSize: number; // Units covered by one repetition of the texture.
  /** Multiplied with the texture, to keep the ground darker than the enemies on it. */
  readonly tint: number;
  /** Used alone when the texture is missing. */
  readonly fallbackColor: number;
};

export const GROUNDS: Readonly<Record<GroundId, GroundDefinition>> = {
  meadow: {
    file: 'textures/meadow.jpg',
    tileSize: 11.25,
    tint: 0x9aa890,
    fallbackColor: 0x2c3a26,
  },
  grass: { file: 'textures/grass.jpg', tileSize: 6, tint: 0xa8a8b0, fallbackColor: 0x2c3a26 },
  sand: { file: 'textures/sand.jpg', tileSize: 8, tint: 0x8c8478, fallbackColor: 0x5c5140 },
  stone: { file: 'textures/stone.jpg', tileSize: 6, tint: 0x7c7c84, fallbackColor: 0x44444a },
  rock: { file: 'textures/rock.jpg', tileSize: 4, tint: 0x8a8a8a, fallbackColor: 0x5a5f66 },
};

export const ARENA_GROUND: GroundId = 'meadow';
/** Multiplied with the ground: grass in the hollows, dirt on the hills, plain in between. */
export const GROUND_COLORS = { grass: 0x8fc27a, plain: 0xffffff, dirt: 0xc9a27c };
/** How strongly the height colors the ground. At 1, only the highest hills are all dirt. */
export const GROUND_HEIGHT_TINT = 1.5;
/** Random patches of the same colors, which hide the repetition of the texture. */
export const GROUND_PATCH_TINT = 0.6;
export const GROUND_PATCH_SIZE = 17; // Units from one patch to the next, roughly.

export const SKY_COLOR = 0x0a1a3c; // Straight up.
/** Of the sky at the horizon and of the fog, so that the ground fades into the sky. */
export const HORIZON_COLOR = 0x143f48;
/** Thickens with the square of the distance: 12% at 30 units, half at 69, all of it at 200. */
export const FOG_DENSITY = 0.012;
/** The ground reaches this far, where the fog hides its edge. Below the camera's far plane. */
export const GROUND_RADIUS = 350; // Units.

export type MountainRange = {
  readonly distance: number; // Units from the middle of the arena.
  readonly minHeight: number; // Units.
  readonly maxHeight: number; // Units.
  /** Of the peaks. The foot has the color of the horizon, as if it stood in the fog. */
  readonly color: number;
};

/** Silhouettes at the horizon, from back to front: pale ones in the haze, and dark ones. */
export const MOUNTAIN_RANGES: readonly MountainRange[] = [
  { distance: 270, minHeight: 34, maxHeight: 78, color: 0x1e4a57 },
  { distance: 215, minHeight: 14, maxHeight: 44, color: 0x0a1f29 },
];
export const MOUNTAIN_SEED = 7;

export type CliffRow = {
  readonly models: readonly ModelId[];
  readonly spacing: number; // Units between the middles of two neighbors.
  readonly minHeight: number; // Units.
  readonly maxHeight: number; // Units.
  /** Free space between the edge of the arena and the closest point of every rock. */
  readonly setback: number; // Units.
};

/** The rocks around the arena, from the inner to the outer row. */
export const CLIFF_ROWS: readonly CliffRow[] = [
  {
    models: ['cliffBoulder', 'cliffRidge', 'cliffCrag'],
    spacing: 5,
    minHeight: 3,
    maxHeight: 6,
    // The boss reaches 1.32 units beyond its hit area, which stops at the edge.
    setback: 1.5,
  },
  {
    models: ['cliffRidge', 'cliffCrag'],
    spacing: 8,
    minHeight: 7,
    maxHeight: 13,
    setback: 5.5,
  },
];
export const CLIFF_COLOR = 0x6d7276; // Of the shape shown when a model is missing.
export const CLIFF_MOSS_COLOR = 0x55703c; // On top of the rocks.
/** Stretches the models, which are slender towers otherwise. */
export const CLIFF_WIDTH = 1.6;
export const CLIFF_SEED = 5;
/**
 * Radii of a hole around the player in what hides them, in units at the player's distance: up
 * to the first one nothing is left, and from the second one on everything is.
 */
export type CutawaySize = { readonly clear: number; readonly solid: number };

/** Wide, because the camera often is outside the arena, where the cliffs hide half of it. */
export const CLIFF_CUTAWAY: CutawaySize = { clear: 7.7, solid: 11 };
/**
 * The player and the enemies right next to them. The long transition keeps the trees in the way
 * visible, because the player still bumps into them.
 */
export const PROP_CUTAWAY: CutawaySize = { clear: 1.8, solid: 4.5 };

/** Landmarks hide more, and the enemies around the player with it. */
export const LANDMARK_CUTAWAY: CutawaySize = { clear: 2.5, solid: 5 };

export type PropId = Extract<
  ModelId,
  'rock' | 'cliffCrag' | 'tree' | 'pine' | 'pillar' | 'bush' | 'pebble' | 'grassTuft' | 'flower'
>;

export type PropDefinition = {
  /** Random factor on the size of the model. */
  readonly minScale: number;
  readonly maxScale: number;
  /** Kept free of platforms, landmarks and the edge, in units at a scale of 1. */
  readonly footprint: number;
  /** What the player and the enemies bump into, at a scale of 1. Without it they pass. */
  readonly collisionRadius?: number;
  /**
   * Of the part that touches the ground, at a scale of 1, if it is wider than `collisionRadius`.
   * Defaults to that, or else to the footprint.
   */
  readonly baseRadius?: number;
  /** Whether it can hide the player, and is then cut open around them. */
  readonly isTall?: boolean;
  /** Leans along the slope it lies on, which would bury half of it otherwise. */
  readonly isFlat?: boolean;
  /** Of the primitive shape shown when the model is missing. */
  readonly color: number;
  /** Of the level faces, if they differ from the rest of the model. */
  readonly topColor?: number;
  /** Multiplied with the colors of the model. Every copy has one of them. */
  readonly tints?: readonly number[];
};

export const PROPS: Readonly<Record<PropId, PropDefinition>> = {
  rock: {
    minScale: 0.65,
    maxScale: 1.5,
    footprint: 1.5,
    collisionRadius: 1.25,
    baseRadius: 1.5, // Its longer side.
    isFlat: true,
    color: 0x6b7078,
    tints: [0xffffff, 0xe4dccb, 0xc6d0d6],
  },
  // As tall as its scale, like the cliffs around the arena.
  cliffCrag: {
    minScale: 2,
    maxScale: 3.4,
    footprint: 0.45,
    collisionRadius: 0.42,
    isTall: true,
    color: CLIFF_COLOR,
    topColor: CLIFF_MOSS_COLOR,
    tints: [0xffffff, 0xe4dccb],
  },
  tree: {
    minScale: 0.9,
    maxScale: 1.45,
    footprint: 1.2,
    collisionRadius: 0.4,
    baseRadius: 0.7, // Its roots.
    isTall: true,
    color: 0x3f6b35,
    tints: [0xffffff, 0xffe9a8, 0xb4d2b8],
  },
  pine: {
    minScale: 0.85,
    maxScale: 1.55,
    footprint: 1.1,
    collisionRadius: 0.4,
    isTall: true,
    color: 0x2c5040,
    tints: [0xffffff, 0xf4ecb0, 0xb8cce0],
  },
  pillar: {
    minScale: 0.9,
    maxScale: 1.1,
    footprint: 0.6,
    collisionRadius: 0.5,
    isTall: true,
    color: 0x8a8f98,
  },
  bush: {
    minScale: 0.7,
    maxScale: 1.4,
    footprint: 0.6,
    isFlat: true,
    color: 0x47703a,
    tints: [0xffffff, 0xffe9a8, 0xb4d2b8],
  },
  pebble: { minScale: 0.5, maxScale: 1.5, footprint: 0.4, isFlat: true, color: 0x6b7078 },
  grassTuft: { minScale: 0.6, maxScale: 1.4, footprint: 0.3, isFlat: true, color: 0x4f7a3a },
  flower: {
    minScale: 0.8,
    maxScale: 1.3,
    footprint: 0.3,
    isFlat: true,
    color: 0xffffff,
    tints: [0xffffff, 0xff9ecb, 0xff6fae],
  },
};

export type PropGroup = {
  /** Every member is one of these at random. Repeat one to make it more likely. */
  readonly props: readonly PropId[];
  readonly count: number; // Groups.
  readonly minSize: number; // Members of a group.
  readonly maxSize: number;
  /** Kept free between this group and all others that have a prop in common with it. */
  readonly separation?: number; // Units.
  /** Limits for the height of the ground. */
  readonly minGround?: number; // Units.
  readonly maxGround?: number; // Units.
  /** Grows at the foot of one of these, which have to come before it in the list. */
  readonly beside?: readonly PropId[];
  /** Also grows at the player's start and around the landmarks. */
  readonly isGroundCover?: boolean;
};

/** Placed in this order, so the ones that need the most space come first. */
export const PROP_GROUPS: readonly PropGroup[] = [
  // The hilltops come first: there is little space on them, and the others fit elsewhere.
  {
    props: ['rock', 'rock', 'cliffCrag'],
    count: 9,
    minSize: 3,
    maxSize: 6,
    separation: 5,
    minGround: HIGHLAND_HEIGHT,
  },
  {
    props: ['pine', 'pine', 'pine', 'tree'],
    count: 12,
    minSize: 8,
    maxSize: 15,
    separation: 5,
    maxGround: HIGHLAND_HEIGHT,
  },
  {
    props: ['tree', 'tree', 'tree', 'pine'],
    count: 11,
    minSize: 8,
    maxSize: 15,
    separation: 5,
    maxGround: HIGHLAND_HEIGHT,
  },
  { props: ['rock'], count: 9, minSize: 3, maxSize: 6, separation: 5, maxGround: HIGHLAND_HEIGHT },
  { props: ['pillar'], count: 14, minSize: 1, maxSize: 1, separation: 12 },
  { props: ['bush'], count: 110, minSize: 1, maxSize: 1, separation: 5 },
  { props: ['pebble'], count: 220, minSize: 1, maxSize: 1 },
  { props: ['grassTuft'], count: 1000, minSize: 1, maxSize: 1, isGroundCover: true },
  { props: ['flower'], count: 28, minSize: 1, maxSize: 1, separation: 6, beside: ['tree', 'pine'] },
];

export type RampSide = 'north' | 'south' | 'east' | 'west';

export type PlatformDefinition = {
  /** Center. North is -Z and east is +X. */
  readonly x: number;
  readonly z: number;
  readonly width: number; // Units along X.
  readonly depth: number; // Units along Z.
  readonly height: number; // Y of the upper surface.
  /** The side with a ramp to the ground. Without one, the platform must be low enough to jump. */
  readonly ramp?: RampSide;
};

/**
 * Rocky outcrops with level grass on top. Enemies stay on the ground and walk around them. A jump
 * reaches 1.6 units, so the small ones are climbed by jumping, and some of them are a step up to
 * their neighbor.
 * Every one levels the hills around it, so the outer ones stand where the ground is low anyway.
 */
export const PLATFORMS: readonly PlatformDefinition[] = [
  { x: 9, z: -9, width: 2, depth: 2, height: 1.5 },
  { x: -20, z: -17, width: 2, depth: 2, height: 1.5 },
  { x: -20, z: -12, width: 4, depth: 4, height: 3, ramp: 'south' },
  { x: 20, z: 11, width: 4, depth: 4, height: 3, ramp: 'west' },
  { x: 6, z: 30, width: 4, depth: 4, height: 3, ramp: 'east' },
  { x: -22, z: 26, width: 6, depth: 6, height: 4, ramp: 'east' },
  { x: 22, z: -28, width: 6, depth: 6, height: 4, ramp: 'west' },
  { x: 56, z: 4, width: 6, depth: 6, height: 4, ramp: 'west' },
  { x: 40, z: -45, width: 2, depth: 2, height: 1.5 },
  { x: 40, z: -40, width: 4, depth: 4, height: 3, ramp: 'south' },
  { x: 58, z: -58, width: 4, depth: 4, height: 3, ramp: 'west' },
  { x: 9, z: -48, width: 6, depth: 6, height: 4, ramp: 'east' },
  { x: -25, z: -47, width: 4, depth: 4, height: 3, ramp: 'west' },
  { x: -53, z: 2, width: 4, depth: 4, height: 3, ramp: 'south' },
  { x: -61, z: 27, width: 4, depth: 4, height: 3, ramp: 'east' },
  { x: -49, z: 61, width: 6, depth: 6, height: 4, ramp: 'east' },
  { x: 6, z: 61, width: 2, depth: 2, height: 1.5 },
  { x: 1, z: 61, width: 4, depth: 4, height: 3, ramp: 'west' },
  { x: 42, z: 59, width: 4, depth: 4, height: 3, ramp: 'north' },
];

export type ChestPlacement = {
  readonly x: number;
  readonly z: number;
  /** At 0 the lock faces +Z. */
  readonly yaw: number; // Radians.
};

/**
 * The chests of every run: a near one and two farther away, with their locks toward the ramps.
 * They stand on platforms, because the props and the enemies on the ground leave them no space.
 */
export const CHESTS: readonly ChestPlacement[] = [
  { x: 20, z: 11, yaw: -Math.PI / 2 },
  { x: -22, z: 26, yaw: Math.PI / 2 },
  { x: 9, z: -48, yaw: Math.PI / 2 },
];

export type LandmarkKind = 'obelisk' | 'temple' | 'arch' | 'aqueduct' | 'crag';

export type LandmarkDefinition = {
  readonly kind: LandmarkKind;
  readonly x: number;
  readonly z: number;
  readonly yaw: number; // Radians.
};

/**
 * Large structures to find one's way by, at least 25 units from the player's start. Level
 * ground below them has the height that the hills have in the middle.
 */
export const LANDMARKS: readonly LandmarkDefinition[] = [
  { kind: 'obelisk', x: 37, z: 32, yaw: 0.4 },
  { kind: 'temple', x: -44, z: -28, yaw: 0.9 },
  { kind: 'arch', x: -40, z: 44, yaw: 1.3 },
  { kind: 'aqueduct', x: -4, z: -31, yaw: 0.25 },
  { kind: 'crag', x: 40, z: -16, yaw: 0 },
  { kind: 'crag', x: -5, z: 46, yaw: 2.4 },
];

export type LandmarkSize = {
  /** Of everything that belongs to it. */
  readonly radius: number; // Units.
  /** Of the level ground in its middle. The rest stands on the hills as they are. */
  readonly levelRadius: number; // Units.
};

export const LANDMARK_SIZES: Readonly<Record<LandmarkKind, LandmarkSize>> = {
  obelisk: { radius: 6, levelRadius: 2.5 },
  temple: { radius: 6.5, levelRadius: 6.5 },
  arch: { radius: 4.5, levelRadius: 4.5 },
  aqueduct: { radius: 7.5, levelRadius: 7.5 },
  crag: { radius: 5.5, levelRadius: 0 },
};
export const LANDMARK_SEED = 3;
export const LANDMARK_COLORS = { stone: 0x9b9a92, darkStone: 0x6f7378, moss: 0x55703c };

/** Of the rock below the grass, which has the colors of the ground. */
export const PLATFORM_COLORS = { rock: 0x7d7a72, darkRock: 0x5a5e60, moss: CLIFF_MOSS_COLOR };
/**
 * How far the walls stick out at most from the edges that the player collides with. The boulders
 * at their foot reach a bit farther.
 */
export const PLATFORM_BULGE = 0.36; // Units.
export const PLATFORM_SEED = 11;
/** Opacity of a platform that hides the player from the camera. */
export const PLATFORM_FADED_OPACITY = 0.25;
export const PLATFORM_FADE_SHARPNESS = 12; // Higher is faster.

export const RAMP_WIDTH = 2; // Units.
export const RAMP_SLOPE = 0.5; // Units up per unit forward.

/** The same seed always gives the same arena. */
export const PROP_SEED = 14;
/** Radius around the player's start without any props but the ground cover. */
export const PROP_SPAWN_CLEARANCE = 10; // Units.
/** Free space around a landmark, for the player to walk around it. */
export const LANDMARK_CLEARANCE = 3; // Units.
/**
 * Free space between a prop that blocks the way and other such props, platforms or the edge. The
 * widest enemy must fit through, which is not the boss but an elite tank with 2.52 units.
 */
export const PROP_GAP = 2.7; // Units.
