import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AssetLoader } from '../core/AssetLoader';
import type { Layout } from '../core/createLayout';
import { createNoise } from '../core/createNoise';
import type { HeightField } from '../core/HeightField';
import type { Terrain } from '../core/Terrain';
import {
  GROUND_HEIGHT,
  GROUND_HEIGHT_TINT,
  GROUND_PATCH_SIZE,
  GROUND_PATCH_TINT,
  GROUND_RADIUS,
  GROUND_SLOPE_TINT,
  GROUNDS,
  TERRAIN_FLAT_MARGIN,
} from '../data/arena';
import { rockOnSlopes } from './rockOnSlopes';

/** The hilly ground of the arena, and the flat ground around it that ends in the fog. */
export class ArenaGround {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

  constructor(assets: AssetLoader, terrain: Terrain, layout: Layout) {
    const { ground, groundTint } = layout.scenery;
    const { tint, fallbackColor } = GROUNDS[ground];
    const map = assets.getGroundTexture(ground);
    const parts = [createHills(terrain.hills), createSurroundings(terrain.hills.size / 2)];
    this.mesh = new THREE.Mesh(
      paint(mergeGeometries(parts), terrain.hills.size / 2, layout),
      new THREE.MeshStandardMaterial({
        map,
        color: map ? (groundTint ?? tint) : fallbackColor,
        vertexColors: true,
      }),
    );
    for (const part of parts) {
      part.dispose();
    }
    this.mesh.position.y = GROUND_HEIGHT;
    this.mesh.receiveShadow = true;
    // Of the cliffs. The ground on the lit side stays out of the shadow map, see `shadowSide`.
    this.mesh.castShadow = true;
    rockOnSlopes(this.mesh.material, assets.getGroundTexture('rock'), layout.scenery.rock);
  }

  /** The texture belongs to the AssetLoader and stays loaded. */
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function createHills(hills: HeightField): THREE.BufferGeometry {
  const { size, segments } = hills;
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    position.setY(i, hills.at(position.getX(i), position.getZ(i)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A large disc with a square hole for the hills. */
function createSurroundings(halfHole: number): THREE.BufferGeometry {
  const shape = new THREE.Shape().absarc(0, 0, GROUND_RADIUS, 0, Math.PI * 2);
  shape.holes.push(
    new THREE.Path([
      new THREE.Vector2(-halfHole, -halfHole),
      new THREE.Vector2(-halfHole, halfHole),
      new THREE.Vector2(halfHole, halfHole),
      new THREE.Vector2(halfHole, -halfHole),
    ]),
  );
  return new THREE.ShapeGeometry(shape, 24).rotateX(-Math.PI / 2);
}

/** Lays the texture over the ground, and colors it by its height and in random patches. */
function paint(
  geometry: THREE.BufferGeometry,
  halfHills: number,
  { seed, scenery: { ground, groundColors, hills } }: Layout,
): THREE.BufferGeometry {
  const { tileSize } = GROUNDS[ground];
  const noise = createNoise(seed + 1);
  const low = new THREE.Color(groundColors.low);
  const plain = new THREE.Color(groundColors.plain);
  const high = new THREE.Color(groundColors.high);
  const color = new THREE.Color();
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    // Repeated by the coordinates instead of the texture, which is shared.
    uv.setXY(i, x / tileSize, -z / tileSize);
    const edgeDistance = halfHills - Math.max(Math.abs(x), Math.abs(z));
    const patch =
      noise.noise(x / GROUND_PATCH_SIZE, z / GROUND_PATCH_SIZE) * 0.7 +
      noise.noise((x * 3) / GROUND_PATCH_SIZE, (z * 3) / GROUND_PATCH_SIZE) * 0.3;
    const { strength, max } = GROUND_HEIGHT_TINT;
    const slope = Math.min(1, 1 / Math.max(0.5, normal.getY(i)) - 1);
    // The hills level out toward the edge by themselves, but the patches do not.
    const dryness =
      Math.min(max, (position.getY(i) / hills.height) * strength) +
      slope * GROUND_SLOPE_TINT +
      patch * GROUND_PATCH_TINT * THREE.MathUtils.smoothstep(edgeDistance, 0, TERRAIN_FLAT_MARGIN);
    color.copy(plain).lerp(dryness > 0 ? high : low, Math.min(1, Math.abs(dryness)));
    color.toArray(colors, i * 3);
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
