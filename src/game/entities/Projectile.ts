import * as THREE from 'three';
import type { PlayerStats } from '../core/PlayerStats';
import type { Terrain } from '../core/Terrain';
import {
  PROJECTILE_CORE_WHITENESS,
  PROJECTILE_EMISSIVE_INTENSITY,
  PROJECTILE_HALO_OPACITY,
  PROJECTILE_HALO_SCALE,
} from '../data/effects';
import { PLAYER_SIZE } from '../data/player';
import { ARROW_LENGTH, BEAM_LENGTH, BEAM_RADIUS, PROJECTILE_RADIUS } from '../data/weapons';
import type { ProjectileShape, WeaponDefinition } from '../data/weapons';
import type { Enemy } from './Enemy';

// Shared by all projectiles. The long shapes are turned from Y to +Z, the flight direction.
const GEOMETRIES: Readonly<Record<ProjectileShape, THREE.BufferGeometry>> = {
  ball: new THREE.SphereGeometry(PROJECTILE_RADIUS, 8, 6),
  arrow: new THREE.ConeGeometry(PROJECTILE_RADIUS * 0.7, ARROW_LENGTH, 6).rotateX(Math.PI / 2),
  beam: new THREE.CylinderGeometry(BEAM_RADIUS, BEAM_RADIUS, BEAM_LENGTH, 6).rotateX(Math.PI / 2),
};
const WHITE = new THREE.Color(0xffffff);
/** Keeps the descent toward a target straight below finite. */
const MIN_DISTANCE = 0.01; // Units.
const UP = new THREE.Vector3(0, 1, 0);
/** Above the ground, of a shot by a player who stands on it. */
const FLIGHT_HEIGHT = PLAYER_SIZE / 2; // Units.

export class Projectile {
  readonly mesh: THREE.Mesh;
  readonly direction = new THREE.Vector3();
  readonly radius = PROJECTILE_RADIUS;
  speed = 0;
  damage = 0;
  /** From 0 to 1. */
  critChance = 0;
  /** Distance left before the projectile expires. */
  remainingRange = 0;
  /** Enemies it can still pass through. */
  remainingPierces = 0;
  /** Enemies already hit, so that passing through one damages it only once. */
  readonly hitEnemies: Enemy[] = [];
  /** Where the latest hit landed on the enemy's surface. */
  readonly hitPoint = new THREE.Vector3();
  color = 0;
  alive = false;

  // Emissive, so shots glow in their own color from every angle.
  private readonly material = new THREE.MeshLambertMaterial({
    emissiveIntensity: PROJECTILE_EMISSIVE_INTENSITY,
  });
  private readonly haloMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: PROJECTILE_HALO_OPACITY,
    blending: THREE.AdditiveBlending,
    // Additive, so fog would make distant halos brighter instead of fainter.
    fog: false,
    // Overlapping halos must not cut into each other.
    depthWrite: false,
  });

  private readonly halo: THREE.Mesh;
  private readonly terrain: Terrain;
  /** Units the projectile sinks per unit of flight. */
  private descent = 0;
  /** Above the ground. */
  private launchHeight = 0;
  private travelled = 0;

  constructor(terrain: Terrain) {
    this.terrain = terrain;
    this.mesh = new THREE.Mesh(GEOMETRIES.ball, this.material);
    // Purely visual: hits still use `radius`.
    this.halo = new THREE.Mesh(GEOMETRIES.ball, this.haloMaterial);
    this.mesh.add(this.halo);
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  /**
   * Flies on along `direction`, sinking to the height of a shot from the ground. It follows the
   * hills, because the player does not aim and could not avoid shooting into them.
   */
  advance(distance: number): void {
    this.position.addScaledVector(this.direction, distance);
    this.travelled += distance;
    this.position.y = this.heightBefore(0);
  }

  /** The Y it had `distance` units ago. */
  heightBefore(distance: number): number {
    const { position, direction } = this;
    const ground = this.terrain.getHeightAt(
      position.x - direction.x * distance,
      position.z - direction.z * distance,
    );
    return (
      ground +
      Math.max(FLIGHT_HEIGHT, this.launchHeight - this.descent * (this.travelled - distance))
    );
  }

  /**
   * Prepares a new or pooled projectile for a shot along the ground plane,
   * turned away from the target by `angle` radians.
   */
  reset(
    weapon: WeaponDefinition,
    stats: Readonly<PlayerStats>,
    origin: THREE.Vector3,
    target: THREE.Vector3,
    angle: number,
  ): void {
    this.speed = stats.projectileSpeed;
    this.damage = stats.damage * (1 + stats.fireDamage);
    this.critChance = stats.critChance;
    this.remainingRange = stats.range;
    this.remainingPierces = weapon.piercing ?? 0;
    this.hitEnemies.length = 0;
    this.color = weapon.color;
    this.material.color.set(weapon.color);
    // Intensity alone would change nothing for a pure color, whose channels are already
    // either 0 or at their maximum.
    this.material.emissive.set(weapon.color).lerp(WHITE, PROJECTILE_CORE_WHITENESS);
    this.haloMaterial.color.set(weapon.color);
    const geometry = GEOMETRIES[weapon.projectileShape];
    this.mesh.geometry = geometry;
    this.halo.geometry = geometry;
    // Only thickened, so that the halo of a long shape does not stick out far at its ends.
    this.halo.scale.set(
      PROJECTILE_HALO_SCALE,
      PROJECTILE_HALO_SCALE,
      weapon.projectileShape === 'ball' ? PROJECTILE_HALO_SCALE : 1.1,
    );
    this.position.copy(origin);
    this.launchHeight = origin.y - this.terrain.getHeightAt(origin.x, origin.z);
    this.travelled = 0;
    this.direction.subVectors(target, origin).setY(0);
    const distance = this.direction.length();
    // A shot from the air or a platform must be down at the target, or it would seem to miss it.
    // Straight below there is no distance, but it still has to come down.
    this.descent =
      Math.max(0, this.launchHeight - FLIGHT_HEIGHT) / Math.max(distance, MIN_DISTANCE);
    this.direction.normalize().applyAxisAngle(UP, angle);
    this.mesh.rotation.y = Math.atan2(this.direction.x, this.direction.z);
    this.alive = true;
  }

  /** The geometries are shared, so only the materials are released. */
  dispose(): void {
    this.material.dispose();
    this.haloMaterial.dispose();
  }
}
