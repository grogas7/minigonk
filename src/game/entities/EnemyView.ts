import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import {
  ENEMY_HIT_FLASH_COLOR,
  ENEMY_HIT_FLASH_DURATION,
  ENEMY_HIT_FLASH_GLOW,
} from '../data/effects';
import { MODELS } from '../data/models';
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
  private tint = 0xffffff;
  // Of the enemy, as far as they have been shown.
  private attackCount = 0;
  private hitCount = 0;
  /** Seconds until the fallen enemy disappears. */
  private deathTimeLeft = 0;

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

  /** Whether the enemy can fall, instead of just disappearing. */
  get canDie(): boolean {
    return this.model.canDie;
  }

  /** Starts over for another enemy. */
  reset(enemy: Enemy): void {
    // What happened before is not made up for.
    this.attackCount = enemy.attackCount;
    this.hitCount = enemy.hitCount;
    this.setFlashing(false);
    this.model.stop();
    // The pose of the instances, so that the switch from one does not show.
    this.model.play('idle');
    this.model.play('walk');
    this.model.randomizePhase();
  }

  /** Follows the enemy and advances the animation. */
  update(enemy: Enemy, dt: number): void {
    this.place(enemy);
    this.setFlashing(enemy.isFlashing);
    this.setGlow(enemy.glowColor, enemy.glowIntensity, enemy.tint);
    this.model.play(enemy.isMoving ? 'walk' : 'idle');
    if (enemy.attackCount !== this.attackCount) {
      this.attackCount = enemy.attackCount;
      this.model.attack(enemy.definition.ranged ? 'cast' : 'strike', enemy.attackDuration);
    }
    if (enemy.hitCount !== this.hitCount) {
      this.hitCount = enemy.hitCount;
      this.model.flinch();
    }
    // Slowed enemies would seem to slide otherwise.
    this.model.setPace(enemy.pace * enemy.stride);
    this.model.update(dt);
  }

  /** Falls where the enemy is, which is free for reuse afterwards. */
  die(enemy: Enemy): void {
    this.place(enemy);
    this.model.play('dead');
    this.deathTimeLeft = MODELS[this.modelId].deathClip?.duration ?? 0;
    this.setFlashing(false);
    if (enemy.isFlashing) {
      // Times itself, now that the enemy does not anymore.
      this.flash.start();
    }
  }

  /** Advances the fall. Returns whether there is still something to see. */
  updateDeath(dt: number): boolean {
    this.deathTimeLeft -= dt;
    this.flash.update(dt);
    this.model.update(dt);
    return this.deathTimeLeft > 0;
  }

  dispose(): void {
    this.model.dispose();
  }

  private place({ position, radius, yaw, definition }: Enemy): void {
    // Models stand on their origin.
    this.object.position.set(position.x, position.y - radius, position.z);
    this.object.rotation.y = yaw;
    this.object.scale.setScalar(definition.size);
  }

  private setGlow(color: number, intensity: number, tint: number): void {
    if (
      color === this.glowColor &&
      intensity === this.glowIntensity &&
      tint === this.tint
    ) {
      return;
    }
    this.glowColor = color;
    this.glowIntensity = intensity;
    this.tint = tint;
    this.flash.setGlow(color, intensity, tint);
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
