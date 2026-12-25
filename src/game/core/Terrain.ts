import { MathUtils } from 'three';
import {
  ARENA_SIZE,
  GROUND_HEIGHT,
  LANDMARK_SIZES,
  PLATEAU_CALM,
  TERRAIN_FLAT_MARGIN,
  TERRAIN_MARGIN,
  TERRAIN_SEGMENTS,
  TERRAIN_SPAWN_RADIUS,
} from '../data/arena';
import { PLAYER_START } from '../data/player';
import type { Layout } from './createLayout';
import { createNoise } from './createNoise';
import { HeightField } from './HeightField';
import { dunesAt, fractalNoise, landformsAt, plateauShareAt } from './reliefShapes';

/** Rise per unit along both axes. */
export type Slope = { readonly x: number; readonly z: number };

const LEVEL: Slope = { x: 0, z: 0 };

/** Points checked along the rim of a footprint. */
const FOOTPRINT_SAMPLES = 24;

/**
 * The shape of the ground, which is all that anybody can stand on. The props are not part of it.
 * Changes with every stage, so keep nothing that was read from it.
 */
export class Terrain {
  private currentHills: HeightField;

  constructor(layout: Layout) {
    this.currentHills = createHills(layout);
  }

  /** The hills, relative to `GROUND_HEIGHT`. */
  get hills(): HeightField {
    return this.currentHills;
  }

  /** Takes on the shape of another stage. */
  reshape(layout: Layout): void {
    this.currentHills = createHills(layout);
  }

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

  /** Units up per unit forward, in the direction in which it is the most. */
  getSteepnessAt(x: number, z: number, radius: number): number {
    const slope = this.getSlopeAt(x, z, radius);
    return Math.hypot(slope.x, slope.z);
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
}

function createHills({
  seed,
  scenery: { hills, relief },
  landforms,
  plateaus,
  landmarks,
  structures,
}: Layout): HeightField {
  const noise = createNoise(seed);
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
    const startDistance =
      Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) - TERRAIN_SPAWN_RADIUS;
    const edgeDistance = edge - Math.max(Math.abs(x), Math.abs(z));
    let raised = 0;
    let cover = 0;
    for (const plateau of plateaus) {
      const share = plateauShareAt(plateau, x, z);
      raised += plateau.height * share;
      cover = Math.max(cover, share);
    }
    const rolling =
      hills.height * fractalNoise(noise, hills, x, z) +
      (relief.dunes ? dunesAt(noise, relief.dunes, x, z) : 0);
    return (
      hilliness(startDistance) *
      MathUtils.smoothstep(edgeDistance, 0, TERRAIN_FLAT_MARGIN) *
      // The small hills would make the ways up too steep, and the tops look like any other hill.
      (rolling * (1 - PLATEAU_CALM * cover) + landformsAt(landforms, x, z) + raised)
    );
  };

  // Buildings stand on hills and in valleys, so their level ground keeps the height there.
  const terraces = [...landmarks, ...structures]
    .map(({ kind, x, z }) => ({
      x,
      z,
      radius: LANDMARK_SIZES[kind].levelRadius,
      height: hillsAt(x, z),
    }))
    .filter(({ radius }) => radius > 0);
  return new HeightField(size, TERRAIN_SEGMENTS, (x, z) => {
    let height = hillsAt(x, z);
    for (const terrace of terraces) {
      const distance = Math.hypot(x - terrace.x, z - terrace.z) - terrace.radius;
      if (distance < flatDistance + TERRAIN_FLAT_MARGIN) {
        height += (terrace.height - height) * (1 - hilliness(distance));
      }
    }
    return height;
  });
}
