import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import {
  ARENA_SIZE,
  PROP_GAP,
  PROP_SEED,
  PROP_SPAWN_CLEARANCE,
  PROPS,
} from '../data/arena';
import type { PropDefinition } from '../data/arena';
import { MODELS } from '../data/models';
import { PLAYER_START } from '../data/player';
import { distanceToRect } from './Terrain';
import type { Terrain } from './Terrain';

/** Props that find no free place after this many tries are left out. */
const MAX_PLACEMENT_TRIES = 100;
/** Width of the primitive shape relative to its height. */
const FALLBACK_WIDTH = 0.4;

/** A circle on the ground that nobody can enter. */
export type Obstacle = { readonly x: number; readonly z: number; readonly radius: number };

type Placement = {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
  readonly footprint: number;
};

/** The decoration of the arena, with one draw call per type of prop. */
export class ArenaProps {
  readonly root = new THREE.Group();
  readonly obstacles: readonly Obstacle[];

  private readonly meshes: THREE.InstancedMesh[] = [];
  /** The geometries of the models belong to the AssetLoader. */
  private readonly ownGeometries: THREE.BufferGeometry[] = [];

  constructor(assets: AssetLoader, terrain: Terrain) {
    const obstacles: Obstacle[] = [];
    for (const [definition, placements] of placeProps(terrain)) {
      this.addMesh(definition, placements, assets);
      const { collisionRadius } = definition;
      if (collisionRadius !== undefined) {
        for (const { x, z, scale } of placements) {
          obstacles.push({ x, z, radius: collisionRadius * scale });
        }
      }
    }
    this.obstacles = obstacles;
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.dispose();
      for (const material of [mesh.material].flat()) {
        material.dispose();
      }
    }
    for (const geometry of this.ownGeometries) {
      geometry.dispose();
    }
  }

  private addMesh(
    definition: PropDefinition,
    placements: readonly Placement[],
    assets: AssetLoader,
  ): void {
    const { model, color } = definition;
    const geometry = assets.getStillGeometry(model);
    const material = geometry
      ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: assets.getRoughness(model) })
      : new THREE.MeshStandardMaterial({ color });
    const mesh = new THREE.InstancedMesh(
      geometry ?? this.createFallback(MODELS[model].size),
      material,
      placements.length,
    );
    const dummy = new THREE.Object3D();
    placements.forEach(({ x, z, yaw, scale }, index) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.y = yaw;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    this.meshes.push(mesh);
    this.root.add(mesh);
  }

  private createFallback(height: number): THREE.BufferGeometry {
    const width = height * FALLBACK_WIDTH;
    const geometry = new THREE.BoxGeometry(width, height, width).translate(0, height / 2, 0);
    this.ownGeometries.push(geometry);
    return geometry;
  }
}

function placeProps(terrain: Terrain): Map<PropDefinition, Placement[]> {
  // Seeds the generator; the calls without an argument continue its sequence.
  THREE.MathUtils.seededRandom(PROP_SEED);
  const random = (min: number, max: number): number =>
    min + THREE.MathUtils.seededRandom() * (max - min);

  const all: Placement[] = [];
  const result = new Map<PropDefinition, Placement[]>();
  for (const definition of PROPS) {
    const placements: Placement[] = [];
    result.set(definition, placements);
    for (let i = 0; i < definition.count; i++) {
      for (let attempt = 0; attempt < MAX_PLACEMENT_TRIES; attempt++) {
        const scale = random(definition.minScale, definition.maxScale);
        const footprint = definition.footprint * scale;
        const limit = ARENA_SIZE / 2 - PROP_GAP - footprint;
        const x = random(-limit, limit);
        const z = random(-limit, limit);
        const yaw = random(0, Math.PI * 2);
        const placement = { x, z, yaw, scale, footprint };
        if (isFree(placement, definition, all, terrain)) {
          all.push(placement);
          placements.push(placement);
          break;
        }
      }
    }
  }
  return result;
}

function isFree(
  { x, z, footprint }: Placement,
  { minCenterDistance = 0 }: PropDefinition,
  others: readonly Placement[],
  terrain: Terrain,
): boolean {
  return (
    Math.hypot(x, z) >= minCenterDistance &&
    Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) >= PROP_SPAWN_CLEARANCE + footprint &&
    terrain.surfaces.every(
      (surface) => distanceToRect(surface, x, z) >= footprint + PROP_GAP,
    ) &&
    others.every(
      (other) => Math.hypot(x - other.x, z - other.z) >= footprint + other.footprint + PROP_GAP,
    )
  );
}
