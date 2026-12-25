import * as THREE from 'three';
import type { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AssetLoader } from '../core/AssetLoader';
import { createNoise } from '../core/createNoise';
import { RAMP_DIRECTIONS } from '../core/Terrain';
import type { Surface, Terrain } from '../core/Terrain';
import {
  ARENA_GROUND,
  GROUND_COLORS,
  GROUND_HEIGHT,
  GROUNDS,
  PLATFORM_BULGE,
  PLATFORM_COLORS,
  PLATFORM_FADE_SHARPNESS,
  PLATFORM_FADED_OPACITY,
  PLATFORM_SEED,
  PLATFORMS,
  RAMP_SLOPE,
  RAMP_WIDTH,
} from '../data/arena';
import type { PlatformDefinition } from '../data/arena';
import { Facets } from './Facets';

/** Length of the walls' facets, about as large as those of the cliffs. */
const FACET_SIZE = 1.3; // Units.
/** Height of the layers that the rock is made of. */
const LAYER_HEIGHT = 1.9; // Units.
/** How far the border between two layers goes up and down. */
const LAYER_UNEVENNESS = 0.4; // Units.
/** How deep the rock reaches into the ground. */
const FOUNDATION = 0.3; // Units.
/** How much of the corners is cut off, as shares of the shorter side. Columns take their place. */
const CORNER_CUT = { min: 0.15, max: 0.24 };
/** Radius of the columns at the corners, as shares of the shorter side. */
const CORNER_COLUMN_RADIUS = { min: 0.17, max: 0.22 };
const MAX_COLUMN_RADIUS = 1.1; // Units.
/** Radius of the columns in front of the walls. */
const COLUMN_RADIUS = { min: 0.45, max: 0.8 }; // Units.
const COLUMN_SIDES = 6;
/** Units from one bump to the next, roughly. */
const BUMP_SIZE = 1.6;
/** Bumps on the surfaces that the player walks on. Low, because the feet ignore them. */
const TOP_ROUGHNESS = 0.03; // Units.
/** How far the grass hangs down over the edge, as a range. */
const GRASS_FRINGE = { min: 0.18, max: 0.42 }; // Units.
/** Width of the grass on both sides of the path up a ramp. */
const RAMP_VERGE = 0.45; // Units.
/** Sides of a ramp up to this height are overgrown. */
const RAMP_GRASS_HEIGHT = 0.6; // Units.
const BOULDER_RADIUS = { min: 0.35, max: 0.7 }; // Units.
/** Largest boulders beside a platform or a ramp, as a share of its height there. */
const BOULDER_HEIGHT = 0.42;
/** Area on top of a platform per tuft of grass. */
const TUFT_AREA = 5; // Square units.
/** Faces steeper than this, as the vertical part of their normal, grow no moss. */
const MOSS_NORMAL = 0.6;
/** The rock is darker toward the ground, up to this height. */
const SHADED_HEIGHT = 1.4; // Units.
const GROUND_SHADE = 0.72;

type PlatformMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial[]>;

/** A point on the edge of a platform, and the direction away from it. */
type RimPoint = {
  readonly x: number;
  readonly z: number;
  readonly outX: number;
  readonly outZ: number;
};

const COLORS = {
  rock: new THREE.Color(PLATFORM_COLORS.rock),
  darkRock: new THREE.Color(PLATFORM_COLORS.darkRock),
  moss: new THREE.Color(PLATFORM_COLORS.moss),
  grass: new THREE.Color(GROUND_COLORS.grass),
  plain: new THREE.Color(GROUND_COLORS.plain),
  dirt: new THREE.Color(GROUND_COLORS.dirt),
};
/** Reused for every triangle. */
const color = new THREE.Color();

/**
 * The visible platforms and ramps: rocky outcrops with a meadow on top, and paths up to them.
 * They follow the surfaces of `Terrain`, which alone decide where the player stands. Each
 * platform has two draw calls: one for the rock and one for the ground on it.
 */
export class ArenaPlatforms {
  readonly root = new THREE.Group();

  private readonly meshes = new Map<PlatformDefinition, PlatformMesh>();

