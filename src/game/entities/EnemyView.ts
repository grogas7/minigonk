import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { ENEMY_HIT_FLASH_COLOR, ENEMY_HIT_FLASH_DURATION } from '../data/effects';
import type { ModelId } from '../data/models';
import { AnimatedModel } from './AnimatedModel';
import type { Enemy } from './Enemy';
import { HitFlash } from './HitFlash';

/** An animated model that is lent to one enemy after another. */
export class EnemyView {
  readonly object = new THREE.Group();
  readonly modelId: ModelId;

  private readonly model: AnimatedModel;
  private readonly flash: HitFlash;
  private isFlashing = false;

  private constructor(modelId: ModelId, model: AnimatedModel) {
    this.modelId = modelId;
    this.model = model;
    this.object.add(model.object);
    this.flash = new HitFlash(model.materials, ENEMY_HIT_FLASH_COLOR, ENEMY_HIT_FLASH_DURATION);
  }

  /** Returns null if the model is not loaded. */
  static create(assets: AssetLoader, modelId: ModelId): EnemyView | null {
    const model = AnimatedModel.create(assets, modelId);
    return model ? new EnemyView(modelId, model) : null;
  }

  /** Starts over for another enemy. */
  reset(): void {
    this.setFlashing(false);
    this.model.stop();
    // The pose of the instances, so that the switch from one does not show.
    this.model.play('idle');
    // Enemies never stop, so they only stay idle if they have no walk animation.
    this.model.play('walk');
    this.model.randomizePhase();
  }

  /** Follows the enemy and advances the animation. */
  update(enemy: Enemy, dt: number): void {
    const { position, radius, yaw, definition } = enemy;
    // Models stand on their origin.
    this.object.position.set(position.x, position.y - radius, position.z);
    this.object.rotation.y = yaw;
    this.object.scale.setScalar(definition.size);
    this.setFlashing(enemy.isFlashing);
    this.model.update(dt);
  }

  dispose(): void {
    this.model.dispose();
  }

  /** The enemy times the flash, because it can change its view in the middle of one. */
  private setFlashing(flashing: boolean): void {
    if (flashing === this.isFlashing) {
      return;
    }
    this.isFlashing = flashing;
    if (flashing) {
      this.flash.start();
    } else {
      this.flash.stop();
    }
  }
}
