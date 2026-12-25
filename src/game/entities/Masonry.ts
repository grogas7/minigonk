import * as THREE from 'three';
import type { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RockColors } from '../data/scenery';

/** Units from one dent to the next, roughly. */
const DENT_SIZE = 1.7;
/** How far the corners of the stones are moved. */
const DENT_DEPTH = 0.09; // Units.
/** Faces steeper than this, as the vertical part of their normal, grow no moss. */
const MOSS_NORMAL = 0.7;
/** Units from one mossy patch to the next, roughly. */
const MOSS_SIZE = 5;
/** Brightness of the darkest stones among those with a color of their own. */
const OWN_COLOR_SHADE = 0.82;
/** The noise above which moss grows; lower is more of it. */
const MOSS_LIMIT = -0.1;

/** Reused for every vertex. */
const color = new THREE.Color();

/** Sizes are in units and angles in radians. */
export type Stone = {
  /** The middle of the lower side. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number; // Along X.
  readonly height: number;
  readonly depth: number; // Along Z.
  /** Of the upper side. Default to those of the lower side. */
  readonly topWidth?: number;
  readonly topDepth?: number;
  /** Seen from above. 4, the default, is a block, and more make it round. */
  readonly sides?: number;
  readonly yaw?: number;
  /** Tilts the stone around its lower side, toward -X. */
  readonly roll?: number;
  /** Instead of those of the biome. No moss grows on it. */
  readonly color?: number;
};

/** Collects weathered stones, and joins them into one geometry with a flat shade per triangle. */
export class Masonry {
  private readonly noise: SimplexNoise;
  private readonly stone: THREE.Color;
  private readonly darkStone: THREE.Color;
  private readonly moss: THREE.Color;
  private readonly stones: THREE.BufferGeometry[] = [];

  constructor(noise: SimplexNoise, { stone, darkStone, cover }: RockColors) {
    this.noise = noise;
    this.stone = new THREE.Color(stone);
    this.darkStone = new THREE.Color(darkStone);
    this.moss = new THREE.Color(cover);
  }

  /** `frame` leads from the coordinates of the stone to those of the world. */
  add(stone: Stone, frame: THREE.Matrix4): void {
    const { x, y, z, yaw = 0, roll = 0 } = stone;
    const geometry = createPrism(stone)
      .rotateZ(roll)
      .rotateY(yaw)
      .translate(x, y, z)
      .applyMatrix4(frame);
    this.weather(geometry);
    const faceted = geometry.toNonIndexed();
    geometry.dispose();
    faceted.computeVertexNormals();
    const middle = new THREE.Vector3(x, y, z).applyMatrix4(frame);
    this.stones.push(this.paint(faceted, middle, stone.color));
  }

  /** The caller owns the result. */
  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.stones);
    for (const stone of this.stones) {
      stone.dispose();
    }
    this.stones.length = 0;
    return merged;
  }

  /** Depends on the position alone, so that vertices at the same corner stay together. */
  private weather(geometry: THREE.BufferGeometry): void {
    const position = geometry.getAttribute('position');
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const { x, y, z } = point.multiplyScalar(1 / DENT_SIZE);
      position.setXYZ(
        i,
        position.getX(i) + this.noise.noise3d(x, y, z) * DENT_DEPTH,
        position.getY(i) + this.noise.noise3d(y, z, x) * DENT_DEPTH * 0.5,
        position.getZ(i) + this.noise.noise3d(z, x, y) * DENT_DEPTH,
      );
    }
  }

  /** One shade for the whole stone, so that the joints between the stones can be seen. */
  private paint(
    geometry: THREE.BufferGeometry,
    { x, y, z }: Readonly<THREE.Vector3>,
    ownColor: number | undefined,
  ): THREE.BufferGeometry {
    const shade = THREE.MathUtils.seededRandom();
    const isMossy = this.noise.noise3d(x / MOSS_SIZE, y / MOSS_SIZE, z / MOSS_SIZE) > MOSS_LIMIT;
    const normal = geometry.getAttribute('normal');
    const colors = new Float32Array(normal.count * 3);
    for (let i = 0; i < normal.count; i++) {
      if (ownColor !== undefined) {
        color.set(ownColor).multiplyScalar(OWN_COLOR_SHADE + (1 - OWN_COLOR_SHADE) * shade);
      } else if (isMossy && normal.getY(i) > MOSS_NORMAL) {
        color.copy(this.moss);
      } else {
        color.lerpColors(this.darkStone, this.stone, shade);
      }
      color.toArray(colors, i * 3);
    }
    return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
}

/** Stands on the origin. */
function createPrism(stone: Stone): THREE.BufferGeometry {
  const { width, height, depth, topWidth = width, topDepth = depth, sides = 4 } = stone;
  const isBlock = sides === 4;
  // The corners of a block are at the ends of its diagonals, and should be at a distance of 0.5
  // from both axes. Everything round just has a radius of 0.5.
  const radius = isBlock ? Math.SQRT1_2 : 0.5;
  const prism = new THREE.CylinderGeometry(radius, radius, height, sides);
  prism.rotateY(isBlock ? Math.PI / 4 : 0).translate(0, height / 2, 0);
  prism.deleteAttribute('uv');
  const position = prism.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const isTop = position.getY(i) > height / 2;
    position.setX(i, position.getX(i) * (isTop ? topWidth : width));
    position.setZ(i, position.getZ(i) * (isTop ? topDepth : depth));
  }
  return prism;
}
