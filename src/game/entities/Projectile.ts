import * as THREE from 'three';
import type { PlayerStats } from '../core/PlayerStats';
import type { Terrain } from '../core/Terrain';
import {
  FIREBALL_CORE_COLOR,
  PROJECTILE_CORE_WHITENESS,
  PROJECTILE_EMISSIVE_INTENSITY,
  PROJECTILE_HALO_OPACITY,
  PROJECTILE_HALO_SCALE,
  SHURIKEN_EMISSIVE_INTENSITY,
} from '../data/effects';
import { PLAYER_SIZE } from '../data/player';
import {
  ARROW_LENGTH,
  ARROW_RADIUS,
  BEAM_LENGTH,
  BEAM_RADIUS,
  FIREBALL_RADIUS,
  PROJECTILE_RADIUS,
  SHURIKEN_RADIUS,
} from '../data/weapons';
import type { ProjectileShape, ProjectileWeapon } from '../data/weapons';
import type { Enemy } from './Enemy';

type Look = {
  readonly geometry: THREE.BufferGeometry;
  /** Transparent, around the geometry. */
  readonly halo: THREE.BufferGeometry;
  readonly emissiveIntensity: number;
  /** Of the middle, if it differs from the color of the weapon. */
  readonly coreColor?: number;
};

// Shared by all projectiles. The long shapes are turned from Y to +Z, the flight direction.
const LOOKS: Readonly<Record<ProjectileShape, Look>> = {
  arrow: createLook(
    new THREE.ConeGeometry(ARROW_RADIUS, ARROW_LENGTH, 6).rotateX(Math.PI / 2),
    // Only thickened, so that the halo of a long shape does not stick out far at its ends.
    1.1,
  ),
  beam: createLook(
    new THREE.CylinderGeometry(BEAM_RADIUS, BEAM_RADIUS, BEAM_LENGTH, 6).rotateX(Math.PI / 2),
    1.1,
  ),
  // Coarse enough that its spin makes it flicker.
  fireball: {
    ...createLook(new THREE.IcosahedronGeometry(FIREBALL_RADIUS, 1), PROJECTILE_HALO_SCALE),
    coreColor: FIREBALL_CORE_COLOR,
  },
  shuriken: {
    geometry: createShuriken(),
    // The blur of the blades.
    halo: new THREE.CylinderGeometry(SHURIKEN_RADIUS, SHURIKEN_RADIUS, 0.02, 20),
    emissiveIntensity: SHURIKEN_EMISSIVE_INTENSITY,
  },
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
  /** The weapon that fired it. */
  weapon: ProjectileWeapon;
  /** Of the hit area. */
  radius = PROJECTILE_RADIUS;
  speed = 0;
  /** Factor on its size, and on that of its explosion and effects. */
  scale = 1;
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
  /** Seconds until it leaves the next particle behind, if the weapon has a trail. */
  trailCooldown = 0;
  alive = false;

  // Emissive, so shots glow in their own color from every angle.
  private readonly material = new THREE.MeshLambertMaterial();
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

  constructor(weapon: ProjectileWeapon, terrain: Terrain) {
    this.weapon = weapon;
    this.terrain = terrain;
    const { geometry, halo } = LOOKS[weapon.projectileShape];
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.halo = new THREE.Mesh(halo, this.haloMaterial);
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
    this.mesh.rotation.y += distance * (this.weapon.spin ?? 0);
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
    weapon: ProjectileWeapon,
    stats: Readonly<PlayerStats>,
    origin: THREE.Vector3,
    target: THREE.Vector3,
    angle: number,
  ): void {
    this.weapon = weapon;
    this.scale = stats.areaSize;
    this.mesh.scale.setScalar(this.scale);
    this.radius = (weapon.projectileRadius ?? PROJECTILE_RADIUS) * this.scale;
    this.speed = weapon.projectileSpeed;
    this.damage = stats.hitDamage;
    this.critChance = stats.critChance;
    this.remainingRange = stats.range;
    this.remainingPierces = weapon.piercing ?? 0;
    this.hitEnemies.length = 0;
    this.trailCooldown = 0;
    const { geometry, halo, emissiveIntensity, coreColor } = LOOKS[weapon.projectileShape];
    this.mesh.geometry = geometry;
    this.halo.geometry = halo;
    this.material.color.set(coreColor ?? weapon.color);
    // Intensity alone would change nothing for a pure color, whose channels are already
    // either 0 or at their maximum.
    this.material.emissive.copy(this.material.color).lerp(WHITE, PROJECTILE_CORE_WHITENESS);
    this.material.emissiveIntensity = emissiveIntensity;
    this.haloMaterial.color.set(weapon.color);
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

/** With a halo of the same shape, thicker and `lengthScale` times as long. */
function createLook(geometry: THREE.BufferGeometry, lengthScale: number): Look {
  return {
    geometry,
    halo: geometry.clone().scale(PROJECTILE_HALO_SCALE, PROJECTILE_HALO_SCALE, lengthScale),
    emissiveIntensity: PROJECTILE_EMISSIVE_INTENSITY,
  };
}

/** A flat star with four bent blades and a hole in the middle. */
function createShuriken(): THREE.BufferGeometry {
  const blades = 4;
  const shape = new THREE.Shape();
  for (let i = 0; i < blades; i++) {
    const angle = (i / blades) * Math.PI * 2;
    const notch = angle + (Math.PI / blades) * 1.45;
    const tipX = Math.cos(angle) * SHURIKEN_RADIUS;
    const tipY = Math.sin(angle) * SHURIKEN_RADIUS;
    if (i === 0) {
      shape.moveTo(tipX, tipY);
    } else {
      shape.lineTo(tipX, tipY);
    }
    // Closer to the next tip than to this one, which bends the blades.
    shape.lineTo(
      Math.cos(notch) * SHURIKEN_RADIUS * 0.36,
      Math.sin(notch) * SHURIKEN_RADIUS * 0.36,
    );
  }
  shape.holes.push(new THREE.Path().absarc(0, 0, SHURIKEN_RADIUS * 0.14, 0, Math.PI * 2, true));
  const thickness = 0.07;
  return (
    new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 6 })
      .translate(0, 0, -thickness / 2)
      .rotateX(-Math.PI / 2)
      // Tilted against the axis of the spin, or the camera would hardly see it turn.
      .rotateX(0.3)
  );
}
