import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import { GROUND_HEIGHT } from '../data/arena';
import {
  BOSS_DEATH_SHAKE,
  ENEMY_HIT_FLASH_DURATION,
  POISONED_TINT,
  SLOWED_TINT,
} from '../data/effects';
import {
  BOSS_ENRAGE,
  ELITE_COLOR,
  ELITE_GLOW,
  ENEMY_ATTACK_DURATION,
  ENEMY_TURN_SPEED,
} from '../data/enemies';
import type { EnemyDefinition, Poison } from '../data/enemies';
import { POISON_INTERVAL } from '../data/player';
import type { SlowEffect, WeaponDefinition } from '../data/weapons';
import type { DamageKind, GameEvents } from './GameEvents';

/** How an enemy differs from its definition. */
export type EnemyStrength = {
  /** Added to the XP it drops. */
  readonly xpBonus: number;
  /** Factors. */
  readonly hp: number;
  readonly damage: number;
};

const BASE_STRENGTH: EnemyStrength = { xpBonus: 0, hp: 1, damage: 1 };

/** State only: `EnemyRenderSystem` decides how an enemy is drawn. */
export class Enemy {
  /** The center of the hit area. */
  readonly position = new THREE.Vector3();
  /** Rotation around Y; at 0 the enemy faces +Z. Follows `face` with some delay. */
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
  /** Ranged enemies stand still at their distance. Written by EnemyAISystem and BossSystem. */
  isMoving = true;
  /** In the middle of an attack of BossSystem, which moves it instead of EnemyAISystem. */
  isBusy = false;
  /** Factor on how fast its legs move, for those who charge. Written by BossSystem. */
  stride = 1;
  /** Where the enemy is heading. Written by EnemyAISystem. */
  readonly goal = new THREE.Vector3();
  /** Of rolling enemies, in units per second along the ground. Written by EnemyAISystem. */
  readonly velocity = new THREE.Vector3();
  /** Where it is in its swing from side to side, in radians. Written by EnemyAISystem. */
  weavePhase = 0;
  /** Y of what is below; only those who fly climb. Written by BoundarySystem. */
  groundLevel = GROUND_HEIGHT;
  /** Steps a boss has been enraged by. Written by EnrageSystem. */
  enrageLevel = 0;
  /** The latest one that has hit it. Written by whoever applies the hits. */
  lastWeapon: WeaponDefinition | null = null;
  /** Factor from the player's items and skills. Written by EnemyAISystem. */
  speedMultiplier = 1;

