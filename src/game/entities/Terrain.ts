import { MathUtils } from 'three';
import {
  ARENA_SIZE,
  GROUND_HEIGHT,
  PLATFORMS,
  RAMP_SLOPE,
  RAMP_WIDTH,
  TERRAIN_FLAT_MARGIN,
  TERRAIN_HEIGHT,
  TERRAIN_HILL_SIZE,
  TERRAIN_MARGIN,
  TERRAIN_SEED,
  TERRAIN_SEGMENTS,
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

/** Points from the platform to the foot of its ramp. */
type RampDirection = { readonly x: number; readonly z: number };

const RAMP_DIRECTIONS: Readonly<Record<RampSide, RampDirection>> = {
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

/** The shape of everything the player can stand on. The props are not part of it. */
export class Terrain {
  readonly surfaces: readonly Surface[] = PLATFORMS.flatMap(createSurfaces);
  /** The hills, relative to `GROUND_HEIGHT`. */
  readonly hills = createHills(this.surfaces);

  /** Height of the ground, not counting platforms and ramps. */
  groundLevelAt(x: number, z: number): number {
    return GROUND_HEIGHT + this.hills.at(x, z);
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
  const noise = createNoise(TERRAIN_SEED);
  const size = ARENA_SIZE + 2 * TERRAIN_MARGIN;
  // One square before the edge, so that the hills meet the flat ground around them.
  const edge = size / 2 - size / TERRAIN_SEGMENTS;
  return new HeightField(size, TERRAIN_SEGMENTS, (x, z) => {
    // Level around the platforms, or they and the feet of their ramps would hang in the air.
    let flatDistance = Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z);
    for (const surface of surfaces) {
      flatDistance = Math.min(flatDistance, distanceToRect(surface, x, z));
    }
    const edgeDistance = edge - Math.max(Math.abs(x), Math.abs(z));
    const strength =
      // Flat for a whole square of the grid, or its far corners would lift the near ones.
      MathUtils.smoothstep(flatDistance, size / TERRAIN_SEGMENTS, TERRAIN_FLAT_MARGIN) *
      MathUtils.smoothstep(edgeDistance, 0, TERRAIN_FLAT_MARGIN);
    const large = noise.noise(x / TERRAIN_HILL_SIZE, z / TERRAIN_HILL_SIZE);
    const small = noise.noise((x * 2.7) / TERRAIN_HILL_SIZE, (z * 2.7) / TERRAIN_HILL_SIZE);
    return TERRAIN_HEIGHT * strength * (large * 0.8 + small * 0.2);
  });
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
