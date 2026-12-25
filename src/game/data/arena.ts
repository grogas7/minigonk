import type { ModelId } from './models';

// What all biomes share. Their colors, hills and props are in `scenery.ts`, and `core/createLayout`
// turns the places below into those of a stage.

/** Length of each side of the walkable square. Nobody can leave it. */
export const ARENA_SIZE = 330; // Units.
/** Of the squares that `SpatialHash` sorts everything on the ground into. */
export const SPATIAL_CELL_SIZE = 4; // Units.
/** Of the level ground at the player's start. The hills start from it. */
export const GROUND_HEIGHT = 0; // Units.

/** Squares along each side of the hilly part of the ground. */
export const TERRAIN_SEGMENTS = 280;
/** How far the hills go on behind the edge of the arena. */
export const TERRAIN_MARGIN = 14; // Units.
/** Radius of the level ground around the player's start. */
export const TERRAIN_SPAWN_RADIUS = 8; // Units.
/** The hills begin over this distance around level ground: the start and the landmarks. */
export const TERRAIN_FLAT_MARGIN = 10; // Units.
/** Fractal noise: every octave adds smaller and lower hills to those of the one before. */
export type HillNoise = {
  /** It rises and sinks by up to this much; everything else comes on top of it. */
  readonly height: number; // Units.
  readonly hillSize: number; // Units from one of the largest hills to the next, roughly.
  readonly octaves: number;
  /** How much smaller the hills of the next octave are. */
  readonly lacunarity: number;
  /** Height of the next octave, as a share of this one's. */
  readonly gain: number;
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

/** A hill with a level top. Its sides are cliffs, except where a way leads up. */
export type Plateau = {
  readonly x: number;
  readonly z: number;
  /** From the middle to the edge of the top, on average. */
  readonly radius: number; // Units.
  /** How much longer than wide it is. */
  readonly stretch: number;
  /** Of its longer side, as a rotation around Y; at 0 it lies along Z. */
  readonly yaw: number; // Radians.
  /** Above the ground around it, which can be another plateau. */
  readonly height: number; // Units.
  /** Width of the cliffs, as a share of their height. */
  readonly cliffRun: number;
  /** The directions in which the ways up leave it, as rotations around Y. */
  readonly approaches: readonly number[]; // Radians.
  /** Turns the irregular shape of its edge. */
  readonly phase: number; // Radians.
};

/** Long waves of sand, all of them in the same direction. */
export type Dunes = {
  readonly height: number; // Units.
  readonly spacing: number; // Units from one crest to the next.
  /** Share of the way from one valley to the next that leads up. The rest of it is steeper. */
  readonly windward: number;
  /** Where the wind blows to, as a rotation around Y. */
  readonly yaw: number; // Radians.
};

export type Range = { readonly min: number; readonly max: number };

/** What rises from the rolling hills of a biome. `createLayout` finds random places for it. */
export type Relief = {
  readonly plateaus: {
    readonly count: number;
    readonly radius: Range; // Units.
    readonly height: Range; // Units.
    readonly cliffRun: number;
    /** Share of the large ones that carry a smaller one. */
    readonly tierChance: number;
  };
  /** How many of the landmarks stand on a plateau of their own. */
  readonly hilltopLandmarks: number;
  /** Round hills that one can walk over from all sides. */
  readonly mounds: { readonly count: number; readonly radius: Range; readonly height: Range };
  readonly dunes?: Dunes;
};

/**
 * Width of a way up, from its foot to the top, as a share of its height. Less would be steeper than
 * `MAX_WALK_SLOPE` where other hills add to it.
 */
export const APPROACH_RUN = 2.8;
/** How much weaker the small hills are on a plateau, as a share. */
export const PLATEAU_CALM = 0.65;
/** From this radius on, a plateau has two ways up, and can carry a second one. */
export const LARGE_PLATEAU_RADIUS = 9; // Units.
export const PLATEAU_PLACES = {
  /** From the player's start to the foot. */
  startDistance: 12, // Units.
  /** Between the feet of two, and up to the edge of the arena. */
  gap: 5, // Units.
};

/** Rocks that show in the sides of the plateaus. */
export const CLIFF_ROCKS = {
  models: ['cliffRidge', 'cliffRidge', 'cliffCrag'] as const,
  triesPerPlateau: 220,
  /** From one to the next. */
  spacing: 3, // Units.
  /** Of the cliff that they are part of. */
  heightShare: { min: 0.5, max: 0.95 },
  /** Factor on their width, which is about their height otherwise. */
  stretch: { min: 1.2, max: 1.9 },
  /** Lower cliffs have none. */
  minHeight: 1.9, // Units.
  /** How far they reach beyond the foot of the cliff. */
  protrusion: 0.55, // Units.
};

/** The large hills and valleys, which are the same in every biome. */
export const LANDFORMS: readonly Landform[] = [
  { x: 44, z: -18, radiusX: 23, radiusZ: 19, height: 3.6 },
  { x: 41, z: 35, radiusX: 24, radiusZ: 20, height: 3.2 },
  { x: -41, z: 7, radiusX: 18, radiusZ: 20, height: 3.2 },
  { x: 73, z: -31, radiusX: 14, radiusZ: 26, height: -2 },
  { x: -44, z: 48, radiusX: 28, radiusZ: 15, height: -1.8 },
  { x: -90, z: -99, radiusX: 26, radiusZ: 23, height: 3.2 },
  { x: -132, z: -55, radiusX: 19, radiusZ: 25, height: 3 },
  { x: 44, z: -134, radiusX: 27, radiusZ: 18, height: 3.2 },
  { x: 132, z: -7, radiusX: 21, radiusZ: 27, height: 3.4 },
  { x: 139, z: -119, radiusX: 18, radiusZ: 22, height: 2.8 },
  { x: 62, z: 119, radiusX: 24, radiusZ: 20, height: 3.2 },
  { x: -86, z: 110, radiusX: 27, radiusZ: 21, height: 3.2 },
  { x: -29, z: 141, radiusX: 22, radiusZ: 14, height: 2.8 },
  { x: 4, z: -101, radiusX: 25, radiusZ: 17, height: -1.8 },
  { x: 140, z: 55, radiusX: 15, radiusZ: 25, height: -2 },
  { x: -134, z: 68, radiusX: 17, radiusZ: 25, height: -2 },
];
/** From here on, the wind has left more rocks than trees. */
export const HIGHLAND_HEIGHT = 2; // Units.
/** Nothing grows where it is steeper, in units up per unit forward. */
export const PROP_MAX_SLOPE = 0.7;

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

/** How strongly the height colors the ground, and up to how much of the full color. */
export const GROUND_HEIGHT_TINT = { strength: 1.4, max: 0.45 };
/** How strongly a slope takes on the color of the hills, on which less grows. */
export const GROUND_SLOPE_TINT = 2.2;
/** Random patches of the same colors, which hide the repetition of the texture. */
export const GROUND_PATCH_TINT = 0.6;
export const GROUND_PATCH_SIZE = 17; // Units from one patch to the next, roughly.

/**
 * Thickens with the square of the distance: 21% at 30 units, 61% at 60 and 81% at 80, where the
 * last props are (`PROP_LOD`).
 */
export const FOG_DENSITY = 0.0162;
/** The ground reaches this far, where the fog hides its edge. Below the camera's far plane. */
export const GROUND_RADIUS = 480; // Units.

export type MountainRange = {
  readonly distance: number; // Units from the middle of the arena.
  readonly minHeight: number; // Units.
  readonly maxHeight: number; // Units.
};

/**
 * Silhouettes at the horizon, from back to front: pale ones in the haze, and dark ones. All of
 * them stand behind the corners of the arena, which are 233 units away.
 */
export const MOUNTAIN_RANGES: readonly [back: MountainRange, front: MountainRange] = [
  { distance: 380, minHeight: 48, maxHeight: 110 },
  { distance: 300, minHeight: 20, maxHeight: 62 },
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
    // The axe of the boss reaches 2.44 units beyond its hit area, which stops at the edge.
    setback: 2.6,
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

export type PropId =
  | 'rock'
  | 'crag'
  | 'cliffRidge'
  | 'cliffCrag'
  | 'pillar'
  | 'pebble'
  | 'tree'
  | 'pine'
  | 'bush'
  | 'grassTuft'
  | 'flower'
  | 'cactus'
  | 'palm'
  | 'dryBush'
  | 'dryGrass'
  | 'bones'
  | 'deadTree'
  | 'gravePine'
  | 'deadBush'
  | 'deadGrass'
  | 'tombstone'
  | 'graveCross'
  | 'pumpkin'
  | 'glowcaps';

export type PropDefinition = {
  readonly model: ModelId;
  /** Random factor on the size of the model. */
  readonly minScale: number;
  readonly maxScale: number;
  /** Kept free of landmarks and the edge, in units at a scale of 1. */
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
  /** Whether it is made of the rock of the biome, see `RockColors`. */
  readonly isRock?: boolean;
  /** Whether moss, or whatever there is in the biome, covers its level faces. */
  readonly isOvergrown?: boolean;
  /** Of the primitive shape shown when the model is missing. */
  readonly color: number;
  /** Multiplied with the colors of the model. Every copy has one of them. */
  readonly tints?: readonly number[];
};

export const PROPS: Readonly<Record<PropId, PropDefinition>> = {
  rock: {
    model: 'rock',
    minScale: 0.65,
    maxScale: 1.5,
    footprint: 1.5,
    collisionRadius: 1.25,
    baseRadius: 1.5, // Its longer side.
    isFlat: true,
    isRock: true,
    color: 0x6b7078,
    tints: [0xffffff, 0xe4dccb, 0xc6d0d6],
  },
  // As tall as its scale, like the cliffs around the arena.
  crag: {
    model: 'cliffCrag',
    minScale: 2,
    maxScale: 3.4,
    footprint: 0.45,
    collisionRadius: 0.42,
    isTall: true,
    isRock: true,
    isOvergrown: true,
    color: CLIFF_COLOR,
    tints: [0xffffff, 0xe4dccb],
  },
  // Inside of the cliffs, see `CLIFF_ROCKS`.
  cliffRidge: {
    model: 'cliffRidge',
    minScale: 1,
    maxScale: 1,
    footprint: 0.5,
    isTall: true,
    isRock: true,
    isOvergrown: true,
    color: CLIFF_COLOR,
  },
  cliffCrag: {
    model: 'cliffCrag',
    minScale: 1,
    maxScale: 1,
    footprint: 0.5,
    isTall: true,
    isRock: true,
    isOvergrown: true,
    color: CLIFF_COLOR,
  },
  pillar: {
    model: 'pillar',
    minScale: 0.9,
    maxScale: 1.1,
    footprint: 0.6,
    collisionRadius: 0.5,
    isTall: true,
    isRock: true,
    color: 0x8a8f98,
  },
  pebble: {
    model: 'pebble',
    minScale: 0.5,
    maxScale: 1.5,
    footprint: 0.4,
    isFlat: true,
    isRock: true,
    color: 0x6b7078,
  },
  tree: {
    model: 'tree',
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
    model: 'pine',
    minScale: 0.85,
    maxScale: 1.55,
    footprint: 1.1,
    collisionRadius: 0.4,
    isTall: true,
    color: 0x2c5040,
    tints: [0xffffff, 0xf4ecb0, 0xb8cce0],
  },
  bush: {
    model: 'bush',
    minScale: 0.7,
    maxScale: 1.4,
    footprint: 0.6,
    isFlat: true,
    color: 0x47703a,
    tints: [0xffffff, 0xffe9a8, 0xb4d2b8],
  },
  grassTuft: {
    model: 'grassTuft',
    minScale: 0.6,
    maxScale: 1.4,
    footprint: 0.3,
    isFlat: true,
    color: 0x4f7a3a,
  },
  flower: {
    model: 'flower',
    minScale: 0.8,
    maxScale: 1.3,
    footprint: 0.3,
    isFlat: true,
    color: 0xffffff,
    tints: [0xffffff, 0xff9ecb, 0xff6fae],
  },
  cactus: {
    model: 'cactusProp',
    minScale: 0.7,
    maxScale: 1.5,
    footprint: 0.9,
    collisionRadius: 0.45,
    isTall: true,
    color: 0x5c8f45,
    tints: [0xffffff, 0xfff0b8, 0xd8f0d0],
  },
  palm: {
    model: 'palm',
    minScale: 0.9,
    maxScale: 1.35,
    footprint: 1.1,
    collisionRadius: 0.4,
    isTall: true,
    color: 0x5f9a48,
    tints: [0xffffff, 0xfff0b8],
  },
  dryBush: {
    model: 'dryBush',
    minScale: 0.6,
    maxScale: 1.3,
    footprint: 0.6,
    isFlat: true,
    color: 0x9a7f4c,
    tints: [0xffffff, 0xffe0b0, 0xd8c8a0],
  },
  dryGrass: {
    model: 'dryGrass',
    minScale: 0.5,
    maxScale: 1.3,
    footprint: 0.3,
    isFlat: true,
    color: 0xb0935a,
  },
  bones: {
    model: 'bones',
    minScale: 0.8,
    maxScale: 1.5,
    footprint: 1.2,
    isFlat: true,
    color: 0xe6dcc2,
  },
  deadTree: {
    model: 'deadTree',
    minScale: 0.9,
    maxScale: 1.6,
    footprint: 0.8,
    collisionRadius: 0.4,
    isTall: true,
    color: 0x4b4450,
    tints: [0xffffff, 0xd8d0e8, 0xf0e0d0],
  },
  gravePine: {
    model: 'pine',
    minScale: 0.85,
    maxScale: 1.6,
    footprint: 1.1,
    collisionRadius: 0.4,
    isTall: true,
    color: 0x22352f,
    tints: [0x9a94b4, 0x8a9aa8],
  },
  deadBush: {
    model: 'deadBush',
    minScale: 0.6,
    maxScale: 1.3,
    footprint: 0.6,
    isFlat: true,
    color: 0x4a4f4c,
    tints: [0xffffff, 0xd0c8e0],
  },
  deadGrass: {
    model: 'deadGrass',
    minScale: 0.6,
    maxScale: 1.4,
    footprint: 0.3,
    isFlat: true,
    color: 0x5d6a5a,
  },
  tombstone: {
    model: 'tombstone',
    minScale: 0.85,
    maxScale: 1.35,
    footprint: 0.6,
    collisionRadius: 0.5,
    color: 0x8b8d98,
    tints: [0xffffff, 0xd8d8e8, 0xd0dcd0],
  },
  graveCross: {
    model: 'graveCross',
    minScale: 0.85,
    maxScale: 1.3,
    footprint: 0.5,
    collisionRadius: 0.4,
    color: 0x8b8d98,
    tints: [0xffffff, 0xd8d8e8],
  },
  pumpkin: {
    model: 'pumpkin',
    minScale: 0.8,
    maxScale: 1.4,
    footprint: 0.5,
    isFlat: true,
    color: 0xd9772a,
  },
  glowcaps: {
    model: 'glowcaps',
    minScale: 0.8,
    maxScale: 1.5,
    footprint: 0.35,
    isFlat: true,
    color: 0x55e0d0,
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
  /** Of the ground, in units up per unit forward. Defaults to `PROP_MAX_SLOPE`. */
  readonly maxSlope?: number;
  /** Grows at the foot of one of these, which have to come before it in the list. */
  readonly beside?: readonly PropId[];
  /** Also grows at the player's start and around the landmarks. */
  readonly isGroundCover?: boolean;
};

export type ChestPlacement = {
  readonly x: number;
  readonly z: number;
  /** At 0 the lock faces +Z. */
  readonly yaw: number; // Radians.
};

/** Where the chests of a stage can be. Every run has them somewhere else. */
export const CHEST_PLACES = {
  count: 12,
  /** Those that are up on a hill, where only the curious look. */
  hilltopCount: 5,
  hilltopHeight: 2.6, // Units above `GROUND_HEIGHT`.
  /** From the player's start. */
  minDistance: 22, // Units.
  /** From one to the next. */
  spacing: 30, // Units.
  /** Free space around them. */
  clearance: 1.2, // Units.
  /** Units up per unit forward. */
  maxSlope: 0.32,
};

export type LandmarkKind =
  | 'obelisk'
  | 'temple'
  | 'rotunda'
  | 'arch'
  | 'tetrapylon'
  | 'gatehouse'
  | 'aqueduct'
  | 'crag';

/** Those that belong to a structure of `structures.ts`. */
export type StructureBuilding =
  | 'moai'
  | 'pedestal'
  | 'cage'
  | 'thicket'
  | 'shrine'
  | 'grove'
  | 'oasis'
  | 'pyramid'
  | 'stormTemple'
  | 'crypt'
  | 'counter';

export type LandmarkDefinition = {
  readonly kind: LandmarkKind | StructureBuilding;
  readonly x: number;
  readonly z: number;
  readonly yaw: number; // Radians.
};

/**
 * Large structures to find one's way by, at least 25 units from the player's start. Level
 * ground below them has the height that the hills have in the middle.
 */
export const LANDMARKS: readonly LandmarkDefinition[] = [
  { kind: 'obelisk', x: 41, z: 35, yaw: 0.4 },
  { kind: 'temple', x: -48, z: -31, yaw: 0.9 },
  { kind: 'arch', x: -44, z: 48, yaw: 1.3 },
  { kind: 'crag', x: 44, z: -18, yaw: 0 },
  { kind: 'aqueduct', x: 4, z: -101, yaw: 0.25 },
  { kind: 'tetrapylon', x: 97, z: -92, yaw: 0.6 },
  { kind: 'crag', x: 132, z: -7, yaw: 1.1 },
  { kind: 'gatehouse', x: 106, z: 92, yaw: -0.8 },
  { kind: 'temple', x: 11, z: 117, yaw: 2.2 },
  { kind: 'crag', x: -86, z: 110, yaw: 2.4 },
  { kind: 'rotunda', x: -128, z: 13, yaw: 0.3 },
  { kind: 'obelisk', x: -90, z: -99, yaw: 0.9 },
];

export type LandmarkSize = {
  /** Of everything that belongs to it. */
  readonly radius: number; // Units.
  /** Of the level ground in its middle. The rest stands on the hills as they are. */
  readonly levelRadius: number; // Units.
};

export const LANDMARK_SIZES: Readonly<
  Record<LandmarkKind | StructureBuilding, LandmarkSize>
> = {
  obelisk: { radius: 6, levelRadius: 2.5 },
  temple: { radius: 6.5, levelRadius: 6.5 },
  rotunda: { radius: 6.2, levelRadius: 6.2 },
  arch: { radius: 4.5, levelRadius: 4.5 },
  tetrapylon: { radius: 6, levelRadius: 6 },
  gatehouse: { radius: 9, levelRadius: 9 },
  aqueduct: { radius: 7.5, levelRadius: 7.5 },
  crag: { radius: 5.5, levelRadius: 0 },
  moai: { radius: 2.2, levelRadius: 2.2 },
  pedestal: { radius: 1.4, levelRadius: 1.4 },
  cage: { radius: 2.9, levelRadius: 2.9 },
  thicket: { radius: 2, levelRadius: 2 },
  shrine: { radius: 5, levelRadius: 5 },
  grove: { radius: 7, levelRadius: 7 },
  oasis: { radius: 7.5, levelRadius: 7.5 },
  pyramid: { radius: 9.5, levelRadius: 9.5 },
  stormTemple: { radius: 6.8, levelRadius: 6.8 },
  crypt: { radius: 5, levelRadius: 5 },
  counter: { radius: 1.6, levelRadius: 1.6 },
};

/** Where the structures of `structures.ts` may be. */
export const STRUCTURE_PLACES = {
  /** From the player's start. */
  minDistance: 26, // Units.
  maxDistance: 130, // Units.
  /** From one to the next, so that they are spread over the arena. */
  spacing: 34, // Units.
  /** Free space around them, up to the plateaus, the other landmarks and the edge. */
  clearance: 5, // Units.
};
export const LANDMARK_SEED = 3;

/** Radius around the player's start without any props but the ground cover. */
export const PROP_SPAWN_CLEARANCE = 10; // Units.
/** Free space around a landmark, for the player to walk around it. */
export const LANDMARK_CLEARANCE = 3; // Units.
/**
 * Free space between a prop that blocks the way and other such props or the edge. The
 * widest enemy must fit through, which is not the boss but an elite tank with 2.52 units.
 */
export const PROP_GAP = 2.7; // Units.
