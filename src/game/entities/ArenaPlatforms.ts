import * as THREE from 'three';
import type { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AssetLoader } from '../core/AssetLoader';
import { createNoise } from '../core/createNoise';
import { levelAt } from '../core/Terrain';
import type { Surface, Terrain } from '../core/Terrain';
import {
  GROUND_HEIGHT,
  GROUNDS,
  PLATFORM_COLORS,
  PLATFORM_FADE_SHARPNESS,
  PLATFORM_FADED_OPACITY,
  PLATFORM_PILLAR_RADIUS,
  PLATFORM_ROUGHNESS,
  PLATFORM_SEED,
  PLATFORM_TEXTURE,
  PLATFORM_THICKNESS,
  PLATFORMS,
} from '../data/arena';
import type { PlatformDefinition } from '../data/arena';

/** Length of the triangles' sides. Large ones look hewn, like the models of the rocks. */
const FACET_SIZE = 0.55; // Units.
/** How far the corners of the triangles on top are moved. */
const GRID_JITTER = 0.17; // Units.
/** Units from one bump to the next, roughly. */
const BUMP_SIZE = 1.1;
/** Bumps on the surfaces that the player walks on. Low, because the feet ignore them. */
const TOP_ROUGHNESS = 0.04; // Units.
/** How deep ramps and pillars reach into the ground, which is not quite level. */
const FOUNDATION = 0.3; // Units.
/** How much the lower end of a ramp widens. */
const RAMP_TALUS = 0.3; // Units.
const PILLAR_SIDES = 7;
const PILLAR_ROWS = 6;
/** Extra radius of a pillar at its ends, as a share of its radius in the middle. */
const PILLAR_TOP_FLARE = 1.1;
const PILLAR_FOOT_FLARE = 0.4;

type PlatformMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

const COLORS = {
  grass: new THREE.Color(PLATFORM_COLORS.grass),
  moss: new THREE.Color(PLATFORM_COLORS.moss),
  rock: new THREE.Color(PLATFORM_COLORS.rock),
  darkRock: new THREE.Color(PLATFORM_COLORS.darkRock),
  path: new THREE.Color(PLATFORM_COLORS.path),
};
/** Reused for every triangle. */
const color = new THREE.Color();

/**
 * The visible platforms and ramps: rock arches with grass on top, and rocky slopes. The rocks
 * follow the surfaces of `Terrain`, which alone decide where the player stands. Each platform
 * has one draw call.
 */
export class ArenaPlatforms {
  readonly root = new THREE.Group();

  private readonly meshes = new Map<PlatformDefinition, PlatformMesh>();

