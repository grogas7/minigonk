import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { createNoise } from '../core/createNoise';
import type { Terrain } from '../core/Terrain';
import {
  CLIFF_COLOR,
  CLIFF_MOSS_COLOR,
  LANDMARK_CUTAWAY,
  LANDMARK_SEED,
  LANDMARK_SIZES,
  LANDMARKS,
} from '../data/arena';
import type { LandmarkDefinition, LandmarkKind } from '../data/arena';
import type { ModelId } from '../data/models';
import type { Obstacle } from './ArenaProps';
import type { Cutaway } from './Cutaway';
import { Masonry } from './Masonry';
import type { Stone } from './Masonry';
import { createPropInstances, PropShape } from './PropInstances';
import type { PropPlacement } from './PropInstances';

/** How deep the walls reach into the ground. */
const FOUNDATION = 0.6; // Units.
/** How deep the rocks stand in the ground, as a share of their height. */
const ROCK_SINK = 0.06;
const COLUMN_SIDES = 9;
const COLUMN_DRUMS = 4;
/** Width of the square ends of a column, relative to its shaft. */
const COLUMN_BASE = 1.3;
const ARCH_STONES = 9;
const RUBBLE_SIZE = { min: 0.25, max: 0.65 }; // Units.

/**
 * The structures to find one's way by. The walls and the floors have one draw call each, and so
 * has every model of rock.
 */
export class ArenaLandmarks {
  readonly root = new THREE.Group();
  readonly obstacles: readonly Obstacle[];

  private readonly disposables: { dispose(): void }[] = [];

  constructor(assets: AssetLoader, terrain: Terrain, cutaway: Cutaway) {
    const noise = createNoise(LANDMARK_SEED);
    const walls = new Masonry(noise);
    const floors = new Masonry(noise);
    const rocks = new Map<ModelId, PropPlacement[]>();
    const obstacles: Obstacle[] = [];
    for (const landmark of LANDMARKS) {
      BUILDERS[landmark.kind](new Site(landmark, terrain, walls, floors, rocks, obstacles));
    }
    this.obstacles = obstacles;

    cutaway.applyToProp(this.addStones(walls), LANDMARK_CUTAWAY);
    // Not cut open: they hide nobody, and the player would seem to stand in a hole.
    this.addStones(floors);
    for (const [model, placements] of rocks) {
      const shape = new PropShape(assets, model, CLIFF_COLOR, CLIFF_MOSS_COLOR);
      cutaway.applyToProp(shape.material, LANDMARK_CUTAWAY);
      const mesh = createPropInstances(shape, placements);
      this.root.add(mesh);
      this.disposables.push(mesh, shape);
    }
  }

  dispose(): void {
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
  }

  /** Returns the material, which no other mesh shares. */
  private addStones(masonry: Masonry): THREE.Material {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(masonry.build(), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.disposables.push(mesh.geometry, material);
    return material;
  }
}

/** Where a landmark is built. Positions are relative to its middle, and turn with it. */
class Site {
  private readonly landmark: LandmarkDefinition;
  private readonly terrain: Terrain;
  private readonly walls: Masonry;
  private readonly floors: Masonry;
  private readonly rocks: Map<ModelId, PropPlacement[]>;
  private readonly obstacles: Obstacle[];
  private readonly frame = new THREE.Matrix4();
  /** Height of the ground in the middle. */
  private readonly level: number;

  constructor(
    landmark: LandmarkDefinition,
    terrain: Terrain,
    walls: Masonry,
    floors: Masonry,
    rocks: Map<ModelId, PropPlacement[]>,
    obstacles: Obstacle[],
  ) {
    this.landmark = landmark;
    this.terrain = terrain;
    this.walls = walls;
    this.floors = floors;
    this.rocks = rocks;
    this.obstacles = obstacles;
    this.level = terrain.getHeightAt(landmark.x, landmark.z);
    this.frame.makeRotationY(landmark.yaw).setPosition(landmark.x, this.level, landmark.z);
  }

  get radius(): number {
    return LANDMARK_SIZES[this.landmark.kind].radius;
  }

  addStone(stone: Stone): void {
    this.walls.add(stone, this.frame);
  }

  /** For stones that are level with the ground. */
  addFloorStone(stone: Stone): void {
    this.floors.add(stone, this.frame);
  }

