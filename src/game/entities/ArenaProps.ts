import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { Terrain } from '../core/Terrain';
import { PROP_CUTAWAY, PROPS } from '../data/arena';
import type { Cutaway } from './Cutaway';
import { placeProps } from './placeProps';
import { createPropInstances, PropShape } from './PropInstances';

/** A circle on the ground that nobody can enter. */
export type Obstacle = { readonly x: number; readonly z: number; readonly radius: number };

/** The trees, rocks and plants of the arena, with one draw call per type of prop. */
export class ArenaProps {
  readonly root = new THREE.Group();
  readonly obstacles: readonly Obstacle[];

  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly shapes: PropShape[] = [];

  constructor(assets: AssetLoader, terrain: Terrain, cutaway: Cutaway) {
    const obstacles: Obstacle[] = [];
    for (const [id, placements] of placeProps(terrain)) {
      const { color, topColor, collisionRadius, isTall } = PROPS[id];
      const shape = new PropShape(assets, id, color, topColor);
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