  constructor(assets: AssetLoader, terrain: Terrain) {
    const { tint, fallbackColor } = GROUNDS[ARENA_GROUND];
    const map = assets.getGroundTexture(ARENA_GROUND);
    const tuft = assets.getStillGeometry('grassTuft');
    const noise = createNoise(PLATFORM_SEED);
    for (const platform of PLATFORMS) {
      const builder = new OutcropBuilder(noise, tuft);
      for (const surface of terrain.surfaces) {
        if (surface.platform !== platform) {
          continue;
        }
        if (surface.rampDirection) {
          builder.addRamp(surface, surface.rampDirection);
        } else {
          builder.addOutcrop(surface);
        }
      }
      // Always transparent: switching it on for a fade would recompile the shader.
      const mesh: PlatformMesh = new THREE.Mesh(builder.build(), [
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: assets.getRoughness('cliffCrag'),
          transparent: true,
        }),
        new THREE.MeshStandardMaterial({
          map,
          color: map ? tint : fallbackColor,
          vertexColors: true,
          transparent: true,
        }),
      ]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.meshes.set(platform, mesh);
      this.root.add(mesh);
    }
  }

  /** Moves the opacity of a platform toward the one it has when it hides the player, or not. */
  fade(platform: PlatformDefinition, isHiding: boolean, dt: number): void {
    const opacity = isHiding ? PLATFORM_FADED_OPACITY : 1;
    for (const material of this.meshes.get(platform)?.material ?? []) {
      material.opacity +=
        (opacity - material.opacity) * (1 - Math.exp(-PLATFORM_FADE_SHARPNESS * dt));
    }
  }

  /** The texture belongs to the AssetLoader. */
  dispose(): void {
    for (const { geometry, material } of this.meshes.values()) {
      geometry.dispose();
      for (const part of material) {
        part.dispose();
      }
    }
  }
}

/** Builds one platform with its ramp. */
class OutcropBuilder {
  private readonly noise: SimplexNoise;
  private readonly tuft: THREE.BufferGeometry | null;
  private readonly rock = new Facets((center, normal) => this.rockColor(center, normal));
  private readonly grass = new Facets((center) =>
    color.lerpColors(COLORS.grass, COLORS.plain, 0.45 + 0.35 * this.bumpAt(center)),
  );
  private readonly path = new Facets((center) =>
    color.lerpColors(COLORS.dirt, COLORS.plain, 0.2 + 0.2 * this.bumpAt(center)),
  );

  /** Without a model of a tuft, there are none. */
  constructor(noise: SimplexNoise, tuft: THREE.BufferGeometry | null) {
    this.noise = noise;
    this.tuft = tuft;
  }

  /** The first group is the rock, and the second one the ground on it. */
  build(): THREE.BufferGeometry {
    const { tileSize } = GROUNDS[ARENA_GROUND];
    const soils = [this.grass.build(tileSize), this.path.build(tileSize)];
    const parts = [this.rock.build(tileSize), mergeGeometries(soils)];
    const merged = mergeGeometries(parts, true);
    for (const part of [...soils, ...parts]) {
      part.dispose();
    }
    return merged;
  }

  /** A stack of rock layers with grass on top, and boulders at its foot. */
  addOutcrop(surface: Surface): void {
    const { platform } = surface;
    const top = platform.height;
    const rim = createRim(surface);

    const edge = this.ring(rim, top, 0.08, 0);
    const overhang = this.ring(rim, top - 0.12, 0.2, 0.03);
    const fringe = overhang.map((point) =>
      point.clone().setY(top - random(GRASS_FRINGE.min, GRASS_FRINGE.max)),
    );
    this.grass.addBand(fringe, overhang, true);
    this.grass.addBand(overhang, edge, true);
    this.addMeadow(edge, new THREE.Vector3(platform.x, top, platform.z));

    this.addWalls(rim, top);
    this.addColumns(surface, rim);
    for (const point of rim) {
      if (!isBesideRamp(point, platform) && random(0, 1) < 0.6) {
        this.addBoulder(point, random(BOULDER_RADIUS.min, BOULDER_RADIUS.max), top);
      }
    }
    const tufts = Math.round((platform.width * platform.depth) / TUFT_AREA);
    for (let i = 0; i < tufts; i++) {
      this.addTuft(
        random(surface.minX + 0.3, surface.maxX - 0.3),
        top,
        random(surface.minZ + 0.3, surface.maxZ - 0.3),
      );
    }
  }