  /** `height` is the one of the rock, which stands on the ground wherever it is. */
  addRock(model: ModelId, x: number, z: number, height: number, stretch: number): void {
    const world = this.toWorld(x, z);
    const list = this.rocks.get(model) ?? [];
    this.rocks.set(model, list);
    list.push({
      ...world,
      // The models are about as wide as they are tall.
      y: this.terrain.getLowestHeightAround(world.x, world.z, (height * stretch) / 2) -
        height * ROCK_SINK,
      yaw: random(0, Math.PI * 2),
      scale: height,
      stretch,
    });
  }

  block(x: number, z: number, radius: number): void {
    this.obstacles.push({ ...this.toWorld(x, z), radius });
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

const BUILDERS: Readonly<Record<LandmarkKind, (site: Site) => void>> = {
  obelisk: buildObelisk,
  temple: buildTemple,
  rotunda: buildRotunda,
  arch: buildArch,
  tetrapylon: buildTetrapylon,
  gatehouse: buildGatehouse,
  aqueduct: buildAqueduct,
  crag: buildCrag,
};

/** A tall needle on three steps, with columns at the corners. */
function buildObelisk(site: Site): void {
  const steps = [4.2, 3.4, 2.6];
  steps.forEach((width, index) => {
    const y = index * 0.4;
    site.addStone({
      x: 0,
      y: index === 0 ? -FOUNDATION : y,
      z: 0,
      width,
      depth: width,
      height: index === 0 ? FOUNDATION + 0.4 : 0.4,
      sides: 8,
    });
  });
  site.block(0, 0, 2.1);

  addBlock(site, 0, 1.2, 0, 2, 1.1);
  addBlock(site, 0, 2.3, 0, 2.3, 0.35);
  const shaft = { bottom: 2.65, height: 1.7, width: 1.6, taper: 0.13, parts: 5 };
  for (let i = 0; i < shaft.parts; i++) {
    const width = shaft.width - i * shaft.taper;
    const topWidth = width - shaft.taper;
    site.addStone({
      x: 0,
      y: shaft.bottom + i * shaft.height,
      z: 0,
      width,
      depth: width,
      topWidth,
      topDepth: topWidth,
      height: shaft.height,
    });
  }
  site.addStone({
    x: 0,
    y: shaft.bottom + shaft.parts * shaft.height,
    z: 0,
    width: 1,
    depth: 1,
    topWidth: 0.05,
    topDepth: 0.05,
    height: 1.4,
  });

  const corner = 3.85; // Leaves room for the widest enemy between the columns and the steps.
  addColumn(site, corner, corner, { width: 0.7, height: 3.2 });
  addColumn(site, -corner, corner, { width: 0.7, height: 3.2, drums: 1 });
  addColumn(site, -corner, -corner, { width: 0.7, height: 3.2 });
  addColumn(site, corner, -corner, { width: 0.7, height: 3.2, drums: 2 });
  addRubble(site, 8);
}

/** Two rows of columns with what is left of the roof. */
function buildTemple(site: Site): void {
  const columnX = [-4.8, 0, 4.8];
  const columnZ = 2.5;
  const height = 5.8;
  for (let x = -2; x <= 2; x++) {
    for (let z = -1; z <= 1; z++) {
      // Some of the slabs of the floor are gone.
      if (THREE.MathUtils.seededRandom() < 0.8) {
        site.addFloorStone({
          x: x * 2.5,
          y: -FOUNDATION,
          z: z * 2.5,
          width: 2.4,
          depth: 2.4,
          height: FOUNDATION + 0.05,
          yaw: random(-0.04, 0.04),
        });
      }
    }
  }
  for (const x of columnX) {
    addColumn(site, x, -columnZ, { width: 1.3, height });
    addColumn(site, x, columnZ, { width: 1.3, height, drums: x > 0 ? 1 : COLUMN_DRUMS });
  }

  const beam = { height: 0.8, depth: 1.4 };
  site.addStone({ x: -2.4, y: height, z: -columnZ, width: 6.4, ...beam });
  site.addStone({ x: 3.2, y: height, z: -columnZ, width: 4.7, ...beam });
  site.addStone({ x: -2.4, y: height, z: columnZ, width: 6.2, ...beam });
  // The front: a beam across, with the gable on it.
  const front = { x: -4.8, z: 0, yaw: Math.PI / 2 };
  site.addStone({ ...front, y: height + 0.8, width: 6.8, height: 0.45, depth: 1.7 });
  site.addStone({
    ...front,
    y: height + 1.25,
    width: 6.6,
    topWidth: 0.3,
    height: 1.7,
    depth: 1.2,
  });
  addRubble(site, 14);
}

/** A round temple around an altar, with part of the ring on its columns gone. */
function buildRotunda(site: Site): void {
  const columns = 6;
  const radius = 5;
  const height = 5.2;
  site.addFloorStone({
    x: 0,
    y: -FOUNDATION,
    z: 0,
    width: 11.6,
    depth: 11.6,
    height: FOUNDATION + 0.05,
    sides: 18,
  });
  for (let i = 0; i < columns; i++) {
    const angle = (i / columns) * Math.PI * 2;
    addColumn(site, Math.cos(angle) * radius, Math.sin(angle) * radius, {
      width: 1.1,
      height,
      drums: i === 1 ? 2 : COLUMN_DRUMS,
    });
  }
  // The sides of the ring, without the two that the broken column has carried.
  const beamLength = 2 * radius * Math.sin(Math.PI / columns) + 0.9;
  for (let i = 2; i < columns; i++) {
    const angle = ((i + 0.5) / columns) * Math.PI * 2;
    const distance = radius * Math.cos(Math.PI / columns);
    const side = {
      x: Math.cos(angle) * distance,
      z: Math.sin(angle) * distance,
      // Across the direction away from the middle.
      yaw: Math.PI / 2 - angle,
    };
    site.addStone({ ...side, y: height, width: beamLength, height: 0.8, depth: 1.3 });
    site.addStone({
      ...side,
      y: height + 0.8,
      width: beamLength + 0.3,
      topWidth: beamLength - 0.5,
      height: 0.55,
      depth: 1.7,
      topDepth: 1.1,
    });
  }

  addBlock(site, 0, 0, 0, 1.8, 0.4);
  addBlock(site, 0, 0.4, 0, 1.2, 0.9);
  addBlock(site, 0, 1.3, 0, 1.6, 0.25);
  site.block(0, 0, 1.1);
  addRubble(site, 14);
}

/** A gate, wide enough for everyone. */
function buildArch(site: Site): void {
  const radius = 2.3;
  const spring = 3.6;
  for (const side of [-1, 1]) {
    addPier(site, side * (radius + 0.85), 0, { width: 1.7, height: spring });
  }
  addArchRing(site, { x: 0, y: spring, z: 0 }, { radius, thickness: 1.1, depth: 1.6 });
  addRubble(site, 10);
}

/** Four gates around a crossing, which is open on all sides. */
function buildTetrapylon(site: Site): void {
  const ring = { radius: 2.3, thickness: 0.9, depth: 1.5 };
  const spring = 3.7;
  const top = spring + ring.radius + ring.thickness;
  const half = ring.radius + 0.85;
  for (const x of [-half, half]) {
    for (const z of [-half, half]) {
      addPier(site, x, z, { width: 1.7, height: spring });
      // Fills the corner between two arches, which bend away from it.
      site.addStone({
        x,
        y: spring,
        z,
        width: 1.1,
        depth: 1.1,
        topWidth: 1.9,
        topDepth: 1.9,
        height: top - spring,
      });
    }
  }
  const beam = { width: 2 * half + 1.9, height: 0.6, depth: 1.8 };
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    const x = Math.sin(yaw) * half;
    const z = Math.cos(yaw) * half;
    addArchRing(site, { x, y: spring, z, yaw }, ring);
    // The last side has lost what lay on it. Uneven heights, because the ends overlap.
    if (i < 3) {
      site.addStone({ x, y: top - 0.05, z, yaw, ...beam, height: beam.height + i * 0.08 });
    }
  }
  addRubble(site, 14);
}

/** A wide gate between two narrow ones, below a common wall. */
function buildGatehouse(site: Site): void {
  const pierWidth = 1.5;
  const main = { radius: 2.4, thickness: 0.9, depth: 1.7 };
  // The narrow ones still let the widest enemy through.
  const side = { radius: 1.6, thickness: 0.7, depth: 1.5 };
  const mainSpring = 4.2;
  const sideSpring = 3.2;
  const top = mainSpring + main.radius + main.thickness;
  const sideTop = sideSpring + side.radius + side.thickness;
  const inner = main.radius + pierWidth / 2;
  const outer = inner + 2 * side.radius + pierWidth;
  addArchRing(site, { x: 0, y: mainSpring, z: 0 }, main);
  for (const sign of [-1, 1]) {
    const middle = (sign * (inner + outer)) / 2;
    addPier(site, sign * inner, 0, { width: pierWidth, height: mainSpring });
    addPier(site, sign * outer, 0, { width: pierWidth, height: sideSpring });
    addArchRing(site, { x: middle, y: sideSpring, z: 0 }, side);
    // Between the arches, which bend away from the piers.
    site.addStone({
      x: sign * inner,
      y: mainSpring,
      z: 0,
      width: 1,
      topWidth: 3.8,
      height: top - mainSpring,
      depth: 1.3,
    });
    site.addStone({
      x: sign * outer,
      y: sideSpring,
      z: 0,
      width: 0.9,
      topWidth: 1.7,
      height: sideTop - sideSpring,
      depth: 1.3,
    });
    // One of the ends has lost the upper half of its wall.
    site.addStone({
      x: middle + sign * 0.3,
      y: sideTop - 0.05,
      z: 0,
      width: outer - inner + 1.2,
      height: sign > 0 ? top - sideTop : (top - sideTop) * 0.45,
      depth: 1.6,
    });
  }
  for (let i = 0; i < 4; i++) {
    site.addStone({
      x: (i - 1.5) * 2.1,
      y: top - 0.05,
      z: 0,
      width: 2.05,
      height: i === 0 ? 0.6 : 1.1,
      depth: 1.9,
      yaw: random(-0.03, 0.03),
    });
  }
  addRubble(site, 20);
}

/** Two arches of a longer row, of which the second has collapsed. */
function buildAqueduct(site: Site): void {
  const spacing = 5.7;
  const spring = 3.8;
  const ring = { radius: 2, thickness: 0.85, depth: 1.5 };
  const top = spring + ring.radius + ring.thickness;
  addPier(site, -spacing, 0, { width: 1.7, height: spring });
  addPier(site, 0, 0, { width: 1.7, height: spring });
  addPier(site, spacing, 0, { width: 1.7, height: spring - 0.9 });
  addArchRing(site, { x: -spacing / 2, y: spring, z: 0 }, ring);
  // Only the ends of the second one still hold.
  addArchRing(site, { x: spacing / 2, y: spring, z: 0 }, ring, ARCH_STONES - 3);

  // The wall above the piers, which widens where the arches bend away from it.
  const wall = { y: spring + 0.35, height: top - spring - 0.35, depth: 1.3 };
  site.addStone({ ...wall, x: -spacing - 0.25, z: 0, width: 0.9, topWidth: 2.2 });
  site.addStone({ ...wall, x: -0.1, z: 0, width: 0.5, topWidth: 2.6 });
  for (let i = 0; i < 4; i++) {
    site.addStone({
      x: -spacing - 0.2 + i * 1.95,
      y: top - 0.05,
      z: 0,
      width: 1.9,
      height: i === 3 ? 0.45 : 0.75,
      depth: 1.9,
      yaw: random(-0.04, 0.04),
    });
  }
  addRubble(site, 16);
}

/** A mountain of rock, round enough to walk around it. */
function buildCrag(site: Site): void {
  const radius = 4.6;
  site.addRock('cliffCrag', 0, 0, random(9.5, 11), 0.9);
  site.addRock('cliffRidge', 1.6, 1.2, random(6.5, 8), 0.8);
  const boulders = 7;
  for (let i = 0; i < boulders; i++) {
    const angle = ((i + random(-0.2, 0.2)) / boulders) * Math.PI * 2;
    const height = random(2.2, 4.4);
    const stretch = 0.95;
    // Its outer side meets the circle that the player bumps into.
    const distance = radius - height * stretch * 0.4;
    site.addRock(
      i % 2 === 0 ? 'cliffBoulder' : 'cliffRidge',
      Math.cos(angle) * distance,
      Math.sin(angle) * distance,
      height,
      stretch,
    );
  }
  site.block(0, 0, radius);
}

function addBlock(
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
function addColumn(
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
function addPier(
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

type ArchRing = {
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
function addArchRing(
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
function addRubble(site: Site, count: number): void {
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
function random(min: number, max: number): number {
  return min + THREE.MathUtils.seededRandom() * (max - min);
}
