import type { ModelId } from './models';

/** Length of each side of the walkable square, between the inner faces of the walls. */
export const ARENA_SIZE = 60; // Units.
/** The floor of the arena. Only the player gets higher, on the `PLATFORMS`. */
export const GROUND_HEIGHT = 0; // Units.
export const WALL_THICKNESS = 1; // Units.
export const WALL_HEIGHT = 3; // Units.
export const WALL_COLOR = 0x3a3f4a;
export const GRID_SPACING = 2; // Units.
export const GRID_COLOR = 0x000000;
export const GRID_OPACITY = 0.12;

export type GroundId = 'grass' | 'sand' | 'stone';

export type GroundDefinition = {
  readonly file: string; // Relative to `public/`.
  readonly tileSize: number; // Units covered by one repetition of the texture.
  /** Multiplied with the texture, to keep the ground darker than the enemies on it. */
  readonly tint: number;
  /** Used alone when the texture is missing. */
  readonly fallbackColor: number;
};

export const GROUNDS: Readonly<Record<GroundId, GroundDefinition>> = {
  grass: { file: 'textures/grass.jpg', tileSize: 6, tint: 0xa8a8b0, fallbackColor: 0x2c3a26 },
  sand: { file: 'textures/sand.jpg', tileSize: 8, tint: 0x8c8478, fallbackColor: 0x5c5140 },
  stone: { file: 'textures/stone.jpg', tileSize: 6, tint: 0x7c7c84, fallbackColor: 0x44444a },
};

export const ARENA_GROUND: GroundId = 'grass';

export const SKY_COLOR = 0x0b1026; // Straight up.
/** Of the sky at the horizon and of the fog, so that the ground fades into the sky. */
export const HORIZON_COLOR = 0x39466b;
/** Distances from the camera. The camera sees 200 units far, so the fog must end before. */
export const FOG_NEAR = 25;
export const FOG_FAR = 120;

export type PropDefinition = {
  readonly model: ModelId;
  readonly count: number;
  /** Random factor on the size of the model. */
  readonly minScale: number;
  readonly maxScale: number;
  /** Kept free of other props, in units at a scale of 1. */
  readonly footprint: number;
  /** What the player and the enemies bump into, at a scale of 1. Without it they pass. */
  readonly collisionRadius?: number;
  /** Tall props stay out of the middle, where they would hide the fight. */
  readonly minCenterDistance?: number;
  /** Of the primitive shape shown when the model is missing. */
  readonly color: number;
};

/** Placed in this order, so the ones that need the most space come first. */
export const PROPS: readonly PropDefinition[] = [
  {
    model: 'rock',
    count: 8,
    minScale: 0.7,
    maxScale: 1.2,
    footprint: 1.5,
    collisionRadius: 1.25,
    color: 0x6b7078,
  },
  {
    model: 'tree',
    count: 9,
    minScale: 0.85,
    maxScale: 1.2,
    footprint: 1.4,
    collisionRadius: 0.4,
    minCenterDistance: 16,
    color: 0x3f6b35,
  },
  {
    model: 'pine',
    count: 9,
    minScale: 0.85,
    maxScale: 1.25,
    footprint: 1.3,
    collisionRadius: 0.4,
    minCenterDistance: 16,
    color: 0x2c5040,
  },
  {
    model: 'pillar',
    count: 6,
    minScale: 0.9,
    maxScale: 1.1,
    footprint: 0.6,
    collisionRadius: 0.5,
    color: 0x8a8f98,
  },
  { model: 'bush', count: 20, minScale: 0.7, maxScale: 1.3, footprint: 0.7, color: 0x47703a },
];

export type RampSide = 'north' | 'south' | 'east' | 'west';

export type PlatformDefinition = {
  /** Center. North is -Z and east is +X. */
  readonly x: number;
  readonly z: number;
  readonly width: number; // Units along X.
  readonly depth: number; // Units along Z.
  readonly height: number; // Y of the upper surface.
  readonly color: number;
  /** The side with a ramp to the ground. Without one, the platform must be low enough to jump. */
  readonly ramp?: RampSide;
};

/**
 * Enemies stay on the ground and walk underneath, if they fit. A jump reaches 1.6 units, so
 * the small platforms are climbed by jumping, and one of them is a step up to its neighbor.
 */
export const PLATFORMS: readonly PlatformDefinition[] = [
  { x: 7, z: -7, width: 2, depth: 2, height: 1.5, color: 0xd9b48a },
  { x: -14, z: -11, width: 2, depth: 2, height: 1.5, color: 0xd9b48a },
  { x: -14, z: -6, width: 4, depth: 4, height: 2.5, color: 0xc99a6b, ramp: 'south' },
  { x: 14, z: 8, width: 4, depth: 4, height: 2.5, color: 0xc99a6b, ramp: 'west' },
  { x: 5, z: 20, width: 4, depth: 4, height: 2.5, color: 0xc99a6b, ramp: 'east' },
  { x: -14, z: 17, width: 6, depth: 6, height: 4, color: 0xb0b8cc, ramp: 'east' },
  { x: 14, z: -18, width: 6, depth: 6, height: 4, color: 0xb0b8cc, ramp: 'west' },
];

export const PLATFORM_THICKNESS = 0.25; // Units.
export const PLATFORM_POST_WIDTH = 0.3; // Units.
export const PLATFORM_EDGE_COLOR = 0xffc861;
export const PLATFORM_EDGE_WIDTH = 0.14; // Units.
export const PLATFORM_TEXTURE: GroundId = 'stone';
export const PLATFORM_TILE_SIZE = 4; // Units covered by one repetition of the texture.
/** Opacity of a platform that hides the player from the camera. */
export const PLATFORM_FADED_OPACITY = 0.25;
export const PLATFORM_FADE_SHARPNESS = 12; // Higher is faster.
/** Dark patch on the ground, which shows where a platform stands. */
export const PLATFORM_SHADOW_OPACITY = 0.5;
export const PLATFORM_SHADOW_MARGIN = 0.4; // Units beyond the platform.

export const RAMP_WIDTH = 2; // Units.
export const RAMP_SLOPE = 0.5; // Units up per unit forward.
export const RAMP_COLOR = 0x6fc3d6;

/** The same seed always gives the same arena. */
export const PROP_SEED = 16;
/** Radius around the player's start without any props. */
export const PROP_SPAWN_CLEARANCE = 8; // Units.
/** Free space between a prop and other props, platforms or walls; a boss must fit through. */
export const PROP_GAP = 2.5; // Units.
