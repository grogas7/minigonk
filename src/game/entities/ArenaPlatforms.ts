import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AssetLoader } from '../core/AssetLoader';
import {
  GROUND_HEIGHT,
  PLATFORM_EDGE_COLOR,
  PLATFORM_EDGE_WIDTH,
  PLATFORM_FADE_SHARPNESS,
  PLATFORM_FADED_OPACITY,
  PLATFORM_POST_WIDTH,
  PLATFORM_SHADOW_MARGIN,
  PLATFORM_SHADOW_OPACITY,
  PLATFORM_TEXTURE,
  PLATFORM_THICKNESS,
  PLATFORM_TILE_SIZE,
  PLATFORMS,
  RAMP_COLOR,
} from '../data/arena';
import type { PlatformDefinition } from '../data/arena';
import type { Surface, Terrain } from './Terrain';

/** Above the grid, to avoid z-fighting with it. */
const SHADOW_HEIGHT = 0.02;
/** How far the edges stand out from the faces they frame. */
const EDGE_RELIEF = 0.03;

type PlatformMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

/** The visible platforms and ramps, with one draw call each and one for all shadows. */
export class ArenaPlatforms {
  readonly root = new THREE.Group();

  private readonly meshes = new Map<PlatformDefinition, PlatformMesh>();
  private readonly shadow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(assets: AssetLoader, terrain: Terrain) {
    const map = assets.getGroundTexture(PLATFORM_TEXTURE);
    for (const platform of PLATFORMS) {
      const surfaces = terrain.surfaces.filter((surface) => surface.platform === platform);
      const mesh = new THREE.Mesh(
        merge(surfaces.flatMap((surface) => createParts(surface))),
        // Always transparent: switching it on for a fade would recompile the shader.
        new THREE.MeshStandardMaterial({ map, vertexColors: true, transparent: true }),
      );
      this.meshes.set(platform, mesh);
      this.root.add(mesh);
    }
    this.shadow = new THREE.Mesh(
      merge(terrain.surfaces.map(createShadow)),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: PLATFORM_SHADOW_OPACITY,
        depthWrite: false,
      }),
    );
    // Before the platforms, which are sorted among the transparent objects too.
    this.shadow.renderOrder = -1;
    this.root.add(this.shadow);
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
    for (const { geometry, material } of [...this.meshes.values(), this.shadow]) {
      geometry.dispose();
      material.dispose();
    }
  }
}

function createParts(surface: Surface): THREE.BufferGeometry[] {
  return surface.rampDirection ? createRamp(surface) : createPlatform(surface);
}

/** A slab on four posts, so that enemies underneath stay visible. */
function createPlatform({ platform, minX, maxX, minZ, maxZ }: Surface): THREE.BufferGeometry[] {
  const { height, color } = platform;
  const bottom = height - PLATFORM_THICKNESS;
  const parts = [paint(createBox(minX, maxX, bottom, height, minZ, maxZ), color)];
  for (const x of [minX, maxX - PLATFORM_POST_WIDTH]) {
    for (const z of [minZ, maxZ - PLATFORM_POST_WIDTH]) {
      parts.push(
        paint(
          createBox(
            x,
            x + PLATFORM_POST_WIDTH,
            GROUND_HEIGHT,
            bottom,
            z,
            z + PLATFORM_POST_WIDTH,
          ),
          color,
        ),
      );
    }
  }
  const low = bottom - EDGE_RELIEF;
  const high = height + EDGE_RELIEF;
  const outer = EDGE_RELIEF;
  const inner = PLATFORM_EDGE_WIDTH;
  for (const [x1, x2, z1, z2] of [
    [minX - outer, maxX + outer, minZ - outer, minZ + inner],
    [minX - outer, maxX + outer, maxZ - inner, maxZ + outer],
    [minX - outer, minX + inner, minZ + inner, maxZ - inner],
    [maxX - inner, maxX + outer, minZ + inner, maxZ - inner],
  ] as const) {
    parts.push(paint(createBox(x1, x2, low, high, z1, z2), PLATFORM_EDGE_COLOR));
  }
  return parts;
}

