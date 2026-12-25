import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import {
  ENEMY_PROJECTILE_COLOR,
  ENEMY_PROJECTILE_GLOW,
  ENEMY_PROJECTILE_RADIUS,
  MAX_ENEMY_PROJECTILES,
} from '../data/enemies';
import type { RangedAttack } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import { EnemyProjectile } from '../entities/EnemyProjectile';
import type { GameEvents } from '../entities/GameEvents';

const MAX_DT = 1 / 30;

/**
 * Owns the enemies' projectiles in flight and their pool, and draws them with a single
 * instanced mesh. CollisionSystem and BoundarySystem decide when one ends.
 */
export class EnemyProjectileSystem {
  private readonly events: EventBus<GameEvents>;
  private readonly geometry = new THREE.SphereGeometry(ENEMY_PROJECTILE_RADIUS, 10, 8);
  // Unlit, so that shots stand out from the ground on every side.
  private readonly material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(ENEMY_PROJECTILE_COLOR).multiplyScalar(ENEMY_PROJECTILE_GLOW),
  });
  private readonly mesh = new THREE.InstancedMesh(
    this.geometry,
    this.material,
    MAX_ENEMY_PROJECTILES,
  );
  private readonly active: EnemyProjectile[] = [];
  private readonly pool: EnemyProjectile[] = [];
  private readonly matrix = new THREE.Matrix4();

  constructor(scene: THREE.Scene, events: EventBus<GameEvents>) {
    this.events = events;
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** Live list: it changes as projectiles spawn and despawn. */
  get projectiles(): readonly EnemyProjectile[] {
    return this.active;
  }

  spawn(attack: RangedAttack, shooter: Enemy, target: Readonly<THREE.Vector3>): void {
    if (this.active.length >= MAX_ENEMY_PROJECTILES) {
      return;
    }
    const projectile = this.pool.pop() ?? new EnemyProjectile();
    projectile.reset(attack, shooter, target);
    this.active.push(projectile);
    this.events.emit('enemy:fired', projectile);
  }

  /** Ends the flight of a projectile that hit something. */
  despawn(projectile: EnemyProjectile): void {
    const index = this.active.indexOf(projectile);
    if (index === -1) {
      return;
    }
    this.active.splice(index, 1);
    this.pool.push(projectile);
    this.events.emit('enemy:projectilehit', projectile);
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    this.mesh.count = this.active.length;
    if (this.active.length === 0) {
      return;
    }
    let i = 0;
    for (const { position, direction, speed } of this.active) {
      position.addScaledVector(direction, speed * clampedDt);
      this.mesh.setMatrixAt(i, this.matrix.setPosition(position));
      i++;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
