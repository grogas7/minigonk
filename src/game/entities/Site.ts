import * as THREE from 'three';
import type { Terrain } from '../core/Terrain';
import { LANDMARK_SIZES } from '../data/arena';
import type { LandmarkDefinition } from '../data/arena';
import type { ModelId } from '../data/models';
import type { Obstacle } from './ArenaProps';
import type { Masonry, Stone } from './Masonry';
import type { PropPlacement } from './PropInstances';

/** How deep the walls reach into the ground. */
export const FOUNDATION = 0.6; // Units.
/** How deep the rocks stand in the ground, as a share of their height. */
const ROCK_SINK = 0.06;
const COLUMN_SIDES = 9;
export const COLUMN_DRUMS = 4;
/** Width of the square ends of a column, relative to its shaft. */
const COLUMN_BASE = 1.3;
export const ARCH_STONES = 9;
const RUBBLE_SIZE = { min: 0.25, max: 0.65 }; // Units.

/** What the buildings of an arena are collected in. */
export type Building = {
  readonly walls: Masonry;
  /** Stones that are level with the ground. */
  readonly floors: Masonry;
  readonly models: Map<ModelId, PropPlacement[]>;
  readonly obstacles: Obstacle[];
};

/** Where a landmark is built. Positions are relative to its middle, and turn with it. */
export class Site {
  private readonly landmark: LandmarkDefinition;
  private readonly terrain: Terrain;
  private readonly building: Building;
  private readonly frame = new THREE.Matrix4();
  /** Height of the ground in the middle. */
  private readonly level: number;

  constructor(landmark: LandmarkDefinition, terrain: Terrain, building: Building) {
    this.landmark = landmark;
    this.terrain = terrain;
    this.building = building;
    this.level = terrain.getHeightAt(landmark.x, landmark.z);
    this.frame.makeRotationY(landmark.yaw).setPosition(landmark.x, this.level, landmark.z);
  }

  get radius(): number {
    return LANDMARK_SIZES[this.landmark.kind].radius;
  }

  addStone(stone: Stone): void {
    this.building.walls.add(stone, this.frame);
  }

  /** For stones that are level with the ground. */
  addFloorStone(stone: Stone): void {
    this.building.floors.add(stone, this.frame);
  }

  /**
   * A model that stands on the ground wherever it is. `scale` is its height for the rocks of the
   * cliffs, which are one unit tall and about as wide.
   */
  addModel(model: ModelId, x: number, z: number, scale: number, stretch = 1): void {
    const world = this.toWorld(x, z);
    const { models } = this.building;
    const list = models.get(model) ?? [];
    models.set(model, list);
    list.push({
      ...world,
      y:
        this.terrain.getLowestHeightAround(world.x, world.z, (scale * stretch) / 2) -
        scale * ROCK_SINK,
      yaw: random(0, Math.PI * 2),
      scale,
      stretch,
    });
  }

  block(x: number, z: number, radius: number): void {
    this.building.obstacles.push({ ...this.toWorld(x, z), radius });
  }

  /** Height of the lowest ground below something this wide, relative to the middle. */
  groundAt(x: number, z: number, radius: number): number {
    const world = this.toWorld(x, z);
    return this.terrain.getLowestHeightAround(world.x, world.z, radius) - this.level;
  }

  private toWorld(x: number, z: number): { x: number; z: number } {
    const point = new THREE.Vector3(x, 0, z).applyMatrix4(this.frame);
    return { x: point.x, z: point.z };
  }
}

export function addBlock(
  site: Site,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
): void {
  site.addStone({ x, y, z, width, height, depth: width });
}

