import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
import { enemiesOf, regularEnemiesOf } from '../data/biomes';
import type { StageDefinition } from '../data/biomes';
import { eliteOf } from '../data/enemies';
import type { EnemyDefinition } from '../data/enemies';
import {
  ANIMATED_ENEMY_DISTANCE,
  ANIMATED_ENEMY_MARGIN,
  MAX_ANIMATED_ENEMIES,
  MAX_DYING_ENEMIES,
} from '../data/models';
import type { ModelId } from '../data/models';
import type { Enemy } from '../entities/Enemy';
import { EnemyBatch } from '../entities/EnemyBatch';
import { EnemyView } from '../entities/EnemyView';
import type { GameEvents } from '../entities/GameEvents';

const MAX_DT = 1 / 30;
/** Relative to the enemy's size. Generous, because limbs and tails reach beyond the hit area. */
const CULLING_RADIUS = 2;

/**
 * Draws the enemies: those closest to the camera as animated models, all others as motionless
 * instances with one draw call per type. Enemies out of sight are not drawn at all. Those that die
 * while they are animated fall first, although they are already gone for all other systems.
 */
export class EnemyRenderSystem {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly enemies: readonly Enemy[];
  private readonly assets: AssetLoader;
  private readonly batches = new Map<ModelId, EnemyBatch>();
  /** Apart from the others, because a batch has a single glow. */
  private readonly eliteBatches = new Map<ModelId, EnemyBatch>();
  private readonly allBatches: EnemyBatch[] = [];
  /** The enemies that are currently animated. */
  private readonly views = new Map<Enemy, EnemyView>();
  private readonly viewPools = new Map<ModelId, EnemyView[]>();
  /** Of the enemies that are falling. */
  private readonly dying: EnemyView[] = [];

  // Rebuilt every frame, and kept only to avoid allocations.
  private readonly visible: Enemy[] = [];
  private readonly nearest: Enemy[] = [];
  /** Of the enemies in `nearest`, in ascending order. */
  private readonly nearestDistances: number[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly viewProjection = new THREE.Matrix4();
  private readonly bounds = new THREE.Sphere();

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    enemies: readonly Enemy[],
    assets: AssetLoader,
    events: EventBus<GameEvents>,
    { biome }: StageDefinition,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.enemies = enemies;
    this.assets = assets;
    // Prepared now, because baking and compiling them mid-run would cause a hitch.
    for (const definition of enemiesOf(biome)) {
      this.batchOf(definition);
    }
    for (const definition of regularEnemiesOf(biome)) {
      this.batchOf(eliteOf(definition));
    }
    events.on('enemy:died', this.letFall);
    events.on('enemy:spent', this.letFall);
    events.on('stage:entered', () => {
      this.updateDying(Infinity);
    });
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    this.updateDying(clampedDt);
    this.findVisible();
    this.releaseViews();

    for (const enemy of this.nearest) {
      this.viewOf(enemy)?.update(enemy, clampedDt);
    }

    for (const batch of this.allBatches) {
      batch.clear();
    }
    for (const enemy of this.visible) {
      if (!this.views.has(enemy)) {
        this.batchOf(enemy.definition).add(enemy);
      }
    }
    for (const batch of this.allBatches) {
      batch.commit();
    }
  }

  dispose(): void {
    const pooled = [...this.viewPools.values()].flat();
    for (const view of [...this.views.values(), ...this.dying, ...pooled]) {
      view.dispose();
    }
    for (const batch of this.allBatches) {
      batch.dispose();
    }
  }

  /** Keeps the view of an enemy that is gone until it has fallen. Those without one just vanish. */
  private readonly letFall = (enemy: Enemy): void => {
    const view = this.views.get(enemy);
    if (!view?.canDie || (this.dying.length >= MAX_DYING_ENEMIES && !enemy.isBoss)) {
      return;
    }
    this.views.delete(enemy);
    view.die(enemy);
    this.dying.push(view);
  };

  private updateDying(dt: number): void {
    // Backwards, because those that are done are removed during the loop.
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const view = this.dying[i];
      if (view && !view.updateDeath(dt)) {
        this.dying.splice(i, 1);
        this.release(view);
      }
    }
  }

  /** Collects the enemies in the camera's view, and those of them to animate. */
  private findVisible(): void {
    this.visible.length = 0;
    this.nearest.length = 0;
    this.nearestDistances.length = 0;

    // The camera has just moved, but its matrices are only refreshed on render.
    this.camera.updateMatrixWorld();
    this.viewProjection.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.viewProjection);

    for (const enemy of this.enemies) {
      this.bounds.center.copy(enemy.position);
      this.bounds.radius = enemy.definition.size * CULLING_RADIUS;
      if (!this.frustum.intersectsSphere(this.bounds)) {
        continue;
      }
      this.visible.push(enemy);

      let distance = enemy.position.distanceTo(this.camera.position);
      if (this.views.has(enemy)) {
        // Otherwise enemies at the limit would switch back and forth.
        distance -= ANIMATED_ENEMY_MARGIN;
      }
      if (distance <= ANIMATED_ENEMY_DISTANCE && this.batchOf(enemy.definition).hasModel) {
        // A boss is too prominent to stand still because of the crowd in front of it.
        this.addNearest(enemy, enemy.isBoss ? 0 : distance);
      }
    }
  }

  /** Keeps `nearest` sorted and within its limit. */
  private addNearest(enemy: Enemy, distance: number): void {
    let index = this.nearest.length;
    while (index > 0 && (this.nearestDistances[index - 1] ?? 0) > distance) {
      index--;
    }
    if (index >= MAX_ANIMATED_ENEMIES) {
      return;
    }
    this.nearest.splice(index, 0, enemy);
    this.nearestDistances.splice(index, 0, distance);
    if (this.nearest.length > MAX_ANIMATED_ENEMIES) {
      this.nearest.pop();
      this.nearestDistances.pop();
    }
  }

  /** Takes the views from enemies that vanished, moved away or left the picture. */
  private releaseViews(): void {
    for (const [enemy, view] of this.views) {
      // A pooled enemy can return as another type before its old view was released.
      if (this.nearest.includes(enemy) && view.modelId === enemy.definition.model) {
        continue;
      }
      this.views.delete(enemy);
      this.release(view);
    }
  }

  private release(view: EnemyView): void {
    this.scene.remove(view.object);
    this.poolOf(view.modelId).push(view);
  }

  private viewOf(enemy: Enemy): EnemyView | null {
    const existing = this.views.get(enemy);
    if (existing) {
      return existing;
    }
    const { model } = enemy.definition;
    const view = this.poolOf(model).pop() ?? EnemyView.create(this.assets, model);
    if (view) {
      view.reset(enemy);
      this.views.set(enemy, view);
      this.scene.add(view.object);
    }
    return view;
  }

  private poolOf(modelId: ModelId): EnemyView[] {
    let pool = this.viewPools.get(modelId);
    if (!pool) {
      pool = [];
      this.viewPools.set(modelId, pool);
    }
    return pool;
  }

  private batchOf(definition: EnemyDefinition): EnemyBatch {
    const batches = definition.isElite ? this.eliteBatches : this.batches;
    let batch = batches.get(definition.model);
    if (!batch) {
      batch = new EnemyBatch(this.scene, definition, this.assets);
      batches.set(definition.model, batch);
      this.allBatches.push(batch);
    }
    return batch;
  }
}