  /** A path with grass on both sides, which leads up a slope of rock. */
  addRamp(surface: Surface, direction: { readonly x: number; readonly z: number }): void {
    const { platform, minX, maxX, minZ, maxZ } = surface;
    const length = direction.x !== 0 ? maxX - minX : maxZ - minZ;
    // The middle of the end at the platform.
    const startX = direction.x > 0 ? minX : direction.x < 0 ? maxX : (minX + maxX) / 2;
    const startZ = direction.z > 0 ? minZ : direction.z < 0 ? maxZ : (minZ + maxZ) / 2;
    /** `along` leads away from the platform, and `across` to the right of who walks up. */
    const place = (along: number, across: number, y: number): THREE.Vector3 =>
      new THREE.Vector3(
        startX + direction.x * along + direction.z * across,
        y,
        startZ + direction.z * along - direction.x * across,
      );
    const levelAt = (along: number): number =>
      platform.height - Math.max(0, along) * RAMP_SLOPE;

    // From below the ground in front of the foot to inside the platform.
    const first = length + 0.5;
    const last = -0.3;
    const count = Math.ceil((first - last) / FACET_SIZE) + 1;
    const stations = Array.from({ length: count }, (_, index) => {
      const along = first + ((last - first) * index) / (count - 1);
      const level = levelAt(along);
      const surfacePoint = (across: number, sink: number): THREE.Vector3 => {
        const point = place(along, across, level - sink);
        point.y += this.bumpAt(point) * TOP_ROUGHNESS;
        return point;
      };
      const wall = (side: number): readonly THREE.Vector3[] => {
        const half = RAMP_WIDTH / 2 + random(0.06, 0.16);
        const bottom = Math.min(GROUND_HEIGHT, level) - FOUNDATION;
        return [
          surfacePoint(side * half, 0.05),
          place(along, side * (half + random(0, 0.12)), (level + bottom) / 2),
          place(along, side * (RAMP_WIDTH / 2 + random(0.2, PLATFORM_BULGE)), bottom),
        ];
      };
      const verge = RAMP_WIDTH / 2 - RAMP_VERGE + random(-0.12, 0.12);
      return {
        level,
        left: wall(-1),
        path: [surfacePoint(-verge, 0), surfacePoint(0, 0), surfacePoint(verge, 0)],
        right: wall(1),
      };
    });

    for (let i = 0; i + 1 < stations.length; i++) {
      const lower = stations[i];
      const upper = stations[i + 1];
      if (!lower || !upper) {
        continue;
      }
      this.path.addBand(lower.path, upper.path, false);
      const [lowerLeft, lowerRight] = [lower.left.slice(0, 1), lower.right.slice(0, 1)];
      const [upperLeft, upperRight] = [upper.left.slice(0, 1), upper.right.slice(0, 1)];
      this.grass.addBand(
        [...lowerLeft, ...lower.path.slice(0, 1)],
        [...upperLeft, ...upper.path.slice(0, 1)],
        false,
      );
      this.grass.addBand(
        [...lower.path.slice(2), ...lowerRight],
        [...upper.path.slice(2), ...upperRight],
        false,
      );
      const wall = upper.level < RAMP_GRASS_HEIGHT ? this.grass : this.rock;
      // Seen from the left or the right, the columns of points are the lines of the band.
      wall.addBand(upper.left, lower.left, false);
      wall.addBand(lower.right, upper.right, false);
    }

    for (const side of [-1, 1]) {
      for (let along = 0.9; along < length - 1.5; along += random(0.8, 1.6)) {
        const { x, z } = place(along, (side * RAMP_WIDTH) / 2, 0);
        const point = { x, z, outX: side * direction.z, outZ: -side * direction.x };
        const level = levelAt(along + COLUMN_RADIUS.max);
        if (level > 1 && random(0, 1) < 0.45) {
          this.addWallColumn(point, level * random(0.5, 0.95));
        } else {
          this.addBoulder(point, random(BOULDER_RADIUS.min, BOULDER_RADIUS.max), level);
        }
      }
    }
  }

  /** The layers of rock below the grass. */
  private addWalls(rim: readonly RimPoint[], top: number): void {
    const height = top - GROUND_HEIGHT;
    const layers = Math.max(1, Math.round(height / LAYER_HEIGHT));
    // Starts behind the grass.
    let upper = this.ring(rim, top - 0.14, 0.12, 0);
    for (let layer = 1; layer < layers; layer++) {
      const y = top - (height * layer) / layers;
      const lower = this.ring(rim, y, random(0.12, PLATFORM_BULGE), LAYER_UNEVENNESS);
      this.rock.addBand(lower, upper, true);
      // The next layer sticks out farther or less far, as a ledge or an overhang.
      upper = this.ring(rim, y - 0.05, random(0, PLATFORM_BULGE), LAYER_UNEVENNESS);
      this.rock.addBand(upper, lower, true);
    }
    const foot = this.ring(rim, GROUND_HEIGHT - FOUNDATION, random(0.2, PLATFORM_BULGE), 0);
    this.rock.addBand(foot, upper, true);
  }

