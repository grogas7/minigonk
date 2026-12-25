import type { ModelId } from './models';

/** Length of each side of the walkable square. Nobody can leave it. */
export const ARENA_SIZE = 150; // Units.
/** Of level ground, below the platforms and at the player's start. The hills start from it. */
export const GROUND_HEIGHT = 0; // Units.

/** The hills rise and the hollows sink by up to this much. */
export const TERRAIN_HEIGHT = 2.5; // Units.
/** Squares along each side of the hilly part of the ground. */
export const TERRAIN_SEGMENTS = 128;
/** How far the hills go on behind the edge of the arena. */
export const TERRAIN_MARGIN = 14; // Units.
/** Radius of the level ground around the player's start. */
export const TERRAIN_SPAWN_RADIUS = 8; // Units.
/** The hills begin over this distance around level ground, which the platforms have too. */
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
export const HORIZON_COLOR = 0x1d4a50;
/** Thickens with the square of the distance: 12% at 45 units, half at 104, all of it at 300. */
export const FOG_DENSITY = 0.008;
/** The ground reaches this far, where the fog hides its edge. Below the camera's far plane. */
export const GROUND_RADIUS = 350; // Units.

export type MountainRange = {
  readonly distance: number; // Units from the middle of the arena.
  readonly minHeight: number; // Units.
  readonly maxHeight: number; // Units.
  /** Of the peaks. The foot has the color of the horizon, as if it stood in the fog. */
  readonly color: number;
};

/** Silhouettes at the horizon, from back to front. */
export const MOUNTAIN_RANGES: readonly MountainRange[] = [
  { distance: 270, minHeight: 34, maxHeight: 78, color: 0x17394a },
  { distance: 215, minHeight: 14, maxHeight: 44, color: 0x0f2a35 },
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
/** Just the player, and a long transition, so that a tree in the way can still be seen. */
export const PROP_CUTAWAY: CutawaySize = { clear: 1.3, solid: 3.2 };

export type PropDefinition = {
  readonly model: ModelId;
  readonly count: number;
  /** Random factor on the size of the model. */
  readonly minScale: number;
  readonly maxScale: number;
  /** Kept free of other props, in units at a scale of 1. */
  readonly footprint: number;
  /**
   * What the player and the enemies bump into, at a scale of 1. Without it they pass, and
   * the prop can stand close to others.
   */
  readonly collisionRadius?: number;
  /**
   * Of the part that touches the ground, at a scale of 1, if it is wider than `collisionRadius`.
   * Defaults to that, or else to the footprint.
   */
  readonly baseRadius?: number;
  /** Tall props stay out of the middle, where they would hide the fight. */
  readonly minCenterDistance?: number;
  /** Whether it can hide the player, and is then cut open around them. */
  readonly isTall?: boolean;
  /** Of the primitive shape shown when the model is missing. */
  readonly color: number;
};

/** Placed in this order, so the ones that need the most space come first. */
export const PROPS: readonly PropDefinition[] = [
  {
    model: 'rock',
    count: 42,
    minScale: 0.7,
    maxScale: 1.4,
    footprint: 1.5,
    collisionRadius: 1.25,
    color: 0x6b7078,
  },
  {
    model: 'tree',
    count: 44,
    minScale: 0.8,
    maxScale: 1.2,
    footprint: 1.2,
    collisionRadius: 0.4,
    baseRadius: 0.7, // Its roots.
    minCenterDistance: 18,
    isTall: true,
    color: 0x3f6b35,
  },
  {
    model: 'pine',
    count: 56,
    minScale: 0.75,
    maxScale: 1.3,
    footprint: 1.1,
    collisionRadius: 0.4,
    minCenterDistance: 18,
    isTall: true,
    color: 0x2c5040,
  },
  {
    model: 'pillar',
    count: 17,
    minScale: 0.9,
    maxScale: 1.1,
    footprint: 0.6,
    collisionRadius: 0.5,
    isTall: true,
    color: 0x8a8f98,
  },
  { model: 'bush', count: 125, minScale: 0.6, maxScale: 1.2, footprint: 0.6, color: 0x47703a },
  { model: 'pebble', count: 195, minScale: 0.5, maxScale: 1.5, footprint: 0.4, color: 0x6b7078 },
  { model: 'grassTuft', count: 890, minScale: 0.6, maxScale: 1.4, footprint: 0.3, color: 0x4f7a3a },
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
 * Enemies stay on the ground and walk underneath, if they fit. A jump reaches 1.6 units, so
 * the small platforms are climbed by jumping, and some of them are a step up to their neighbor.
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

export const PLATFORM_THICKNESS = 0.45; // Units.
export const PLATFORM_TEXTURE: GroundId = 'rock';
/** Multiplied with the texture. */
export const PLATFORM_COLORS = {
  grass: 0xa3c76a,
  moss: 0x7fae58,
  rock: 0xd2ccc0,
  darkRock: 0x9a9c9e,
  path: 0xf0d5a4,
};
/** How far the rock sticks out at most from the edges that the player collides with. */
export const PLATFORM_ROUGHNESS = 0.28; // Units.
/** Radius of the natural pillars under a platform, as a share of its shorter side. */
export const PLATFORM_PILLAR_RADIUS = 0.1;
export const PLATFORM_SEED = 11;
/** Opacity of a platform that hides the player from the camera. */
export const PLATFORM_FADED_OPACITY = 0.25;
export const PLATFORM_FADE_SHARPNESS = 12; // Higher is faster.

export const RAMP_WIDTH = 2; // Units.
export const RAMP_SLOPE = 0.5; // Units up per unit forward.

/** The same seed always gives the same arena. */
export const PROP_SEED = 16;
/** Radius around the player's start without any props. */
export const PROP_SPAWN_CLEARANCE = 8; // Units.
/**
 * Free space between a prop that blocks the way and other props, platforms or the edge; a boss
 * must fit through.
 */
export const PROP_GAP = 3; // Units.
