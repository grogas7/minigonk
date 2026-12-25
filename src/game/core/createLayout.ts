import { MathUtils } from 'three';
import {
  ARENA_SIZE,
  LANDFORMS,
  LANDMARK_SIZES,
  LANDMARKS,
  LARGE_PLATEAU_RADIUS,
  PLATEAU_PLACES,
  STRUCTURE_PLACES,
  TERRAIN_FLAT_MARGIN,
} from '../data/arena';
import type { Landform, LandmarkDefinition, Plateau, Range, Relief } from '../data/arena';
import type { LayoutVariant, StageDefinition } from '../data/biomes';
import type { Mood, Scenery } from '../data/scenery';
import { STRUCTURES } from '../data/structures';
import type { StructureId } from '../data/structures';
import type { GroundPoint } from './GroundPoint';
import { plateauReach } from './reliefShapes';

/** Its building stands at the same place. */
export type StructurePlacement = LandmarkDefinition & { readonly structure: StructureId };

/** Where everything stands in a stage, and what it looks like. */
export type Layout = {
  /** Of everything random, so that a stage is always the same. */
  readonly seed: number;
  readonly scenery: Scenery;
  readonly mood: Mood;
  readonly landforms: readonly Landform[];
  readonly plateaus: readonly Plateau[];
  readonly landmarks: readonly LandmarkDefinition[];
  readonly structures: readonly StructurePlacement[];
};

/** Something that nothing else may reach into. */
type Circle = GroundPoint & { readonly radius: number };

/** Added to the seed, so that the places do not follow the pattern of the hills. */
const PLACE_SEED = 1000;
/** Places compared for a structure, before the next try with less space between them. */
const PLACE_TRIES = 160;
/** After that, a structure is left out. */
const MAX_PLACE_TRIES = 4000;
/** What is left of the spacing with every further try, as a share. */
const SPACING_STEP = 0.8;
/** Hills that find no place after so many tries are left out. */
const HILL_TRIES = 400;
const FULL_TURN = Math.PI * 2;

/** A hill for a landmark is this much wider than the level ground that it needs. */
const HILLTOP_MARGIN = 1.5; // Units.
/** Of the smaller plateau on a large one: relative to that, and how far from its middle. */
const TIER = { minSize: 0.38, maxSize: 0.5, height: 0.72, offset: 0.22 };

/**
 * Turns and mirrors the large hills and the landmarks of `data/arena.ts` as the stage says, and
 * finds random places for everything else, which are always the same for a seed.
 */
export function createLayout({ biome, number }: StageDefinition): Layout {
  const { scenery, layouts } = biome;
  const variant = layouts[number - 1] ?? layouts[0];
  const landforms = LANDFORMS.map((landform) => turnLandform(landform, variant));
  const landmarks = LANDMARKS.map((landmark) => turnStanding(landmark, variant));

  // Seeds the generator; the calls without an argument continue its sequence.
  MathUtils.seededRandom(variant.seed + PLACE_SEED);
  const hilltops = placeHilltops(scenery.relief, landmarks);
  const structures = placeStructures(biome.structures, landmarks, landforms, hilltops);
  const plateaus = placePlateaus(scenery.relief, landmarks, structures, hilltops);
  return {
    seed: variant.seed,
    scenery,
    mood: scenery.moods[number - 1] ?? scenery.moods[0],
    landforms: [
      ...landforms,
      ...placeMounds(scenery.relief, [...landmarks, ...structures], plateaus),
    ],
    plateaus,
    landmarks,
    structures,
  };
}

/** Plateaus for some of the landmarks, which can be seen from afar on them. */
function placeHilltops(
  { plateaus, hilltopLandmarks }: Relief,
  landmarks: readonly LandmarkDefinition[],
): Plateau[] {
  const hilltops: Plateau[] = [];
  const candidates = shuffle(landmarks);
  for (const landmark of candidates) {
    const { levelRadius } = LANDMARK_SIZES[landmark.kind];
    if (hilltops.length >= hilltopLandmarks || levelRadius === 0) {
      continue;
    }
    // Beyond the level ground, or the building would soften the cliffs.
    const radius = levelRadius + TERRAIN_FLAT_MARGIN + HILLTOP_MARGIN;
    const hilltop = createPlateau(landmark, radius, between(plateaus.height), plateaus.cliffRun);
    const others = landmarks.filter((other) => other !== landmark).map(circleOf);
    if (isFree(hilltop, [...others, ...hilltops.map(footOf)])) {
      hilltops.push(hilltop);
    }
  }
  return hilltops;
}

