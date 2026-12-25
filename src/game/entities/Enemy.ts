import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import { GROUND_HEIGHT } from '../data/arena';
import type { PlatformDefinition } from '../data/arena';
import { BOSS_DEATH_SHAKE, ENEMY_HIT_FLASH_DURATION } from '../data/effects';
import {
  BOSS,
  BOSS_ENRAGE,
  ELITE_COLOR,
  ELITE_GLOW,
  ENEMY_ATTACK_DURATION,
} from '../data/enemies';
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
  /** Y of the ground below; enemies do not climb. Written by BoundarySystem. */
  groundLevel = GROUND_HEIGHT;
  /** Steps a boss has been enraged by. Written by EnrageSystem. */
  enrageLevel = 0;
  /** Factor from the player's items and skills. Written by EnemyAISystem. */
  speedMultiplier = 1;

  private flashTimeLeft = 0;
  private attackTimeLeft = 0;
  private attacks = 0;
  private hits = 0;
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

  get isElite(): boolean {
    return this.definition.isElite ?? false;
  }

  get speed(): number {
    const { definition, enrageLevel, speedMultiplier } = this;
    return definition.speed * (1 + enrageLevel * BOSS_ENRAGE.speedStep) * speedMultiplier;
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

  /** Goes up with every attack and never back, so that whoever draws the enemy notices a new one. */
  get attackCount(): number {
    return this.attacks;
  }

  /** The same for every hit taken. */
  get hitCount(): number {
    return this.hits;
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
    this.orbitDirection = Math.random() < 0.5 ? 1 : -1;
    this.enrageLevel = 0;
    this.speedMultiplier = 1;
    // A pooled enemy usually died in the middle of a flash.
    this.flashTimeLeft = 0;
    this.attackTimeLeft = 0;
    this.groundLevel = GROUND_HEIGHT;
    this.position.y = this.groundLevel + definition.size / 2;
  }

  /** Only reports death; removing the enemy is up to the systems. */
  takeDamage(amount: number, isCrit = false): void {
    // Several hits in one frame must not report the same death twice.
    if (this.hp <= 0) {
      return;
    }
    const hpLost = Math.min(this.hp, amount);
    this.hp -= hpLost;
    this.flashTimeLeft = ENEMY_HIT_FLASH_DURATION;
    this.hits++;
    this.events.emit('damage:dealt', {
      position: this.position,
      amount,
      hpLost,
      target: 'enemy',
      isCrit,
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

  /**
   * Begins a swing or a cast that lasts for `ENEMY_ATTACK_DURATION`, unless one is under way.
   * It is only seen: whether it hits is up to the systems.
   */
  startAttack(): void {
    if (this.attackTimeLeft === 0) {
      this.attackTimeLeft = ENEMY_ATTACK_DURATION;
      this.attacks++;
    }
  }

  /** Advances the hit flash and the attack. */
  update(dt: number): void {
    this.flashTimeLeft = Math.max(0, this.flashTimeLeft - dt);
    this.attackTimeLeft = Math.max(0, this.attackTimeLeft - dt);
  }
}
