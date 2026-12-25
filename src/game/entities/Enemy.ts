import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
import {
  BOSS_DEATH_SHAKE,
  ENEMY_HIT_FLASH_COLOR,
  ENEMY_HIT_FLASH_DURATION,
} from '../data/effects';
import { BOSS } from '../data/enemies';
import type { EnemyDefinition } from '../data/enemies';
import { AnimatedModel } from './AnimatedModel';
import type { GameEvents } from './GameEvents';
import { HitFlash } from './HitFlash';

// Stands in for a missing model. Unit diameter, like the models of the enemies.
const FALLBACK_GEOMETRY = new THREE.SphereGeometry(0.5, 16, 12);

export class Enemy {
  /** Centered on the enemy's hit area and scaled to the definition's size. */
  readonly mesh = new THREE.Group();
  definition: EnemyDefinition;
  hp: number;
  maxHp: number;
  /** Dropped on death: the definition's XP plus the bonus of the wave. */
  xp: number;
  /** Seconds until the next contact hit; ready at 0. */
  contactCooldown = 0;

  private readonly model: AnimatedModel | null;
  /** Only used without a model. */
  private readonly fallbackMaterial: THREE.MeshStandardMaterial | null = null;
  private readonly flash: HitFlash;
  private readonly events: EventBus<GameEvents>;

  constructor(definition: EnemyDefinition, events: EventBus<GameEvents>, assets: AssetLoader) {
    this.events = events;
    this.definition = definition;
    this.hp = definition.hp;
    this.maxHp = definition.hp;
    this.xp = definition.xp;

    this.model = AnimatedModel.create(assets, definition.model);
    if (this.model) {
      // Models stand on their origin.
      this.model.object.position.y = -0.5;
      this.mesh.add(this.model.object);
      this.model.play('idle');
      // Enemies never stop, so they only idle if they have no walk animation.
      this.model.play('walk');
    } else {
      this.fallbackMaterial = new THREE.MeshStandardMaterial({ color: definition.color });
      this.mesh.add(new THREE.Mesh(FALLBACK_GEOMETRY, this.fallbackMaterial));
    }
    this.flash = new HitFlash(
      this.model?.materials ?? (this.fallbackMaterial ? [this.fallbackMaterial] : []),
      ENEMY_HIT_FLASH_COLOR,
      ENEMY_HIT_FLASH_DURATION,
    );
    this.reset(definition);
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  get radius(): number {
    return this.definition.size / 2;
  }

  get isBoss(): boolean {
    return this.definition.id === BOSS.id;
  }

  /**
   * Restores a pooled enemy to a fresh state. The definition may have other stats than
   * before, but must be of the same type, because the model stays.
   */
  reset(definition: EnemyDefinition, xpBonus = 0, hpMultiplier = 1): void {
    this.definition = definition;
    this.maxHp = definition.hp * hpMultiplier;
    this.hp = this.maxHp;
    this.xp = definition.xp + xpBonus;
    this.contactCooldown = 0;
    // A pooled enemy usually died in the middle of a flash.
    this.flash.stop();
    this.model?.randomizePhase();
    this.mesh.scale.setScalar(definition.size);
    // Rests on the ground plane.
    this.mesh.position.y = definition.size / 2;
  }

  /** The geometries are shared and stay. */
  dispose(): void {
    this.model?.dispose();
    this.fallbackMaterial?.dispose();
  }

  /** Only reports death; removing the enemy is up to the systems. */
  takeDamage(amount: number): void {
    // Several hits in one frame must not report the same death twice.
    if (this.hp <= 0) {
      return;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.flash.start();
    this.events.emit('damage:dealt', {
      position: this.position,
      amount,
      target: 'enemy',
      isBoss: this.isBoss,
    });
    if (this.hp === 0) {
      this.events.emit('enemy:died', this);
      if (this.isBoss) {
        this.events.emit('camera:shake', BOSS_DEATH_SHAKE);
      }
    }
  }

  /** Turns toward a direction on the ground plane. */
  face(x: number, z: number): void {
    this.mesh.rotation.y = Math.atan2(x, z);
  }

  /** Advances the hit flash and the animation. */
  update(dt: number): void {
    this.flash.update(dt);
    this.model?.update(dt);
  }
}
