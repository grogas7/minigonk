import * as THREE from 'three';
import type { PlatformDefinition } from '../data/arena';
import {
  ATTACK_RANGE_TOLERANCE,
  ENEMY_ATTACK_DURATION,
  ENEMY_SEPARATION,
  MELEE_REACH_HEIGHT,
  ORBIT_LEAD,
  ORBIT_MARGIN,
} from '../data/enemies';
import type { RangedAttack } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { EnemyProjectileSystem } from './EnemyProjectileSystem';
import type { SpatialHash } from './SpatialHash';

const MAX_DT = 1 / 30;
/** From the beginning of an attack until its blow lands or its projectile leaves. */
const ATTACK_LEAD = ENEMY_ATTACK_DURATION / 2; // Seconds.

/** Steers the enemies, keeps them apart, and lets the ranged ones shoot. */
export class EnemyAISystem {
  /** Factor on the speed of all enemies, on top of the player's items. Written by SkillSystem. */
  speedMultiplier = 1;

  private readonly enemies: readonly Enemy[];
  private readonly enemyHash: SpatialHash<Enemy>;
  private readonly player: Player;
  private readonly projectiles: EnemyProjectileSystem;
  /** The middle of the player's body on the surface below, so that jumping does not raise the aim. */
  private readonly aim = new THREE.Vector3();
  /** Reused by every search. */
  private readonly neighbors: Enemy[] = [];

  constructor(
    enemies: readonly Enemy[],
    enemyHash: SpatialHash<Enemy>,
    player: Player,
    projectiles: EnemyProjectileSystem,
  ) {
    this.enemies = enemies;
    this.enemyHash = enemyHash;
    this.player = player;
    this.projectiles = projectiles;
  }

  update(dt: number): void {
    if (this.player.isDead) {
      // They stop and watch, or they would bury the fall under themselves.
      for (const enemy of this.enemies) {
        enemy.isMoving = false;
      }
      return;
    }
    const clampedDt = Math.min(dt, MAX_DT);
    const { position, groundLevel, platform, radius, stats } = this.player;
    const speedMultiplier = stats.enemySpeed * this.speedMultiplier;
    this.aim.set(position.x, groundLevel + radius, position.z);

    for (const enemy of this.enemies) {
      const { ranged } = enemy.definition;
      enemy.speedMultiplier = speedMultiplier;
      const maxStep = enemy.speed * clampedDt;
      enemy.orbitedPlatform = null;
      if (ranged) {
        this.keepRange(enemy, ranged, maxStep);
        this.attack(enemy, ranged, clampedDt);
      } else if (platform && groundLevel - enemy.groundLevel > MELEE_REACH_HEIGHT) {
        this.orbit(enemy, platform, maxStep);
      } else {
        enemy.goal.copy(position);
        this.approachGoal(enemy, maxStep);
        this.swing(enemy);
      }
      this.enemyHash.place(enemy, enemy.position.x, enemy.position.z, enemy.radius);
    }
    // Once everyone has moved, or they would avoid places that others are about to leave.
    for (const enemy of this.enemies) {
      this.separate(enemy, enemy.speed * clampedDt * ENEMY_SEPARATION.speed);
    }
  }

  /** Moves an enemy away from those it overlaps with, by up to `maxStep`. */
  private separate(enemy: Enemy, maxStep: number): void {
    const { position, radius } = enemy;
    let pushX = 0;
    let pushZ = 0;
    for (const other of this.enemyHash.query(position.x, position.z, radius, this.neighbors)) {
      const dx = position.x - other.position.x;
      const dz = position.z - other.position.z;
      const spacing = (radius + other.radius) * ENEMY_SEPARATION.spacing;
      const distanceSq = dx * dx + dz * dz;
      if (other === enemy || distanceSq >= spacing * spacing) {
        continue;
      }
      const distance = Math.sqrt(distanceSq);
      // By their areas, so that a boss makes its way through a crowd.
      const share = other.radius ** 2 / (radius ** 2 + other.radius ** 2);
      const depth = (spacing - distance) * share;
      // Two at the same spot have no direction. The first one to move gives them one.
      pushX += distance > 0 ? (dx / distance) * depth : depth;
      pushZ += distance > 0 ? (dz / distance) * depth : 0;
    }
    const length = Math.hypot(pushX, pushZ);
    if (length === 0) {
      return;
    }
    const scale = Math.min(1, maxStep / length);
    position.x += pushX * scale;
    position.z += pushZ * scale;
    this.enemyHash.place(enemy, position.x, position.z, radius);
  }

