import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import { BOSS_DEATH_SHAKE, ENEMY_HIT_FLASH_DURATION } from '../data/effects';
import { BOSS } from '../data/enemies';
import type { EnemyDefinition } from '../data/enemies';
import type { GameEvents } from './GameEvents';

/** State only: `EnemyRenderSystem` decides how an enemy is drawn. */
export class Enemy {
  /** The center of the hit area. */
  readonly position = new THREE.Vector3();
  /** Rotation around Y; at 0 the enemy faces +Z. */
  yaw = 0;
  definition: EnemyDefinition;
  hp: number;
  maxHp: number;
  /** Dropped on death: the definition's XP plus the bonus of the wave. */
  xp: number;
  /** Seconds until the next contact hit; ready at 0. */
  contactCooldown = 0;

  private flashTimeLeft = 0;
  private readonly events: EventBus<GameEvents>;

  constructor(definition: EnemyDefinition, events: EventBus<GameEvents>) {
    this.events = events;
    this.definition = definition;
    this.hp = definition.hp;
    this.maxHp = definition.hp;
    this.xp = definition.xp;
    this.reset(definition);
  }

  get radius(): number {
    return this.definition.size / 2;
  }

  get isBoss(): boolean {
    return this.definition.id === BOSS.id;
  }

  /** Whether the enemy was hit a moment ago and should light up. */
  get isFlashing(): boolean {
    return this.flashTimeLeft > 0;
  }

  /** Restores a pooled enemy to a fresh state, possibly as another type. */
  reset(definition: EnemyDefinition, xpBonus = 0, hpMultiplier = 1): void {
    this.definition = definition;
    this.maxHp = definition.hp * hpMultiplier;
    this.hp = this.maxHp;
    this.xp = definition.xp + xpBonus;
    this.contactCooldown = 0;
    // A pooled enemy usually died in the middle of a flash.
    this.flashTimeLeft = 0;
    // Rests on the ground plane.
    this.position.y = definition.size / 2;
  }

  /** Only reports death; removing the enemy is up to the systems. */
  takeDamage(amount: number): void {
    // Several hits in one frame must not report the same death twice.
    if (this.hp <= 0) {
      return;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.flashTimeLeft = ENEMY_HIT_FLASH_DURATION;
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
    this.yaw = Math.atan2(x, z);
  }

  /** Advances the hit flash. */
  update(dt: number): void {
    this.flashTimeLeft = Math.max(0, this.flashTimeLeft - dt);
  }
}