  constructor(assets: AssetLoader, terrain: Terrain) {
    const map = assets.getGroundTexture(PLATFORM_TEXTURE);
    const noise = createNoise(PLATFORM_SEED);
    for (const platform of PLATFORMS) {
      const parts = terrain.surfaces
        .filter((surface) => surface.platform === platform)
        .flatMap((surface) =>
          surface.rampDirection ? [createRamp(surface, noise)] : createArch(surface, noise),
        );
      const mesh = new THREE.Mesh(
        merge(parts),
        // Always transparent: switching it on for a fade would recompile the shader.
        new THREE.MeshStandardMaterial({ map, vertexColors: true, transparent: true }),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.meshes.set(platform, mesh);
      this.root.add(mesh);
    }
  }

  /** Moves the opacity of a platform toward the one it has when it hides the player, or not. */
  fade(platform: PlatformDefinition, isHiding: boolean, dt: number): void {
    const material = this.meshes.get(platform)?.material;
    if (material) {
      const opacity = isHiding ? PLATFORM_FADED_OPACITY : 1;
      material.opacity +=
        (opacity - material.opacity) * (1 - Math.exp(-PLATFORM_FADE_SHARPNESS * dt));
    }
  }

  /** The texture belongs to the AssetLoader. */
  dispose(): void {
    for (const { geometry, material } of this.meshes.values()) {
      geometry.dispose();
      material.dispose();
    }
  }
}

/** A slab of rock on four pillars, because enemies walk underneath and must stay visible. */
function createArch(surface: Surface, noise: SimplexNoise): THREE.BufferGeometry[] {
  const { platform, minX, maxX, minZ, maxZ } = surface;
  const radius = Math.min(platform.width, platform.depth) * PLATFORM_PILLAR_RADIUS;
  const inset = radius * 1.2;
  const pillars = [minX + inset, maxX - inset].flatMap((x) =>
    [minZ + inset, maxZ - inset].map((z) => createPillar(x, z, radius, platform.height, noise)),
  );
  return [createSlab(surface, noise), ...pillars].map((part) =>
    finish(part, noise, ({ y }, normalY, bump) => {
      if (normalY > 0.6 && y > platform.height - PLATFORM_THICKNESS / 2) {
        return bump > 0
          ? color.lerpColors(COLORS.grass, COLORS.rock, bump * 0.7)
          : color.lerpColors(COLORS.grass, COLORS.moss, -bump * 1.4);
      }
      return color.lerpColors(COLORS.darkRock, COLORS.rock, bump * 0.7 + 0.5);
    }),
  );
}

function createSlab(surface: Surface, noise: SimplexNoise): THREE.BufferGeometry {
  const { platform, minX, maxX, minZ, maxZ } = surface;
  const top = platform.height;
  const bottom = top - PLATFORM_THICKNESS;
  return displace(createGrid(surface, bottom, top, 2), (point) => {
    const bump = bumpAt(noise, point);
    const share = (point.y - bottom) / PLATFORM_THICKNESS;
    const sideX = sideOf(point.x, minX, maxX);
    const sideZ = sideOf(point.z, minZ, maxZ);
    if (sideX === 0 && sideZ === 0) {
      // Breaks up the squares of the grid.
      const angle = noise.noise(point.x * 9, point.z * 9) * Math.PI;
      point.x += Math.cos(angle) * GRID_JITTER;
      point.z += Math.sin(angle) * GRID_JITTER;
    }
    // The middle of the edge sticks out the most, and the corners not at all.
    const relief =
      sideX !== 0 && sideZ !== 0
        ? -PLATFORM_ROUGHNESS * 0.4
        : PLATFORM_ROUGHNESS * (0.55 + 0.45 * bump) * (1 - 0.6 * Math.abs(share - 0.5) * 2);
    point.x += sideX * relief;
    point.z += sideZ * relief;
    point.y += bump * (share === 1 ? TOP_ROUGHNESS : PLATFORM_ROUGHNESS * 0.4);
  });
}

/** Widens toward both ends, so that neighbors form an arch below the slab. */
function createPillar(
  x: number,
  z: number,
  radius: number,
  height: number,
  noise: SimplexNoise,
): THREE.BufferGeometry {
  const top = height - PLATFORM_THICKNESS / 2;
  const bottom = GROUND_HEIGHT - FOUNDATION;
  const cylinder = new THREE.CylinderGeometry(
    radius,
    radius,
    top - bottom,
    PILLAR_SIDES,
    PILLAR_ROWS,
    true,
  ).translate(x, (top + bottom) / 2, z);
  return displace(cylinder, (point) => {
    const fromMiddle = ((point.y - bottom) / (top - bottom)) * 2 - 1;
    const flare = fromMiddle > 0 ? PILLAR_TOP_FLARE : PILLAR_FOOT_FLARE;
    const width = 1 + flare * Math.abs(fromMiddle) ** 2.5 + 0.25 * bumpAt(noise, point);
    point.x = x + (point.x - x) * width;
    point.z = z + (point.z - z) * width;
  });
}

/** A solid slope that widens toward the ground. */
function createRamp(surface: Surface, noise: SimplexNoise): THREE.BufferGeometry {
  const { platform, minX, maxX, minZ, maxZ, rampDirection } = surface;
  const isAlongX = rampDirection?.x !== 0;
  const grid = createGrid(surface, 0, 1, Math.ceil(platform.height / FACET_SIZE / 1.5));
  const ramp = displace(grid, (point) => {
    // Y goes from the ground to the slope here, whatever the height of the slope is.
    const share = point.y;
    const level = levelAt(surface, point.x, point.z);
    const bottom = GROUND_HEIGHT - FOUNDATION;
    point.y = bottom + (level - bottom) * share;
    const bump = bumpAt(noise, point);
    // Only the sides: the ends belong to the platform and to the ground.
    const side = isAlongX ? sideOf(point.z, minZ, maxZ) : sideOf(point.x, minX, maxX);
    const relief =
      (PLATFORM_ROUGHNESS * (0.4 + 0.6 * bump) + RAMP_TALUS * (1 - share)) *
      Math.min(1, (level - GROUND_HEIGHT) / 1.5);
    if (isAlongX) {
      point.z += side * relief;
    } else {
      point.x += side * relief;
    }
    point.y += share === 1 ? bump * TOP_ROUGHNESS : 0;
  });
  return finish(ramp, noise, (_point, normalY, bump) => {
    return normalY > 0.6
      ? color.lerpColors(COLORS.path, COLORS.rock, Math.max(0, bump))
      : color.lerpColors(COLORS.darkRock, COLORS.rock, bump * 0.7 + 0.5);
  });
}

/** A box over the surface, divided into squares of about `FACET_SIZE`. */
function createGrid(
  { minX, maxX, minZ, maxZ }: Surface,
  bottom: number,
  top: number,
  rows: number,
): THREE.BufferGeometry {
  return new THREE.BoxGeometry(
    maxX - minX,
    top - bottom,
    maxZ - minZ,
    Math.ceil((maxX - minX) / FACET_SIZE),
    rows,
    Math.ceil((maxZ - minZ) / FACET_SIZE),
  ).translate((minX + maxX) / 2, (bottom + top) / 2, (minZ + maxZ) / 2);
}

/**
 * Moves every vertex. `move` may only depend on the position: the faces have vertices of
 * their own along common edges, and gaps would open between them otherwise.
 */
function displace(
  geometry: THREE.BufferGeometry,
  move: (point: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    move(point.fromBufferAttribute(position, i));
    position.setXYZ(i, point.x, point.y, point.z);
  }
  return geometry;
}

/** Gives every triangle a flat shade, a single color and the texture in world units. */
function finish(
  source: THREE.BufferGeometry,
  noise: SimplexNoise,
  colorOf: (center: Readonly<THREE.Vector3>, normalY: number, bump: number) => THREE.Color,
): THREE.BufferGeometry {
  // Without shared vertices, every triangle has its own normal.
  const geometry = source.toNonIndexed();
  source.dispose();
  geometry.computeVertexNormals();
  const { tileSize } = GROUNDS[PLATFORM_TEXTURE];
  const position = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const colors = new Float32Array(position.count * 3);
  const center = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let first = 0; first < position.count; first += 3) {
    center.set(0, 0, 0);
    for (let i = first; i < first + 3; i++) {
      center.add(corner.fromBufferAttribute(position, i));
    }
    center.divideScalar(3);
    normal.fromBufferAttribute(normals, first);
    const shade = colorOf(center, normal.y, bumpAt(noise, center));
    const isFlat = Math.abs(normal.y) > 0.6;
    const facesX = Math.abs(normal.x) > Math.abs(normal.z);
    for (let i = first; i < first + 3; i++) {
      corner.fromBufferAttribute(position, i);
      uv.setXY(
        i,
        (!isFlat && facesX ? corner.z : corner.x) / tileSize,
        (isFlat ? corner.z : corner.y) / tileSize,
      );
      shade.toArray(colors, i * 3);
    }
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Between -1 and 1. */
function bumpAt(noise: SimplexNoise, { x, y, z }: Readonly<THREE.Vector3>): number {
  return noise.noise3d(x / BUMP_SIZE, y / BUMP_SIZE, z / BUMP_SIZE);
}

/** -1 or 1 at the lower or upper limit, 0 in between. */
function sideOf(value: number, min: number, max: number): number {
  // The vertices went through 32 bits, which the limits have not.
  const tolerance = 0.001;
  return value < min + tolerance ? -1 : value > max - tolerance ? 1 : 0;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const part of parts) {
    part.dispose();
  }
  return merged;
}
