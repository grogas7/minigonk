import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import {
  ENEMY_HIT_FLASH_COLOR,
  ENEMY_HIT_FLASH_DURATION,
  ENEMY_HIT_FLASH_GLOW,
} from '../data/effects';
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
  private glowColor = 0;
  private glowIntensity = 0;

  private constructor(modelId: ModelId, model: AnimatedModel) {
    this.modelId = modelId;
    this.model = model;
    this.object.add(model.object);
    this.flash = new HitFlash(
      model.materials,
      ENEMY_HIT_FLASH_COLOR,
      ENEMY_HIT_FLASH_DURATION,
      ENEMY_HIT_FLASH_GLOW,
    );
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
    this.setGlow(enemy.glowColor, enemy.glowIntensity);
    this.model.play(enemy.isMoving ? 'walk' : 'idle');
    // Slowed enemies would seem to slide otherwise.
    this.model.update(dt * enemy.speedMultiplier);
  }

  dispose(): void {
    this.model.dispose();
  }

  private setGlow(color: number, intensity: number): void {
    if (color === this.glowColor && intensity === this.glowIntensity) {
      return;
    }
    this.glowColor = color;
    this.glowIntensity = intensity;
    this.flash.setGlow(color, intensity);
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
