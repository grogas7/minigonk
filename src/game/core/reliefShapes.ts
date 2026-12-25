import { MathUtils } from 'three';
import type { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import { APPROACH_RUN } from '../data/arena';
import type { Dunes, HillNoise, Landform, Plateau } from '../data/arena';

/** Lobes of an outline: how many there are, and how far they reach, as a share of the radius. */
const LOBES = [
  [2, 0.13],
  [3, 0.1],
  [5, 0.05],
] as const;
const MAX_LOBES = LOBES.reduce((sum, [, reach]) => sum + reach, 0);
/** Cosines of the angles up to which a way up has its full width, and where it has ended. */
const APPROACH_FULL = Math.cos(0.4);
const APPROACH_END = Math.cos(0.95);
/** How much of a way up is cut into the plateau, instead of leading out of it. */
const APPROACH_INSET = 0.3;
/** How far a crest of the dunes bends, and how far apart the bends are. */
const DUNE_BEND = 11; // Units.
const DUNE_BEND_SIZE = 62; // Units.
/** From one place with high dunes to the next. */
const DUNE_FIELD_SIZE = 85; // Units.

/** From the middle of a plateau to where nothing of it is left, in every direction. */
export function plateauReach({ radius, stretch, height }: Plateau): number {
  return (
    radius * Math.sqrt(stretch) * (1 + MAX_LOBES) + height * APPROACH_RUN * (1 - APPROACH_INSET)
  );
}

/**
 * How much of its height a plateau has here, from 0 to 1. Its rocky sides are steep, except where
 * a way leads up.
 */
export function plateauShareAt(plateau: Plateau, x: number, z: number): number {
  const { radius, stretch, yaw, height, cliffRun, approaches, phase } = plateau;
  const dx = x - plateau.x;
  const dz = z - plateau.z;
  const distance = Math.hypot(dx, dz);
  if (distance > plateauReach(plateau)) {
    return 0;
  }
  const angle = Math.atan2(dx, dz);
  // An ellipse, with lobes that make it look less regular.
  const turned = angle - yaw;
  const long = Math.cos(turned) / Math.sqrt(stretch);
  const wide = Math.sin(turned) * Math.sqrt(stretch);
  let edge = radius / Math.hypot(long, wide);
  for (const [count, reach] of LOBES) {
    edge += radius * reach * Math.sin(count * angle + phase * count * count);
  }
  let approach = 0;
  for (const direction of approaches) {
    const nearness = Math.cos(angle - direction);
    approach = Math.max(approach, MathUtils.smoothstep(nearness, APPROACH_END, APPROACH_FULL));
  }
  const width = height * MathUtils.lerp(cliffRun, APPROACH_RUN, approach);
  const start = edge - width * APPROACH_INSET * approach;
  return 1 - MathUtils.smoothstep(distance, start, start + width);
}

/** Between 0 and the height of the dunes. Gentle toward the wind, and steep behind the crest. */
export function dunesAt(noise: SimplexNoise, dunes: Dunes, x: number, z: number): number {
  const { height, spacing, windward, yaw } = dunes;
  const bend = noise.noise(x / DUNE_BEND_SIZE, z / DUNE_BEND_SIZE) * DUNE_BEND;
  const along = (x * Math.sin(yaw) + z * Math.cos(yaw) + bend) / spacing;
  const share = along - Math.floor(along);
  const profile =
    share < windward
      ? MathUtils.smoothstep(share, 0, windward)
      : 1 - MathUtils.smoothstep(share, windward, 1);
  const field = noise.noise(z / DUNE_FIELD_SIZE, x / DUNE_FIELD_SIZE);
  return height * profile * MathUtils.clamp(0.55 + field, 0.12, 1);
}

export function landformsAt(landforms: readonly Landform[], x: number, z: number): number {
  let sum = 0;
  for (const landform of landforms) {
    const distance = Math.hypot(
      (x - landform.x) / landform.radiusX,
      (z - landform.z) / landform.radiusZ,
    );
    sum += landform.height * (1 - MathUtils.smoothstep(distance, 0, 1));
  }
  return sum;
}

/** Fractal Brownian motion: the sum of ever finer and weaker noise, between -1 and 1. */
export function fractalNoise(
  noise: SimplexNoise,
  { hillSize, octaves, lacunarity, gain }: HillNoise,
  x: number,
  z: number,
): number {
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
