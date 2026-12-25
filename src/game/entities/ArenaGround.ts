import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AssetLoader } from '../core/AssetLoader';
import {
  ARENA_GROUND,
  GROUND_HEIGHT,
  GROUND_PATCH_COLORS,
  GROUND_PATCH_SIZE,
  GROUND_RADIUS,
  GROUNDS,
  TERRAIN_FLAT_MARGIN,
  TERRAIN_SEED,
} from '../data/arena';
import { createNoise } from './createNoise';
import type { HeightField } from './HeightField';
import type { Terrain } from './Terrain';

/** The hilly ground of the arena, and the flat ground around it that ends in the fog. */
export class ArenaGround {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

  constructor(assets: AssetLoader, terrain: Terrain) {
    const { tint, fallbackColor } = GROUNDS[ARENA_GROUND];
    const map = assets.getGroundTexture(ARENA_GROUND);
    const parts = [createHills(terrain.hills), createSurroundings(terrain.hills.size / 2)];
    this.mesh = new THREE.Mesh(
      paint(mergeGeometries(parts), terrain.hills.size / 2),
      new THREE.MeshStandardMaterial({
        map,
        color: map ? tint : fallbackColor,
        vertexColors: true,
      }),
    );
    for (const part of parts) {
      part.dispose();
    }
    this.mesh.position.y = GROUND_HEIGHT;
    this.mesh.receiveShadow = true;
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

/** Lays the texture over the ground, and colors it in patches that fade out toward its edge. */
function paint(geometry: THREE.BufferGeometry, halfHills: number): THREE.BufferGeometry {
  const { tileSize } = GROUNDS[ARENA_GROUND];
  const noise = createNoise(TERRAIN_SEED + 1);
  const lush = new THREE.Color(GROUND_PATCH_COLORS.lush);
  const plain = new THREE.Color(GROUND_PATCH_COLORS.plain);
  const dry = new THREE.Color(GROUND_PATCH_COLORS.dry);
  const color = new THREE.Color();
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    // Repeated by the coordinates instead of the texture, which is shared.
    uv.setXY(i, x / tileSize, -z / tileSize);
    const edgeDistance = halfHills - Math.max(Math.abs(x), Math.abs(z));
    const patch =
      (noise.noise(x / GROUND_PATCH_SIZE, z / GROUND_PATCH_SIZE) * 0.75 +
        noise.noise((x * 3) / GROUND_PATCH_SIZE, (z * 3) / GROUND_PATCH_SIZE) * 0.35) *
      THREE.MathUtils.smoothstep(edgeDistance, 0, TERRAIN_FLAT_MARGIN);
    color.copy(plain).lerp(patch > 0 ? lush : dry, Math.min(1, Math.abs(patch) * 1.4));
    color.toArray(colors, i * 3);
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
