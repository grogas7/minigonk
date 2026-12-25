import * as THREE from 'three';
import { createBanana } from '../core/createBanana';
import { createShape } from '../core/createShape';
import { createOutlineMaterial } from '../core/inkOutline';
import { mergeParts } from '../core/mergeParts';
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
import { BONE_SHAPE, FLASK_SHAPE } from '../data/shapes';
import {
  ARROW_LENGTH,
  ARROW_RADIUS,
  BANANA_LENGTH,
  BEAM_LENGTH,
  BEAM_RADIUS,
  BONE_LENGTH,
  BULLET_LENGTH,
  BULLET_RADIUS,
  FIREBALL_RADIUS,
  FLASK_HEIGHT,
  ICE_LENGTH,
  ICE_RADIUS,
  LOB_HEIGHT,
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
  /** Shared by all projectiles, and used instead of those that glow in the weapon's color. */
  readonly materials?: { readonly core: THREE.Material; readonly halo: THREE.Material };
};

// Shared by all projectiles. The long shapes are turned from Y to +Z, the flight direction.
const LOOKS: Readonly<Record<ProjectileShape, Look>> = {
  arrow: createLook(
    new THREE.ConeGeometry(ARROW_RADIUS, ARROW_LENGTH, 6).rotateX(Math.PI / 2),
    // Only thickened, so that the halo of a long shape does not stick out far at its ends.
    1.1,
  ),
  // The solid ones lie flat, but tilted against the axis of the spin, or the camera would hardly see
  // them turn.
  banana: createToonLook(createBanana(), BANANA_LENGTH, Math.PI / 2 - 0.3),
  bone: createToonLook(createShape(BONE_SHAPE), BONE_LENGTH, Math.PI / 2 - 0.3),
  flask: createToonLook(createShape(FLASK_SHAPE), FLASK_HEIGHT, 0.5),
  beam: createLook(
    new THREE.CylinderGeometry(BEAM_RADIUS, BEAM_RADIUS, BEAM_LENGTH, 6).rotateX(Math.PI / 2),
    1.1,
  ),
  bullet: createLook(
    new THREE.CapsuleGeometry(BULLET_RADIUS, BULLET_LENGTH, 3, 6).rotateX(Math.PI / 2),
    1.15,
  ),
  ice: createLook(
    new THREE.OctahedronGeometry(1)
      .scale(ICE_RADIUS, ICE_RADIUS, ICE_LENGTH / 2)
      .rotateZ(Math.PI / 4),
    1.25,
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
/** Shorter throws would look like dropping it. */
const MIN_LOB_DISTANCE = 1.5; // Units.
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
  /** Distance left before the projectile expires. */
  remainingRange = 0;
  /** Enemies it can still pass through. */
  remainingPierces = 0;
  /** Enemies it can still fly on to, see `BounceDefinition`. */
  remainingBounces = 0;
  /** Enemies already hit, so that passing through one damages it only once. */
  readonly hitEnemies: Enemy[] = [];
  /** Where the latest hit landed on the enemy's surface. */
  readonly hitPoint = new THREE.Vector3();
  /** Seconds until it leaves the next particle behind, if the weapon has a trail. */
  trailCooldown = 0;
  /** On its way back to the player, see `ReturnFlight`. */
  isReturning = false;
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
  /** Above the ground: where it was launched, or where it is on the way back. */
  private height = 0;
  private travelled = 0;
  /** Length of the arc in which it flies over everyone, or 0. */
  private arcLength = 0;
  /** Units per second squared. Only those that come back are slowed down. */
  private deceleration = 0;
  /** Angle between the flight and the straight way back, at its beginning. */
  private swing = 0;
  /** Distance to the player at the beginning of the way back. */
  private returnDistance = 0;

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

  /** Whether it flies over everyone, and only does something where it lands. */
  get isLobbed(): boolean {
    return this.arcLength > 0;
  }

  /** Whether it has flown as far as it can. */
  get isSpent(): boolean {
    return this.remainingRange <= 0 || this.speed <= 0;
  }

  /**
   * Flies on along `direction` for `dt` seconds, sinking to the height of a shot from the ground.
   * It follows the hills, because the player does not aim and could not avoid shooting into them.
   * Returns the distance covered.
   */
  advance(dt: number): number {
    const distance = this.changeSpeed(-this.deceleration, dt);
    this.remainingRange -= distance;
    this.travelled += distance;
    this.position.addScaledVector(this.direction, distance);
    this.settle(dt);
    return distance;
  }

  /** Flies on toward somebody else, for up to `range` units. */
  bounce(target: Readonly<THREE.Vector3>, range: number): void {
    this.remainingBounces--;
    this.remainingRange = range;
    this.direction.subVectors(target, this.position).setY(0).normalize();
  }

  /** From now on it comes back, and can hit everyone again. */
  turnBack(home: Readonly<THREE.Vector3>): void {
    this.isReturning = true;
    this.speed = 0;
    this.height = Math.max(FLIGHT_HEIGHT, this.height - this.descent * this.travelled);
    this.descent = 0;
    this.returnDistance = this.distanceTo(home);
    this.hitEnemies.length = 0;
  }

  /**
   * Like `advance`, but toward `home`, which can move. Gets faster without a limit, so that it
   * always catches up, and swings back in from the side.
   */
  flyBack(dt: number, home: Readonly<THREE.Vector3>): number {
    const remaining = this.distanceTo(home);
    if (remaining < MIN_DISTANCE) {
      return 0;
    }
    const distance = Math.min(remaining, this.changeSpeed(this.deceleration, dt));
    const swing = this.swing * Math.min(1, remaining / this.returnDistance);
    this.direction.subVectors(home, this.position).setY(0).normalize().applyAxisAngle(UP, swing);
    this.position.addScaledVector(this.direction, distance);
    // Climbs up to a player in the air.
    const homeHeight = home.y - this.terrain.getHeightAt(home.x, home.z);
    this.height += (homeHeight - this.height) * (distance / remaining);
    this.settle(dt);
    return distance;
  }

  /** On the ground plane. */
  distanceTo({ x, z }: Readonly<THREE.Vector3>): number {
    return Math.hypot(this.position.x - x, this.position.z - z);
  }

  /** The Y it had `distance` units ago. */
  heightBefore(distance: number): number {
    const { position, direction } = this;
    const ground = this.terrain.getHeightAt(
      position.x - direction.x * distance,
      position.z - direction.z * distance,
    );
    const travelled = this.travelled - distance;
    if (this.isLobbed) {
      // From the hand to the ground, over a parabola in between.
      const share = Math.min(1, travelled / this.arcLength);
      const arc = 4 * LOB_HEIGHT * this.arcLength * share * (1 - share);
      return ground + this.height * (1 - share) + arc;
    }
    return ground + Math.max(FLIGHT_HEIGHT, this.height - this.descent * travelled);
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
    this.isReturning = false;
    this.scale = stats.areaSize;
    this.mesh.scale.setScalar(this.scale);
    this.radius = (weapon.projectileRadius ?? PROJECTILE_RADIUS) * this.scale;
    this.speed = weapon.projectileSpeed;
    this.damage = stats.damageOf(weapon);
    this.remainingRange = stats.rangeOf(weapon);
    // Brings it to a stop right at the end of its range.
    this.deceleration = weapon.returnFlight ? this.speed ** 2 / (2 * this.remainingRange) : 0;
    // Outward on both sides of a fan.
    this.swing = (weapon.returnFlight?.swing ?? 0) * (angle < 0 ? -1 : 1);
    this.remainingPierces = weapon.piercing ?? 0;
    this.remainingBounces = weapon.bounce?.count ?? 0;
    this.hitEnemies.length = 0;
    this.trailCooldown = 0;
    const { geometry, halo, materials, emissiveIntensity, coreColor } =
      LOOKS[weapon.projectileShape];
    this.mesh.geometry = geometry;
    this.mesh.material = materials?.core ?? this.material;
    this.halo.geometry = halo;
    this.halo.material = materials?.halo ?? this.haloMaterial;
    this.material.color.set(coreColor ?? weapon.color);
    // Intensity alone would change nothing for a pure color, whose channels are already
    // either 0 or at their maximum.
    this.material.emissive.copy(this.material.color).lerp(WHITE, PROJECTILE_CORE_WHITENESS);
    this.material.emissiveIntensity = emissiveIntensity;
    this.haloMaterial.color.set(weapon.color);
    this.position.copy(origin);
    this.height = origin.y - this.terrain.getHeightAt(origin.x, origin.z);
    this.travelled = 0;
    this.direction.subVectors(target, origin).setY(0);
    const distance = this.direction.length();
    // A shot from the air must be down at the target, or it would seem to miss it.
    // Straight below there is no distance, but it still has to come down.
    this.descent =
      Math.max(0, this.height - FLIGHT_HEIGHT) / Math.max(distance, MIN_DISTANCE);
    this.direction.normalize().applyAxisAngle(UP, angle);
    this.arcLength = 0;
    if (weapon.zone) {
      this.arcLength = Math.max(MIN_LOB_DISTANCE, Math.min(distance, this.remainingRange));
      this.remainingRange = this.arcLength;
    }
    this.mesh.rotation.y = Math.atan2(this.direction.x, this.direction.z);
    this.alive = true;
  }

  /** The geometries are shared, so only its own materials are released. */
  dispose(): void {
    this.material.dispose();
    this.haloMaterial.dispose();
  }

  /**
   * Returns the distance covered meanwhile. The mean of both speeds makes a flight equally long at
   * every frame rate.
   */
  private changeSpeed(acceleration: number, dt: number): number {
    const previousSpeed = this.speed;
    this.speed += acceleration * dt;
    return Math.max(0, ((previousSpeed + this.speed) / 2) * dt);
  }

  /** Puts it at its height above the ground, and turns it. */
  private settle(dt: number): void {
    const { projectileSpeed, spin = 0 } = this.weapon;
    this.position.y = this.heightBefore(0);
    // Not by the distance, or a boomerang would stand still where it turns back.
    this.mesh.rotation.y += projectileSpeed * spin * dt;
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

/**
 * Drawn like the characters, with an outline instead of a halo. The object is one unit tall, and
 * `tilt` turns it over, in radians.
 */
function createToonLook(object: THREE.Object3D, size: number, tilt: number): Look {
  object.rotation.x = tilt;
  object.scale.setScalar(size);
  const { geometry, material } = mergeParts(new THREE.Group().add(object));
  return {
    geometry,
    halo: geometry,
    emissiveIntensity: 0,
    materials: { core: material, halo: createOutlineMaterial() },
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