  /** Columns of rock at the corners and in front of the walls, which break up the square shape. */
  private addColumns(surface: Surface, rim: readonly RimPoint[]): void {
    const { platform, minX, maxX, minZ, maxZ } = surface;
    const top = platform.height;
    const side = Math.min(platform.width, platform.depth);
    for (const signX of [-1, 1]) {
      for (const signZ of [-1, 1]) {
        const share = random(CORNER_COLUMN_RADIUS.min, CORNER_COLUMN_RADIUS.max);
        const radius = Math.min(MAX_COLUMN_RADIUS, side * share);
        const inset = radius - PLATFORM_BULGE * 0.9;
        this.addColumn(
          (signX < 0 ? minX : maxX) - signX * inset,
          (signZ < 0 ? minZ : maxZ) - signZ * inset,
          radius,
          top - random(0.12, 0.3 * top),
        );
      }
    }
    for (const point of rim) {
      if (!isBesideRamp(point, platform) && random(0, 1) < 0.35) {
        this.addWallColumn(point, top * random(0.35, 0.9));
      }
    }
  }

  /** Half inside the wall at this point. */
  private addWallColumn({ x, z, outX, outZ }: RimPoint, height: number): void {
    const radius = random(COLUMN_RADIUS.min, COLUMN_RADIUS.max);
    const out = PLATFORM_BULGE * 0.9 - radius;
    this.addColumn(x + outX * out, z + outZ * out, radius, height);
  }

  /** Becomes narrower toward its slanted top. */
  private addColumn(x: number, z: number, radius: number, height: number): void {
    const turn = random(0, Math.PI * 2);
    const slant = random(0.1, 0.35) * radius;
    const bends = Array.from({ length: COLUMN_SIDES }, () => random(0.82, 1));
    const ring = (y: number, width: number, tilt: number): THREE.Vector3[] =>
      bends.map((bend, index) => {
        const angle = turn + (index / COLUMN_SIDES) * Math.PI * 2;
        const reach = radius * width * bend * random(0.93, 1);
        return new THREE.Vector3(
          x + Math.cos(angle) * reach,
          y + Math.cos(angle - turn) * tilt,
          z - Math.sin(angle) * reach,
        );
      });
    const foot = ring(GROUND_HEIGHT - FOUNDATION, 1, 0);
    const middle = ring(GROUND_HEIGHT + height * random(0.4, 0.65), 0.97, slant);
    const shoulder = ring(GROUND_HEIGHT + height - slant - 0.12, 0.86, slant);
    const top = ring(GROUND_HEIGHT + height - slant, 0.66, slant);
    this.rock.addBand(foot, middle, true);
    this.rock.addBand(middle, shoulder, true);
    this.rock.addBand(shoulder, top, true);
    const center = new THREE.Vector3(x, GROUND_HEIGHT + height - slant, z);
    top.forEach((point, index) => {
      this.rock.addTriangle(point, top[(index + 1) % top.length] ?? point, center);
    });
  }

  /** Fills the edge with triangles that meet in the middle. */
  private addMeadow(edge: readonly THREE.Vector3[], middle: THREE.Vector3): void {
    let outer = edge;
    for (const share of [0.35, 0.7]) {
      const inner = outer.map((_, index) => {
        const point = (edge[index] ?? middle).clone().lerp(middle, share);
        point.y = middle.y + this.bumpAt(point) * TOP_ROUGHNESS;
        return point;
      });
      this.grass.addBand(outer, inner, true);
      outer = inner;
    }
    outer.forEach((point, index) => {
      this.grass.addTriangle(point, outer[(index + 1) % outer.length] ?? point, middle);
    });
  }

  /** Leans against the wall at this point. `wallHeight` keeps it from sticking out on top. */
  private addBoulder(
    { x, z, outX, outZ }: RimPoint,
    wantedRadius: number,
    wallHeight: number,
  ): void {
    const radius = Math.min(wantedRadius, wallHeight * BOULDER_HEIGHT);
    // The larger ones are deeper inside the wall, or the player would walk through them.
    const out = PLATFORM_BULGE - 0.85 * radius;
    const geometry = new THREE.DodecahedronGeometry(radius)
      .scale(random(0.85, 1.2), random(0.7, 0.95), random(0.85, 1.2))
      .rotateX(random(-0.4, 0.4))
      .rotateY(random(0, Math.PI * 2))
      .translate(x + outX * out, GROUND_HEIGHT + radius * 0.3, z + outZ * out);
    const position = geometry.getAttribute('position');
    const corners = Array.from({ length: position.count }, (_, index) => {
      const corner = new THREE.Vector3().fromBufferAttribute(position, index);
      // Depends on the position alone, so that corners at the same place stay together.
      return corner.addScalar(this.bumpAt(corner) * radius * 0.2);
    });
    geometry.dispose();
    for (let i = 0; i < corners.length; i += 3) {
      const [a, b, c] = corners.slice(i, i + 3);
      if (a && b && c) {
        this.rock.addTriangle(a, b, c);
      }
    }
  }

