import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { distanceToRect } from '../core/Terrain';
import type { Terrain } from '../core/Terrain';
import {
  ARENA_SIZE,
  PROP_CUTAWAY,
  PROP_GAP,
  PROP_SEED,
  PROP_SPAWN_CLEARANCE,
  PROPS,
} from '../data/arena';
import type { PropDefinition } from '../data/arena';
import { PLAYER_START } from '../data/player';
import type { Cutaway } from './Cutaway';
import { createPropInstances, PropShape } from './PropInstances';
import type { PropPlacement } from './PropInstances';

/** Props that find no free place after this many tries are left out. */
const MAX_PLACEMENT_TRIES = 100;
/** Sunk into the ground, which is not quite even below the prop. */
const SINK = 0.05; // Units.

/** A circle on the ground that nobody can enter. */
export type Obstacle = { readonly x: number; readonly z: number; readonly radius: number };

type Placement = PropPlacement & { readonly footprint: number; readonly isBlocking: boolean };

/** The decoration of the arena, with one draw call per type of prop. */
export class ArenaProps {
  readonly root = new THREE.Group();
  readonly obstacles: readonly Obstacle[];

  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly shapes: PropShape[] = [];

  constructor(assets: AssetLoader, terrain: Terrain, cutaway: Cutaway) {
    const obstacles: Obstacle[] = [];
    for (const [definition, placements] of placeProps(terrain)) {
      const { model, color, collisionRadius, isTall } = definition;
      const shape = new PropShape(assets, model, color);
      if (isTall) {
        cutaway.applyToProp(shape.material, PROP_CUTAWAY);
      }
      const mesh = createPropInstances(shape, placements);
      this.shapes.push(shape);
      this.meshes.push(mesh);
      this.root.add(mesh);
      if (collisionRadius !== undefined) {
        for (const { x, z, scale } of placements) {
          obstacles.push({ x, z, radius: collisionRadius * scale });
        }
      }
    }
    this.obstacles = obstacles;
  }

  dispose(): void {
    for (const disposable of [...this.meshes, ...this.shapes]) {
      disposable.dispose();
    }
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
    const isBlocking = definition.collisionRadius !== undefined;
    // Not simply the footprint, which is the size of the crown for a tree.
    const baseRadius =
      definition.baseRadius ?? definition.collisionRadius ?? definition.footprint;
    for (let i = 0; i < definition.count; i++) {
      for (let attempt = 0; attempt < MAX_PLACEMENT_TRIES; attempt++) {
        const scale = random(definition.minScale, definition.maxScale);
        const footprint = definition.footprint * scale;
        const limit = ARENA_SIZE / 2 - footprint - (isBlocking ? PROP_GAP : 0);
        const x = random(-limit, limit);
        const z = random(-limit, limit);
        const yaw = random(0, Math.PI * 2);
        const y = terrain.getLowestHeightAround(x, z, baseRadius * scale) - SINK;
        const placement = { x, y, z, yaw, scale, footprint, isBlocking };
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
  { x, z, footprint, isBlocking }: Placement,
  { minCenterDistance = 0 }: PropDefinition,
  others: readonly Placement[],
  terrain: Terrain,
): boolean {
  const clearance = isBlocking ? PROP_SPAWN_CLEARANCE : 0;
  const gap = isBlocking ? PROP_GAP : 0;
  return (
    Math.hypot(x, z) >= minCenterDistance &&
    Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) >= clearance + footprint &&
    terrain.surfaces.every((surface) => distanceToRect(surface, x, z) >= footprint + gap) &&
    others.every(
      (other) =>
        Math.hypot(x - other.x, z - other.z) >=
        footprint + other.footprint + (other.isBlocking ? gap : 0),
    )
  );
}