  private strength = BASE_STRENGTH;
  /** Where it turns to, or null before it has faced anything. */
  private heading: number | null = null;
  // By the weapons of the player.
  private slowFactor = 1;
  private slowTimeLeft = 0; // Seconds.
  private poisonDamage = 0; // Per second.
  private poisonTimeLeft = 0; // Seconds.
  /** Seconds until it takes HP again. */
  private poisonCooldown = 0;
  private flashTimeLeft = 0;
  private attackTimeLeft = 0;
  private lastAttackDuration = ENEMY_ATTACK_DURATION;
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
    return this.definition.bossRank !== undefined;
  }

  get canFly(): boolean {
    return this.definition.flightHeight !== undefined;
  }

  get isElite(): boolean {
    return this.definition.isElite ?? false;
  }

  get speed(): number {
    return (
      this.definition.speed * (1 + this.enrageLevel * BOSS_ENRAGE.speedStep) * this.pace
    );
  }

  /** Factor on its speed from everything that slows it down. */
  get pace(): number {
    return this.speedMultiplier * (this.isSlowed ? this.slowFactor : 1);
  }

  /** By a weapon, which does not count what slows down all enemies. */
  get isSlowed(): boolean {
    return this.slowTimeLeft > 0;
  }

  get isPoisoned(): boolean {
    return this.poisonTimeLeft > 0;
  }

  /** Shows what the weapons have done to it. Multiplied with its colors. */
  get tint(): number {
    if (this.isPoisoned) {
      return POISONED_TINT;
    }
    return this.isSlowed ? SLOWED_TINT : 0xffffff;
  }

  /** Factor on the damage of everything it does. */
  get damageMultiplier(): number {
    return this.strength.damage * (1 + this.enrageLevel * BOSS_ENRAGE.damageStep);
  }

  /** Of a contact hit. */
  get damage(): number {
    return this.definition.damage * this.damageMultiplier;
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

  /** Of the latest attack. */
  get attackDuration(): number {
    return this.lastAttackDuration;
  }

  /** The same for every hit taken. */
  get hitCount(): number {
    return this.hits;
  }

  /** Restores a pooled enemy to a fresh state, possibly as another type. */
  reset(definition: EnemyDefinition, strength = BASE_STRENGTH): void {
    this.definition = definition;
    this.strength = strength;
    this.maxHp = definition.hp * strength.hp;
    this.hp = this.maxHp;
    this.xp = definition.xp + strength.xpBonus;
    this.contactCooldown = 0;
    this.attackCooldown = definition.ranged?.attackCooldown ?? 0;
    this.isMoving = true;
    this.isBusy = false;
    this.stride = 1;
    this.enrageLevel = 0;
    this.lastWeapon = null;
    this.speedMultiplier = 1;
    this.velocity.set(0, 0, 0);
    this.weavePhase = Math.random() * Math.PI * 2;
    // A pooled enemy usually died in the middle of a flash.
    this.flashTimeLeft = 0;
    this.attackTimeLeft = 0;
    this.heading = null;
    this.slowTimeLeft = 0;
    this.poisonTimeLeft = 0;
    this.groundLevel = GROUND_HEIGHT;
    this.position.y = this.groundLevel + definition.size / 2;
  }

  /** Only reports death; removing the enemy is up to the systems. */
  takeDamage(amount: number, kind: DamageKind = 'normal'): void {
    // Several hits in one frame must not report the same death twice.
    if (this.hp <= 0) {
      return;
    }
    const hpLost = Math.min(this.hp, amount);
    this.hp -= hpLost;
    // Poison works from the inside, again and again.
    if (kind !== 'poison') {
      this.flashTimeLeft = ENEMY_HIT_FLASH_DURATION;
      this.hits++;
    }
    this.events.emit('damage:dealt', {
      position: this.position,
      amount,
      hpLost,
      target: 'enemy',
      kind,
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
    const heading = Math.atan2(x, z);
    if (this.heading === null) {
      this.yaw = heading;
    }
    this.heading = heading;
  }

  /** Of several of them, the strongest counts. */
  slow({ factor, duration }: SlowEffect): void {
    const own = this.isBoss ? (1 + factor) / 2 : factor;
    this.slowFactor = this.isSlowed ? Math.min(this.slowFactor, own) : own;
    this.slowTimeLeft = Math.max(this.slowTimeLeft, duration);
  }

  /** Of several of them, the strongest counts. */
  poison({ damagePerSecond, duration }: Poison): void {
    if (!this.isPoisoned) {
      this.poisonDamage = 0;
      this.poisonCooldown = POISON_INTERVAL;
    }
    this.poisonDamage = Math.max(this.poisonDamage, damagePerSecond);
    this.poisonTimeLeft = Math.max(this.poisonTimeLeft, duration);
  }

  /** Returns the damage that the poison does now, which is 0 most of the time. */
  advancePoison(dt: number): number {
    if (!this.isPoisoned) {
      return 0;
    }
    this.poisonTimeLeft = Math.max(0, this.poisonTimeLeft - dt);
    this.poisonCooldown -= dt;
    if (this.poisonCooldown > 0) {
      return 0;
    }
    this.poisonCooldown += POISON_INTERVAL;
    return this.poisonDamage * POISON_INTERVAL;
  }

  /**
   * Begins a swing or a cast, unless one is under way. It is only seen: whether it hits is up to
   * the systems.
   */
  startAttack(duration = ENEMY_ATTACK_DURATION): void {
    if (this.attackTimeLeft === 0) {
      this.attackTimeLeft = duration;
      this.lastAttackDuration = duration;
      this.attacks++;
    }
  }

  /** Advances the hit flash, the attack, the slowness and the turn. */
  update(dt: number): void {
    this.flashTimeLeft = Math.max(0, this.flashTimeLeft - dt);
    this.attackTimeLeft = Math.max(0, this.attackTimeLeft - dt);
    this.slowTimeLeft = Math.max(0, this.slowTimeLeft - dt);
    if (this.heading !== null) {
      const difference = this.heading - this.yaw;
      // Wrapped into half a turn either way, so that it takes the shorter one.
      const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
      const maxTurn = ENEMY_TURN_SPEED * this.pace * dt;
      this.yaw += THREE.MathUtils.clamp(turn, -maxTurn, maxTurn);
    }
  }
}