/** A solid wedge with an edge on both sides. */
function createRamp(surface: Surface): THREE.BufferGeometry[] {
  const { platform, rampDirection, minX, maxX, minZ, maxZ } = surface;
  const isAlongX = rampDirection?.x !== 0;
  const wedge = (x1: number, x2: number, z1: number, z2: number, relief: number, color: number) =>
    paint(slope(createBox(x1, x2, GROUND_HEIGHT, platform.height, z1, z2), surface, relief), color);
  const edges = isAlongX
    ? ([
        [minX, maxX, minZ - EDGE_RELIEF, minZ + PLATFORM_EDGE_WIDTH],
        [minX, maxX, maxZ - PLATFORM_EDGE_WIDTH, maxZ + EDGE_RELIEF],
      ] as const)
    : ([
        [minX - EDGE_RELIEF, minX + PLATFORM_EDGE_WIDTH, minZ, maxZ],
        [maxX - PLATFORM_EDGE_WIDTH, maxX + EDGE_RELIEF, minZ, maxZ],
      ] as const);
  return [
    wedge(minX, maxX, minZ, maxZ, 0, RAMP_COLOR),
    ...edges.map(([x1, x2, z1, z2]) => wedge(x1, x2, z1, z2, EDGE_RELIEF, PLATFORM_EDGE_COLOR)),
  ];
}

function createBox(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
): THREE.BufferGeometry {
  return new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ).translate(
    (minX + maxX) / 2,
    (minY + maxY) / 2,
    (minZ + maxZ) / 2,
  );
}

/** Lowers the upper corners of a box at the foot of the ramp. */
function slope(
  box: THREE.BufferGeometry,
  { platform, rampDirection, minX, maxX, minZ, maxZ }: Surface,
  relief: number,
): THREE.BufferGeometry {
  if (!rampDirection) {
    return box;
  }
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const position = box.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < platform.height) {
      continue;
    }
    const towardFoot =
      (position.getX(i) - centerX) * rampDirection.x +
      (position.getZ(i) - centerZ) * rampDirection.z;
    position.setY(i, (towardFoot > 0 ? GROUND_HEIGHT : platform.height) + relief);
  }
  box.computeVertexNormals();
  return box;
}

/** Colors the whole part, and lays the texture over it in world units. */
function paint(geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const color = new THREE.Color(hex);
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    color.toArray(colors, i * 3);
    const isFlat = Math.abs(normal.getY(i)) > 0.5;
    const facesX = Math.abs(normal.getX(i)) > 0.5;
    uv.setXY(
      i,
      (!isFlat && facesX ? position.getZ(i) : position.getX(i)) / PLATFORM_TILE_SIZE,
      (isFlat ? position.getZ(i) : position.getY(i)) / PLATFORM_TILE_SIZE,
    );
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function createShadow({ rampDirection, minX, maxX, minZ, maxZ }: Surface): THREE.BufferGeometry {
  const margin = PLATFORM_SHADOW_MARGIN;
  // Shifted away from the platform, whose own shadow already reaches this far.
  const shiftX = (rampDirection?.x ?? 0) * margin;
  const shiftZ = (rampDirection?.z ?? 0) * margin;
  const extraX = shiftX === 0 ? margin * 2 : 0;
  const extraZ = shiftZ === 0 ? margin * 2 : 0;
  return new THREE.PlaneGeometry(maxX - minX + extraX, maxZ - minZ + extraZ)
    .rotateX(-Math.PI / 2)
    .translate((minX + maxX) / 2 + shiftX, SHADOW_HEIGHT, (minZ + maxZ) / 2 + shiftZ);
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const part of parts) {
    part.dispose();
  }
  return merged;
}