/** Hilltops included. */
function placePlateaus(
  { plateaus }: Relief,
  landmarks: readonly LandmarkDefinition[],
  structures: readonly StructurePlacement[],
  hilltops: readonly Plateau[],
): Plateau[] {
  const placed = [...hilltops];
  const buildings = [...landmarks, ...structures].map(circleOf);
  for (let i = 0; i < plateaus.count; i++) {
    for (let attempt = 0; attempt < HILL_TRIES; attempt++) {
      const plateau = createPlateau(
        randomPlace(),
        between(plateaus.radius),
        between(plateaus.height),
        plateaus.cliffRun,
      );
      if (isFree(plateau, [...buildings, ...placed.map(footOf)])) {
        placed.push(plateau);
        break;
      }
    }
  }
  const tiers = placed
    .slice(hilltops.length)
    .filter(({ radius }) => radius >= LARGE_PLATEAU_RADIUS && random(0, 1) < plateaus.tierChance)
    .map((base) => createTier(base));
  return [...placed, ...tiers];
}

function createPlateau(
  { x, z }: GroundPoint,
  radius: number,
  height: number,
  cliffRun: number,
): Plateau {
  // Toward the middle of the arena, where most come from.
  const homeward = Math.atan2(-x, -z) + random(-0.9, 0.9);
  return {
    x,
    z,
    radius,
    stretch: random(1, 1.45),
    yaw: random(0, Math.PI),
    height,
    cliffRun,
    approaches:
      radius >= LARGE_PLATEAU_RADIUS
        ? [homeward, homeward + Math.PI + random(-0.8, 0.8)]
        : [homeward],
    phase: random(0, FULL_TURN),
  };
}

/** A smaller plateau on top of a large one, away from the ways up to that. */
function createTier(base: Plateau): Plateau {
  const [direction = 0] = base.approaches;
  const side = direction + Math.PI / 2 + (random(0, 1) < 0.5 ? Math.PI : 0);
  const distance = base.radius * TIER.offset;
  const radius = base.radius * random(TIER.minSize, TIER.maxSize);
  return {
    ...base,
    x: base.x + Math.sin(side) * distance,
    z: base.z + Math.cos(side) * distance,
    radius,
    stretch: 1,
    height: Math.min(base.height * TIER.height, radius * 0.8),
    approaches: [direction + random(-0.4, 0.4)],
    phase: random(0, FULL_TURN),
  };
}

/** Low round hills. They can overlap, but keep away from buildings and from the ways up. */
function placeMounds(
  { mounds }: Relief,
  buildings: readonly LandmarkDefinition[],
  plateaus: readonly Plateau[],
): Landform[] {
  const placed: Landform[] = [];
  for (let i = 0; i < mounds.count; i++) {
    for (let attempt = 0; attempt < HILL_TRIES; attempt++) {
      const place = randomPlace();
      const radius = between(mounds.radius);
      if (
        isFarFromStart(place, radius) &&
        [...buildings.map(circleOf), ...plateaus.map(footOf)].every(
          (circle) => distanceBetween(place, circle) > radius + circle.radius,
        )
      ) {
        const radiusZ = radius * random(0.85, 1.2);
        placed.push({ ...place, radiusX: radius, radiusZ, height: between(mounds.height) });
        break;
      }
    }
  }
  return placed;
}