/** `drums` below `COLUMN_DRUMS` leaves a stump. */
export function addColumn(
  site: Site,
  x: number,
  z: number,
  { width, height, drums = COLUMN_DRUMS }: { width: number; height: number; drums?: number },
): void {
  const baseWidth = width * COLUMN_BASE;
  const endHeight = width * 0.35;
  const ground = site.groundAt(x, z, baseWidth / 2);
  addBlock(site, x, ground - FOUNDATION, z, baseWidth, FOUNDATION + endHeight);
  const drumHeight = (height - ground - 2 * endHeight) / COLUMN_DRUMS;
  for (let i = 0; i < drums; i++) {
    const drumWidth = width * (1 - i * 0.04);
    const topWidth = width * (1 - (i + 1) * 0.04);
    site.addStone({
      x,
      y: ground + endHeight + i * drumHeight,
      z,
      width: drumWidth,
      depth: drumWidth,
      topWidth,
      topDepth: topWidth,
      height: drumHeight,
      sides: COLUMN_SIDES,
      yaw: random(0, Math.PI),
    });
  }
  if (drums === COLUMN_DRUMS) {
    addBlock(site, x, height - endHeight, z, baseWidth, endHeight);
  }
  // Between the sides and the corners of the base.
  site.block(x, z, baseWidth * 0.6);
}

/** A square pillar of several courses, with a wider stone on top for the arches. */
export function addPier(
  site: Site,
  x: number,
  z: number,
  { width, height }: { width: number; height: number },
): void {
  const courses = 4;
  const capHeight = 0.35;
  const courseHeight = (height - capHeight) / courses;
  for (let i = 0; i < courses; i++) {
    const y = i === 0 ? -FOUNDATION : i * courseHeight;
    const courseWidth = width * random(0.94, 1.02);
    site.addStone({
      x,
      y,
      z,
      width: courseWidth,
      depth: courseWidth,
      height: (i + 1) * courseHeight - y,
      yaw: random(-0.05, 0.05),
    });
  }
  addBlock(site, x, height - capHeight, z, width * 1.15, capHeight);
  site.block(x, z, width * 0.6);
}

export type ArchRing = {
  readonly radius: number; // Of the opening.
  readonly thickness: number;
  readonly depth: number;
};

/** The middle of the arch at the height where it begins. At a yaw of 0 it runs along X. */
type ArchPlacement = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw?: number; // Radians.
};

/** Half a circle of wedges, counted from the end toward +X. Leaves out those before `from`. */
export function addArchRing(
  site: Site,
  { x, y, z, yaw = 0 }: ArchPlacement,
  { radius, thickness, depth }: ArchRing,
  from = 0,
): void {
  const step = Math.PI / ARCH_STONES;
  const widthPerRadius = 2 * Math.tan(step / 2);
  for (let i = from; i < ARCH_STONES; i++) {
    const angle = (i + 0.5) * step;
    // The one in the middle locks the others, and sticks out.
    const isKey = i === (ARCH_STONES - 1) / 2;
    const outer = radius + thickness + (isKey ? 0.2 : 0);
    const along = Math.cos(angle) * radius;
    site.addStone({
      x: x + along * Math.cos(yaw),
      y: y + Math.sin(angle) * radius,
      z: z - along * Math.sin(yaw),
      width: radius * widthPerRadius,
      topWidth: outer * widthPerRadius,
      height: outer - radius,
      depth: depth + (isKey ? 0.2 : 0),
      roll: angle - Math.PI / 2,
      yaw,
    });
  }
}

/** Small pieces that have fallen off. Nobody bumps into them, like the pebbles. */
export function addRubble(site: Site, count: number): void {
  for (let i = 0; i < count; i++) {
    const angle = random(0, Math.PI * 2);
    const distance = random(0.35, 1) * site.radius;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const width = random(RUBBLE_SIZE.min, RUBBLE_SIZE.max);
    const height = width * random(0.5, 0.8);
    site.addStone({
      x,
      // Partly in the ground.
      y: site.groundAt(x, z, width / 2) - height * 0.4,
      z,
      width,
      depth: width * random(0.7, 1.2),
      height,
      yaw: random(0, Math.PI),
      roll: random(-0.25, 0.25),
    });
  }
}

/** Continues the sequence that `createNoise` has seeded. */
export function random(min: number, max: number): number {
  return min + THREE.MathUtils.seededRandom() * (max - min);
}
