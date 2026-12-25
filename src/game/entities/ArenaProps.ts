import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { Layout } from '../core/createLayout';
import type { Terrain } from '../core/Terrain';
import { PROP_CUTAWAY, PROPS } from '../data/arena';
import { PROP_LOD } from '../data/graphics';
import type { Cutaway } from './Cutaway';
import { dissolveInDistance } from './dissolve';
import { LodInstances } from './LodInstances';
import { placeCliffRocks } from './placeCliffRocks';
import { placeProps } from './placeProps';
import { PropShape } from './PropInstances';
import { simplifyShape } from './simplifyShape';

/** Steps in the outline of a prop in the distance: enough to tell a trunk from a crown. */
const TALL_LAYERS = 7;
const LOW_LAYERS = 2;

/** A circle on the ground that nobody can enter. */
export type Obstacle = { readonly x: number; readonly z: number; readonly radius: number };

/** The trees, rocks and plants of the arena, with two draw calls per type of prop. */
export class ArenaProps {
  readonly root = new THREE.Group();
  readonly obstacles: readonly Obstacle[];

  private readonly instances: LodInstances[] = [];
  private readonly disposables: { dispose(): void }[] = [];

  constructor(assets: AssetLoader, terrain: Terrain, layout: Layout, cutaway: Cutaway) {
    const { rock } = layout.scenery;
    const obstacles: Obstacle[] = [];
    const all = [...placeProps(terrain, layout), ...placeCliffRocks(terrain, layout)];
    for (const [id, placements] of all) {
      const { model, color, isRock, isOvergrown, collisionRadius, isTall } = PROPS[id];
      const shape = new PropShape(assets, model, {
        color,
        tint: isRock ? rock.tint : undefined,
        cover: isOvergrown ? rock.cover : undefined,
      });
      if (isTall) {
        cutaway.applyToProp(shape.material, PROP_CUTAWAY);
      }
      const { hiddenDistance, fadeDistance } = PROP_LOD;
      dissolveInDistance(shape.material, hiddenDistance - fadeDistance, hiddenDistance);
      // The shape shown when the model is missing is a box already, and has no colors.
      const simpleGeometry = shape.geometry.hasAttribute('color')
        ? simplifyShape(shape.geometry, isTall ? TALL_LAYERS : LOW_LAYERS)
        : shape.geometry.clone();
      const instances = new LodInstances(shape, simpleGeometry, placements);
      this.instances.push(instances);
      this.disposables.push(instances, simpleGeometry, shape);
      this.root.add(instances.root);
      if (collisionRadius !== undefined) {
        for (const { x, z, scale } of placements) {
          obstacles.push({ x, z, radius: collisionRadius * scale });
        }
      }
    }
    this.obstacles = obstacles;
  }

  /** Chooses how each prop is drawn from the camera's position. Nothing is before the first call. */
  updateDetail(camera: Readonly<THREE.Vector3>): void {
    for (const instances of this.instances) {
      instances.update(camera);
    }
  }

  dispose(): void {
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
  }
}