/** Finds a random place for every structure. */
function placeStructures(
  ids: readonly StructureId[],
  landmarks: readonly LandmarkDefinition[],
  landforms: readonly Landform[],
  hilltops: readonly Plateau[],
): readonly StructurePlacement[] {
  const placed: StructurePlacement[] = [];
  const { minDistance, maxDistance, clearance } = STRUCTURE_PLACES;
  for (const id of ids) {
    const { building, count = 1 } = STRUCTURES[id];
    const { radius } = LANDMARK_SIZES[building];
    const isPossible = (place: GroundPoint, spacing: number): boolean =>
      Math.max(Math.abs(place.x), Math.abs(place.z)) < ARENA_SIZE / 2 - radius - clearance &&
      landmarks.every(
        (landmark) =>
          distanceBetween(place, landmark) >
          radius + LANDMARK_SIZES[landmark.kind].radius + clearance,
      ) &&
      hilltops
        .map(footOf)
        .every((foot) => distanceBetween(place, foot) > foot.radius + radius + clearance) &&
      // Level ground on the slope of a hill would end in a wall.
      landforms.every(
        ({ x, z, radiusX, radiusZ }) =>
          Math.hypot((place.x - x) / (radiusX + radius), (place.z - z) / (radiusZ + radius)) > 1,
      ) &&
      placed.every((other) => distanceBetween(place, other) > spacing);
    for (let i = 0; i < count; i++) {
      let { spacing } = STRUCTURE_PLACES;
      for (let attempt = 1; attempt <= MAX_PLACE_TRIES; attempt++) {
        const angle = random(0, FULL_TURN);
        // The square root spreads them evenly over the area.
        const distance = Math.sqrt(random(minDistance ** 2, maxDistance ** 2));
        const x = Math.sin(angle) * distance;
        const z = Math.cos(angle) * distance;
        if (isPossible({ x, z }, spacing)) {
          // Their fronts face the player's start, where most of the ways to them begin.
          placed.push({ structure: id, kind: building, x, z, yaw: Math.atan2(-x, -z) });
          break;
        }
        if (attempt % PLACE_TRIES === 0) {
          spacing *= SPACING_STEP;
        }
      }
    }
  }
  return placed;
}

/** Whether nothing of a plateau reaches the start, the edge or any of these circles. */
function isFree(plateau: Plateau, circles: readonly Circle[]): boolean {
  const { gap } = PLATEAU_PLACES;
  const reach = plateauReach(plateau);
  return (
    Math.max(Math.abs(plateau.x), Math.abs(plateau.z)) < ARENA_SIZE / 2 - reach - gap &&
    isFarFromStart(plateau, reach) &&
    circles.every((circle) => distanceBetween(plateau, circle) > reach + circle.radius + gap)
  );
}

function isFarFromStart({ x, z }: GroundPoint, reach: number): boolean {
  return Math.hypot(x, z) > reach + PLATEAU_PLACES.startDistance;
}

function distanceBetween(a: GroundPoint, b: GroundPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Of the level ground around a building, or of all of it. */
function circleOf({ kind, x, z }: LandmarkDefinition): Circle {
  const { radius, levelRadius } = LANDMARK_SIZES[kind];
  return { x, z, radius: Math.max(radius, levelRadius) };
}

function footOf(plateau: Plateau): Circle {
  return { x: plateau.x, z: plateau.z, radius: plateauReach(plateau) };
}

function randomPlace(): GroundPoint {
  const half = ARENA_SIZE / 2;
  return { x: random(-half, half), z: random(-half, half) };
}

function between({ min, max }: Range): number {
  return random(min, max);
}

function shuffle<T>(list: readonly T[]): T[] {
  return list
    .map((item) => ({ item, order: random(0, 1) }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

/** Continues the sequence that `createLayout` has seeded. */
function random(min: number, max: number): number {
  return min + MathUtils.seededRandom() * (max - min);
}

function turnPoint({ x, z }: GroundPoint, { turns, isMirrored }: LayoutVariant): GroundPoint {
  let point = { x: isMirrored ? -x : x, z };
  for (let i = 0; i < turns; i++) {
    point = { x: point.z, z: -point.x };
  }
  return point;
}

/** For everything that faces a direction. At a yaw of 0 that is +Z. */
function turnStanding<T extends GroundPoint & { readonly yaw: number }>(
  thing: T,
  variant: LayoutVariant,
): T {
  const facing = turnPoint({ x: Math.sin(thing.yaw), z: Math.cos(thing.yaw) }, variant);
  return { ...thing, ...turnPoint(thing, variant), yaw: Math.atan2(facing.x, facing.z) };
}

function turnLandform(landform: Landform, variant: LayoutVariant): Landform {
  const { radiusX, radiusZ } = landform;
  const isAcross = variant.turns % 2 === 1;
  return {
    ...landform,
    ...turnPoint(landform, variant),
    radiusX: isAcross ? radiusZ : radiusX,
    radiusZ: isAcross ? radiusX : radiusZ,
  };
}
