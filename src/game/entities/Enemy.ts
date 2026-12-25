import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import { GROUND_HEIGHT } from '../data/arena';
import type { PlatformDefinition } from '../data/arena';
import { BOSS_DEATH_SHAKE, ENEMY_HIT_FLASH_DURATION } from '../data/effects';
import { BOSS, BOSS_ENRAGE, ELITE_COLOR, ELITE_GLOW } from '../data/enemies';
import type { EnemyDefinition } from '../data/enemies';
import { MODELS } from '../data/models';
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
  /** Seconds until a ranged enemy can shoot again; ready at 0. */
  attackCooldown = 0;
  /** Ranged enemies stand still at their distance. Written by EnemyAISystem. */
  isMoving = true;
  /** Where the enemy is heading. Written by EnemyAISystem. */
  readonly goal = new THREE.Vector3();
  /** The platform it circles while the player is out of reach. Written by EnemyAISystem. */
  orbitedPlatform: PlatformDefinition | null = null;
  /** 1 or -1. BoundarySystem reverses it at the platform's ramp. */
  orbitDirection = 1;
  /** Share of its full height while it walks under a platform. Written by BoundarySystem. */
  duck = 1;
  /** Y of the surface it stands on. Always the ground, because enemies do not climb. */
  groundLevel = GROUND_HEIGHT;
  /** Steps a boss has been enraged by. Written by EnrageSystem. */
  enrageLevel = 0;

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

  /** Of the visible model, which decides what the enemy fits under. */
  get height(): number {
    return this.definition.size * MODELS[this.definition.model].size;
  }

  get isBoss(): boolean {
    return this.definition.id === BOSS.id;
  }

  get isElite(): boolean {
    return this.definition.isElite ?? false;
  }

  get speed(): number {
    return this.definition.speed * (1 + this.enrageLevel * BOSS_ENRAGE.speedStep);
  }

  /** Of a contact hit. */
  get damage(): number {
    return this.definition.damage * (1 + this.enrageLevel * BOSS_ENRAGE.damageStep);
  }

  get glowColor(): number {
    return this.isElite ? ELITE_COLOR : BOSS_ENRAGE.color;
  }

  /** From 0, without a glow, to 1. */
  get glowIntensity(): number {
    return this.isElite
      ? ELITE_GLOW
      : Math.min(BOSS_ENRAGE.maxGlow, this.enrageLevel * BOSS_ENRAGE.glowStep);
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
    this.attackCooldown = definition.ranged?.attackCooldown ?? 0;
    this.isMoving = true;
    this.orbitedPlatform = null;
    this.duck = 1;
    this.orbitDirection = Math.random() < 0.5 ? 1 : -1;
    this.enrageLevel = 0;
    // A pooled enemy usually died in the middle of a flash.
    this.flashTimeLeft = 0;
    this.groundLevel = GROUND_HEIGHT;
    this.position.y = this.groundLevel + definition.size / 2;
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