  /** Part of the rock, which has no texture either, so that it fades with the platform. */
  private addTuft(x: number, y: number, z: number): void {
    if (this.tuft) {
      const matrix = new THREE.Matrix4()
        .makeRotationY(random(0, Math.PI * 2))
        .scale(new THREE.Vector3().setScalar(random(0.6, 1.2)))
        .setPosition(x, y - 0.03, z);
      this.rock.addModel(this.tuft, matrix);
    }
  }

  /** The rim at this height, `margin` units farther out. The heights vary by `unevenness`. */
  private ring(
    rim: readonly RimPoint[],
    y: number,
    margin: number,
    unevenness: number,
  ): THREE.Vector3[] {
    return rim.map(({ x, z, outX, outZ }) => {
      const bump = this.noise.noise3d(x / BUMP_SIZE, (y * 2) / BUMP_SIZE, z / BUMP_SIZE);
      const shift = this.noise.noise3d(z / BUMP_SIZE, (y * 2) / BUMP_SIZE, x / BUMP_SIZE) * 0.15;
      const out = Math.min(PLATFORM_BULGE, margin + bump * 0.08);
      return new THREE.Vector3(
        x + outX * out - outZ * shift,
        y + bump * unevenness,
        z + outZ * out + outX * shift,
      );
    });
  }

  private rockColor(center: Readonly<THREE.Vector3>, normal: Readonly<THREE.Vector3>): THREE.Color {
    const bump = this.bumpAt(center);
    if (normal.y > MOSS_NORMAL && bump > -0.35) {
      return color.copy(COLORS.moss);
    }
    const height = THREE.MathUtils.smoothstep(center.y - GROUND_HEIGHT, 0, SHADED_HEIGHT);
    return color
      .lerpColors(COLORS.darkRock, COLORS.rock, 0.5 + 0.7 * bump)
      .multiplyScalar(THREE.MathUtils.lerp(GROUND_SHADE, 1, height));
  }

  /** Between -1 and 1. */
  private bumpAt({ x, y, z }: Readonly<THREE.Vector3>): number {
    return this.noise.noise3d(x / BUMP_SIZE, y / BUMP_SIZE, z / BUMP_SIZE);
  }
}

/** The edge of a platform without its corners, counterclockwise as seen from above. */
function createRim({ minX, maxX, minZ, maxZ }: Surface): RimPoint[] {
  const shorterSide = Math.min(maxX - minX, maxZ - minZ);
  const sides = [
    { x: minX, z: maxZ, alongX: 1, alongZ: 0, length: maxX - minX },
    { x: maxX, z: maxZ, alongX: 0, alongZ: -1, length: maxZ - minZ },
    { x: maxX, z: minZ, alongX: -1, alongZ: 0, length: maxX - minX },
    { x: minX, z: minZ, alongX: 0, alongZ: 1, length: maxZ - minZ },
  ];
  return sides.flatMap(({ x, z, alongX, alongZ, length }) => {
    const start = shorterSide * random(CORNER_CUT.min, CORNER_CUT.max);
    const end = length - shorterSide * random(CORNER_CUT.min, CORNER_CUT.max);
    const count = Math.max(1, Math.round((end - start) / FACET_SIZE));
    return Array.from({ length: count + 1 }, (_, index) => {
      const along = start + ((end - start) * index) / count;
      return { x: x + alongX * along, z: z + alongZ * along, outX: -alongZ, outZ: alongX };
    });
  });
}

/** Whether a rock at this point would lie on the ramp. */
function isBesideRamp(
  { x, z, outX, outZ }: RimPoint,
  { ramp, x: middleX, z: middleZ }: PlatformDefinition,
): boolean {
  const direction = ramp && RAMP_DIRECTIONS[ramp];
  if (!direction || direction.x !== outX || direction.z !== outZ) {
    return false;
  }
  const across = outX !== 0 ? z - middleZ : x - middleX;
  return Math.abs(across) < RAMP_WIDTH / 2 + COLUMN_RADIUS.max;
}

/** Continues the sequence that `createNoise` has seeded. */
function random(min: number, max: number): number {
  return min + THREE.MathUtils.seededRandom() * (max - min);
}
