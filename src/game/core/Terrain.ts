import { MathUtils } from 'three';
import type { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import {
  ARENA_SIZE,
  GROUND_HEIGHT,
  LANDFORMS,
  LANDMARK_SIZES,
  LANDMARKS,
  PLATFORMS,
  RAMP_SLOPE,
  RAMP_WIDTH,
  TERRAIN_FLAT_MARGIN,
  TERRAIN_HEIGHT,
  TERRAIN_MARGIN,
  TERRAIN_NOISE,
  TERRAIN_SEGMENTS,
  TERRAIN_SPAWN_RADIUS,
} from '../data/arena';
import type { PlatformDefinition, RampSide } from '../data/arena';
import { PLAYER_START } from '../data/player';
import { createNoise } from './createNoise';
import { HeightField } from './HeightField';

/** A rectangle on the ground plane. */
export type Rect = {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
};

/** Rise per unit along both axes. */
export type Slope = { readonly x: number; readonly z: number };

const LEVEL: Slope = { x: 0, z: 0 };

/** Points from the platform to the foot of its ramp. */
type RampDirection = { readonly x: number; readonly z: number };

export const RAMP_DIRECTIONS: Readonly<Record<RampSide, RampDirection>> = {
  north: { x: 0, z: -1 },
  south: { x: 0, z: 1 },
  east: { x: 1, z: 0 },
  west: { x: -1, z: 0 },
};

/** The top of a platform, or its ramp. */
export type Surface = Rect & {
  readonly platform: PlatformDefinition;
  /** Null for the platform itself, which is level. */
  readonly rampDirection: RampDirection | null;
};

/** Points checked along the rim of a footprint. */
const FOOTPRINT_SAMPLES = 24;

/** The shape of everything the player can stand on. The props are not part of it. */
export class Terrain {
  readonly surfaces: readonly Surface[] = PLATFORMS.flatMap(createSurfaces);
  /** The hills, relative to `GROUND_HEIGHT`. */
  readonly hills = createHills(this.surfaces);

  /** Height of the ground, not counting platforms and ramps. */
  getHeightAt(x: number, z: number): number {
    return GROUND_HEIGHT + this.hills.at(x, z);
  }

  /** Of the ground below something this wide. */
  getSlopeAt(x: number, z: number, radius: number): Slope {
    return {
      x: (this.getHeightAt(x + radius, z) - this.getHeightAt(x - radius, z)) / (2 * radius),
      z: (this.getHeightAt(x, z + radius) - this.getHeightAt(x, z - radius)) / (2 * radius),
    };
  }

  /**
   * Height at which the middle of something this wide stands without a gap below it. It stands
   * upright, or leans along `slope`.
   */
  getLowestHeightAround(x: number, z: number, radius: number, slope: Slope = LEVEL): number {
    let lowest = this.getHeightAt(x, z);
    for (let i = 0; i < FOOTPRINT_SAMPLES; i++) {
      const angle = (i / FOOTPRINT_SAMPLES) * Math.PI * 2;
      const dx = Math.cos(angle) * radius;
      const dz = Math.sin(angle) * radius;
      const height = this.getHeightAt(x + dx, z + dz) - dx * slope.x - dz * slope.z;
      lowest = Math.min(lowest, height);
    }
    return lowest;
  }

  /**
   * The surface under someone at this position, or null for the ground. Surfaces above
   * `maxLevel` are out of reach; ramps have a limit of their own, because they rise further
   * the faster one walks. `radius` is how far one can stand beyond an edge.
   */
  findSurface(
    x: number,
    z: number,
    radius: number,
    maxLevel: number,
    maxRampLevel: number,
  ): Surface | null {
    let best: Surface | null = null;
    let bestLevel = -Infinity;
    let bestIsInside = false;
    for (const surface of this.surfaces) {
      const distance = distanceToRect(surface, x, z);
      if (distance >= radius) {
        continue;
      }
      const level = levelAt(surface, x, z);
      if (level > (surface.rampDirection ? maxRampLevel : maxLevel)) {
        continue;
      }
      // The surface right below counts more than a higher one within the radius. Otherwise
      // the last part of a ramp would be a step instead of a slope.
      const isInside = distance === 0;
      if (isInside === bestIsInside ? level > bestLevel : isInside) {
        best = surface;
        bestLevel = level;
        bestIsInside = isInside;
      }
    }
    return best;
  }
}

/** Height of the surface at the point closest to this position. */
export function levelAt(surface: Surface, x: number, z: number): number {
  const { platform, rampDirection, minX, maxX, minZ, maxZ } = surface;
  if (!rampDirection) {
    return platform.height;
  }
  const nearestX = Math.min(maxX, Math.max(minX, x));
  const nearestZ = Math.min(maxZ, Math.max(minZ, z));
  const footX = rampDirection.x > 0 ? maxX : minX;
  const footZ = rampDirection.z > 0 ? maxZ : minZ;
  const fromFoot =
    rampDirection.x !== 0 ? Math.abs(footX - nearestX) : Math.abs(footZ - nearestZ);
  return GROUND_HEIGHT + fromFoot * RAMP_SLOPE;
}

/** 0 inside. */
export function distanceToRect(rect: Rect, x: number, z: number): number {
  return Math.hypot(
    Math.max(rect.minX - x, 0, x - rect.maxX),
    Math.max(rect.minZ - z, 0, z - rect.maxZ),
  );
}

function createHills(surfaces: readonly Surface[]): HeightField {
  const noise = createNoise(TERRAIN_NOISE.seed);
  const size = ARENA_SIZE + 2 * TERRAIN_MARGIN;
  const square = size / TERRAIN_SEGMENTS;
  // One square before the edge, so that the hills meet the flat ground around them.
  const edge = size / 2 - square;
  // The squares at the limit of level ground must be level as a whole, up to their far corners.
  const flatDistance = square * Math.SQRT2;
  /** From 0 on level ground to 1 at a distance from it, where the hills have their full height. */
  const hilliness = (distance: number): number =>
    MathUtils.smoothstep(distance, flatDistance, flatDistance + TERRAIN_FLAT_MARGIN);

  const hillsAt = (x: number, z: number): number => {
    let distance = Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) - TERRAIN_SPAWN_RADIUS;
    // Level around the platforms, or they and the feet of their ramps would hang in the air.
    for (const surface of surfaces) {
      distance = Math.min(distance, distanceToRect(surface, x, z));
    }
    const edgeDistance = edge - Math.max(Math.abs(x), Math.abs(z));
    return (
      hilliness(distance) *
      MathUtils.smoothstep(edgeDistance, 0, TERRAIN_FLAT_MARGIN) *
      (TERRAIN_HEIGHT * fractalNoise(noise, x, z) + landformsAt(x, z))
    );
  };

  // Landmarks stand on hills and in valleys, so their level ground keeps the height there.
  const terraces = LANDMARKS.map(({ kind, x, z }) => ({
    x,
    z,
    radius: LANDMARK_SIZES[kind].levelRadius,
    height: hillsAt(x, z),
  })).filter(({ radius }) => radius > 0);
  return new HeightField(size, TERRAIN_SEGMENTS, (x, z) => {
    let height = hillsAt(x, z);
    for (const terrace of terraces) {
      const distance = Math.hypot(x - terrace.x, z - terrace.z) - terrace.radius;
      height = MathUtils.lerp(terrace.height, height, hilliness(distance));
    }
    return height;
  });
}