  /** Walks along the ground plane toward the goal. */
  private approachGoal(enemy: Enemy, maxStep: number): void {
    const dx = enemy.goal.x - enemy.position.x;
    const dz = enemy.goal.z - enemy.position.z;
    const distance = Math.hypot(dx, dz);
    // There is no direction to normalize when both are at the same spot.
    if (distance === 0) {
      return;
    }
    // Capped so that a fast enemy cannot overshoot and jitter.
    const step = Math.min(maxStep, distance) / distance;
    enemy.position.x += dx * step;
    enemy.position.z += dz * step;
    enemy.face(dx, dz);
  }

  /** Begins to strike in time for the next contact hit, which CollisionSystem applies. */
  private swing(enemy: Enemy): void {
    const { position, radius } = this.player;
    const reach = enemy.radius + radius + enemy.speed * ATTACK_LEAD;
    const dx = enemy.position.x - position.x;
    const dz = enemy.position.z - position.z;
    if (enemy.contactCooldown <= ATTACK_LEAD && dx * dx + dz * dz < reach * reach) {
      enemy.startAttack();
    }
  }

  /** Circles the platform of a player out of reach, by following a point ahead on the circle. */
  private orbit(enemy: Enemy, platform: PlatformDefinition, maxStep: number): void {
    enemy.orbitedPlatform = platform;
    const { x, z, width, depth } = platform;
    const orbitRadius = Math.hypot(width, depth) / 2 + enemy.radius + ORBIT_MARGIN;
    const angle =
      Math.atan2(enemy.position.x - x, enemy.position.z - z) + ORBIT_LEAD * enemy.orbitDirection;
    enemy.goal.set(
      x + Math.sin(angle) * orbitRadius,
      enemy.position.y,
      z + Math.cos(angle) * orbitRadius,
    );
    this.approachGoal(enemy, maxStep);
  }

  private keepRange(enemy: Enemy, ranged: RangedAttack, maxStep: number): void {
    const { aim } = this;
    const dx = aim.x - enemy.position.x;
    const dz = aim.z - enemy.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance === 0) {
      return;
    }
    const gap = this.gapToRange(enemy, ranged, distance);
    // Straight away from the player if it is too close.
    const direction = gap < 0 ? -1 : 1;
    enemy.goal.set(
      enemy.position.x + dx * direction,
      enemy.position.y,
      enemy.position.z + dz * direction,
    );
    const step = Math.max(-maxStep, Math.min(maxStep, gap)) / distance;
    enemy.position.x += dx * step;
    enemy.position.z += dz * step;
    enemy.face(dx, dz);
  }

  /**
   * How far a ranged enemy still has to walk toward the player; negative if it is too close.
   * Once in place it stays there until the player has moved a bit, or it would never stand still.
   */
  private gapToRange(enemy: Enemy, { attackRange }: RangedAttack, distance: number): number {
    // The range includes the height, so the enemy has to come closer to a player above it.
    const height = this.aim.y - enemy.position.y;
    const gap = distance - Math.sqrt(Math.max(0, attackRange * attackRange - height * height));
    const tolerance = enemy.isMoving ? 0.01 : ATTACK_RANGE_TOLERANCE;
    enemy.isMoving = Math.abs(gap) > tolerance;
    return enemy.isMoving ? gap : 0;
  }

  private attack(enemy: Enemy, ranged: RangedAttack, dt: number): void {
    // The tolerance lets it shoot wherever it may stand still.
    const isInRange =
      enemy.position.distanceTo(this.aim) <= ranged.attackRange + ATTACK_RANGE_TOLERANCE;
    // Out of range there has to be enough left for the cast, or the first shot would come without.
    enemy.attackCooldown = Math.max(isInRange ? 0 : ATTACK_LEAD, enemy.attackCooldown - dt);
    if (!isInRange || enemy.attackCooldown > ATTACK_LEAD) {
      return;
    }
    if (enemy.attackCooldown > 0) {
      enemy.startAttack();
      return;
    }
    this.projectiles.spawn(ranged, enemy, this.aim);
    enemy.attackCooldown = ranged.attackCooldown;
  }
}
