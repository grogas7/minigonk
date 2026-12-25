import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { PlayerStats } from '../core/PlayerStats';
import type { Terrain } from '../core/Terrain';
import { WEAPON_TRAIL_INTERVAL } from '../data/effects';
import { CATCH_DISTANCE, PROJECTILE_HIT_HEIGHT } from '../data/weapons';
import type { ExplosionDefinition, ProjectileWeapon, ZoneDefinition } from '../data/weapons';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import type { CombatSystem } from './CombatSystem';
import type { ZoneSystem } from './ZoneSystem';

const MAX_DT = 1 / 30;

/** Owns the projectiles in flight and their pool, and finds out whom they hit. */
export class ProjectileSystem {
  private readonly scene: THREE.Scene;
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly combat: CombatSystem;
  private readonly zones: ZoneSystem;
  private readonly events: EventBus<GameEvents>;
  private readonly terrain: Terrain;
  private readonly active: Projectile[] = [];
  private readonly pool: Projectile[] = [];

  constructor(
    scene: THREE.Scene,
    player: Player,
    enemies: readonly Enemy[],
    combat: CombatSystem,
    zones: ZoneSystem,
    events: EventBus<GameEvents>,
    terrain: Terrain,
  ) {
    this.scene = scene;
    this.player = player;
    this.enemies = enemies;
    this.combat = combat;
    this.zones = zones;
    this.events = events;
    this.terrain = terrain;
    events.on('stage:entered', () => {
      for (const projectile of [...this.active]) {
        this.despawn(projectile);
      }
    });
  }

  /** Fires one projectile, `angle` radians off the target. */
  spawn(
    weapon: ProjectileWeapon,
    stats: Readonly<PlayerStats>,
    origin: THREE.Vector3,
    target: THREE.Vector3,
    angle: number,
  ): void {
    const projectile = this.pool.pop() ?? new Projectile(weapon, this.terrain);
    projectile.reset(weapon, stats, origin, target, angle);
    this.active.push(projectile);
    this.scene.add(projectile.mesh);
    this.events.emit('projectile:fired', projectile);
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    // Backwards, because despawning removes entries during the loop.
    for (let i = this.active.length - 1; i >= 0; i--) {
      const projectile = this.active[i];
      if (!projectile) {
        continue;
      }
      const step = projectile.isReturning
        ? projectile.flyBack(clampedDt, this.player.position)
        : projectile.advance(clampedDt);
      this.leaveTrail(projectile, clampedDt);
      if (!projectile.isLobbed) {
        this.applyHits(projectile, step);
      }
      if (projectile.alive) {
        this.endFlight(projectile);
      }
    }
  }

  dispose(): void {
    for (const projectile of [...this.active, ...this.pool]) {
      projectile.dispose();
    }
  }

  /** Removes a projectile that has flown far enough, or sends it back to the player. */
  private endFlight(projectile: Projectile): void {
    const { position } = this.player;
    if (projectile.isReturning) {
      if (projectile.distanceTo(position) < CATCH_DISTANCE) {
        this.events.emit('projectile:caught', projectile);
        this.despawn(projectile);
      }
      return;
    }
    if (!projectile.isSpent) {
      return;
    }
    const { returnFlight, zone } = projectile.weapon;
    if (returnFlight) {
      projectile.turnBack(position);
      return;
    }
    if (zone) {
      this.land(projectile, zone);
    }
    this.despawn(projectile);
  }

  private leaveTrail(projectile: Projectile, dt: number): void {
    if (!projectile.weapon.trail) {
      return;
    }
    projectile.trailCooldown -= dt;
    if (projectile.trailCooldown <= 0) {
      // Assigned, or slow frames would bank particles for later.
      projectile.trailCooldown = WEAPON_TRAIL_INTERVAL;
      this.events.emit('weapon:trail', projectile);
    }
  }

  /** Damages the enemies on the last step's path until the projectile is used up. */
  private applyHits(projectile: Projectile, step: number): void {
    const { weapon, hitPoint, direction, damage, scale } = projectile;
    let enemy = this.findFirstHit(projectile, step);
    while (enemy) {
      // The projectile itself may already be past the enemy at the end of the step.
      hitPoint.copy(enemy.position).addScaledVector(direction, -enemy.radius);
      this.events.emit('weapon:impact', { weapon, position: hitPoint, scale });
      if (weapon.explosion) {
        this.explode(projectile, weapon.explosion);
        this.despawn(projectile);
        return;
      }
      this.combat.strike(enemy, { weapon, damage, direction });
      projectile.hitEnemies.push(enemy);
      if (weapon.bounce && this.bounce(projectile, weapon.bounce.range)) {
        // The rest of the way is up to the next step.
        return;
      }
      if (projectile.remainingPierces === 0) {
        this.despawn(projectile);
        return;
      }
      projectile.remainingPierces--;
      enemy = this.findFirstHit(projectile, step);
    }
  }

  /** Damages everyone around the point of impact, including the enemy that was hit. */
  private explode(
    { weapon, hitPoint, damage, scale }: Projectile,
    { radius, damageMultiplier, shake }: ExplosionDefinition,
  ): void {
    this.events.emit('camera:shake', shake);
    this.combat.strikeAround(hitPoint, radius * scale, {
      weapon,
      damage: damage * damageMultiplier,
    });
  }

  /** Breaks where it comes down, and leaves its puddle there. */
  private land({ weapon, position, damage, scale }: Projectile, zone: ZoneDefinition): void {
    this.events.emit('weapon:impact', { weapon, position, scale });
    this.combat.strikeAround(position, zone.radius * scale, { weapon, damage });
    this.zones.add(weapon, zone, position, damage, scale);
  }

  /** Returns whether there is anybody left to fly on to. */
  private bounce(projectile: Projectile, range: number): boolean {
    const { position, remainingBounces, hitEnemies } = projectile;
    const target =
      remainingBounces > 0
        ? this.combat.findNearest(position, range, (enemy) => !hitEnemies.includes(enemy))
        : null;
    if (!target) {
      return false;
    }
    projectile.bounce(target.position, range);
    return true;
  }

  /**
   * The first enemy on the last step's path that was not hit before. Checks the
   * whole path, because a fast projectile would skip over small enemies.
   */
  private findFirstHit(projectile: Projectile, step: number): Enemy | null {
    const { position, direction, hitEnemies } = projectile;
    let first: Enemy | null = null;
    let firstDistance = Infinity;
    for (const enemy of this.enemies) {
      // Relative to the end of the step, so distances along the path are negative.
      const dx = enemy.position.x - position.x;
      const dz = enemy.position.z - position.z;
      const along = Math.min(0, Math.max(-step, dx * direction.x + dz * direction.z));
      const offsetX = dx - direction.x * along;
      const offsetZ = dz - direction.z * along;
      const reach = enemy.radius + projectile.radius;
      if (
        along < firstDistance &&
        offsetX * offsetX + offsetZ * offsetZ < reach * reach &&
        // Last, because looking up the ground takes the longest.
        Math.abs(projectile.heightBefore(-along) - enemy.position.y) - enemy.radius <
          PROJECTILE_HIT_HEIGHT &&
        !hitEnemies.includes(enemy)
      ) {
        first = enemy;
        firstDistance = along;
      }
    }
    return first;
  }

  private despawn(projectile: Projectile): void {
    if (!projectile.alive) {
      return;
    }
    projectile.alive = false;
    this.active.splice(this.active.indexOf(projectile), 1);
    this.scene.remove(projectile.mesh);
    this.pool.push(projectile);
  }
}