function landformsAt(x: number, z: number): number {
  let sum = 0;
  for (const landform of LANDFORMS) {
    const distance = Math.hypot(
      (x - landform.x) / landform.radiusX,
      (z - landform.z) / landform.radiusZ,
    );
    sum += landform.height * (1 - MathUtils.smoothstep(distance, 0, 1));
  }
  return sum;
}

/** Fractal Brownian motion: the sum of ever finer and weaker noise, between -1 and 1. */
function fractalNoise(noise: SimplexNoise, x: number, z: number): number {
  const { hillSize, octaves, lacunarity, gain } = TERRAIN_NOISE;
  let sum = 0;
  let strength = 1;
  let totalStrength = 0;
  let frequency = 1 / hillSize;
  for (let octave = 0; octave < octaves; octave++) {
    sum += noise.noise(x * frequency, z * frequency) * strength;
    totalStrength += strength;
    strength *= gain;
    frequency *= lacunarity;
  }
  return sum / totalStrength;
}

function createSurfaces(platform: PlatformDefinition): Surface[] {
  const { x, z, width, depth, height, ramp } = platform;
  const top: Surface = {
    platform,
    rampDirection: null,
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2,
  };
  if (!ramp) {
    return [top];
  }
  const direction = RAMP_DIRECTIONS[ramp];
  const length = (height - GROUND_HEIGHT) / RAMP_SLOPE;
  const isAlongX = direction.x !== 0;
  const centerX = x + (direction.x * (width + length)) / 2;
  const centerZ = z + (direction.z * (depth + length)) / 2;
  const halfX = (isAlongX ? length : RAMP_WIDTH) / 2;
  const halfZ = (isAlongX ? RAMP_WIDTH : length) / 2;
  return [
    top,
    {
      platform,
      rampDirection: direction,
      minX: centerX - halfX,
      maxX: centerX + halfX,
      minZ: centerZ - halfZ,
      maxZ: centerZ + halfZ,
    },
  ];
}
