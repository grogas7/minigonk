import {
  AURA_IMPACT,
  AURA_TRAIL,
  DRAGON_IMPACT,
  FIREBALL_TRAIL,
  FIRESTAFF_IMPACT,
  FIRESTAFF_SHAKE,
  LASER_IMPACT,
  PLASMA_IMPACT,
  SHOTGUN_IMPACT,
  SHURIKEN_IMPACT,
} from './effects';
import type { CameraShake, ImpactEffect, ParticleBurst } from './effects';
import type { AttackId, ModelId } from './models';
import type { SoundId } from './settings';

/** Purely visual: hits use `projectileRadius`. */
export type ProjectileShape = 'arrow' | 'beam' | 'fireball' | 'shuriken';

type WeaponBase = {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly damage: number; // Per hit.
  readonly fireRate: number; // Shots or pulses per second.
  readonly range: number; // Units.
  readonly color: number;
  /** Held in the player's hand. */
  readonly model: ModelId;
  /** What the player does with it for every shot, and for every pulse that hits someone. */
  readonly attack: AttackId;
  /** Seen and heard wherever the weapon hits something. */
  readonly impact: ImpactEffect;
  readonly impactSound: SoundId;
  /** Left behind by projectiles in flight, and all the time at the rim of an aura. */
  readonly trail?: ParticleBurst;
};

/** An area around the point of impact. */
export type ExplosionDefinition = {
  readonly radius: number; // Units.
  /** Factor on the weapon's damage, for everyone in the area. */
  readonly damageMultiplier: number;
  readonly shake: CameraShake;
};

/** Fires at the nearest enemy in range. */
export type ProjectileWeapon = WeaponBase & {
  readonly kind: 'projectile';
  readonly projectileSpeed: number; // Units per second.
  readonly projectileShape: ProjectileShape;
  /** Of the hit area. Defaults to `PROJECTILE_RADIUS`. */
  readonly projectileRadius?: number; // Units.
  /** Rotation around the vertical axis. Defaults to 0. */
  readonly spin?: number; // Radians per unit of flight.
  /** Projectiles per shot. Defaults to 1. */
  readonly pellets?: number;
  /** Angle in radians between the outermost pellets. */
  readonly spread?: number;
  /** Enemies a projectile passes through; it stops at the next one. Defaults to 0. */
  readonly piercing?: number;
  /** Ends the flight at the first enemy, and replaces the damage of the projectile itself. */
  readonly explosion?: ExplosionDefinition;
  readonly fireSound: SoundId;
};

/** Hits everyone within its range with every pulse, without aiming. */
export type AuraWeapon = WeaponBase & { readonly kind: 'aura' };

export type WeaponDefinition = ProjectileWeapon | AuraWeapon;

/** Between the additional projectiles of a weapon that fires only one by itself. */
export const EXTRA_PROJECTILE_ANGLE = 0.14; // Radians.
/** Factor on the damage of a critical hit. */
export const CRIT_MULTIPLIER = 2;
export const PROJECTILE_RADIUS = 0.15;
/**
 * Projectiles of both sides hit bodies less than this above or below them. Generous, because
 * a height is hard to judge from the camera.
 */
export const PROJECTILE_HIT_HEIGHT = 1; // Units.
export const ARROW_LENGTH = 0.45;
export const ARROW_RADIUS = 0.105;
export const BEAM_LENGTH = 1.4;
export const BEAM_RADIUS = 0.05;
export const FIREBALL_RADIUS = 0.26;
/** From the middle to the tips of the blades. */
export const SHURIKEN_RADIUS = 0.48;

export const AURA: AuraWeapon = {
  id: 'aura',
  name: 'Aura',
  icon: '🌟',
  kind: 'aura',
  damage: 5,
  fireRate: 2.5, // A pulse every 0.4 seconds.
  range: 3,
  color: 0xffb52e,
  model: 'wand',
  attack: 'strike',
  impact: AURA_IMPACT,
  impactSound: 'aura_impact',
  trail: AURA_TRAIL,
};

export const FIRESTAFF: ProjectileWeapon = {
  id: 'firestaff',
  name: 'Firestaff',
  icon: '🔥',
  kind: 'projectile',
  damage: 10,
  fireRate: 1.2,
  range: 12,
  projectileSpeed: 13,
  color: 0xff5a14,
  model: 'staff',
  attack: 'cast',
  projectileShape: 'fireball',
  projectileRadius: FIREBALL_RADIUS,
  spin: 1.2,
  explosion: {
    radius: 2.5,
    damageMultiplier: 1.5,
    shake: FIRESTAFF_SHAKE,
  },
  impact: FIRESTAFF_IMPACT,
  trail: FIREBALL_TRAIL,
  fireSound: 'firestaff_fire',
  impactSound: 'firestaff_impact',
};

export const SHURIKEN: ProjectileWeapon = {
  id: 'shuriken',
  name: 'Shuriken',
  icon: '🌀',
  kind: 'projectile',
  damage: 4,
  fireRate: 4,
  range: 7,
  projectileSpeed: 14,
  color: 0xb9a6ff,
  model: 'dagger',
  attack: 'throw',
  projectileShape: 'shuriken',
  projectileRadius: 0.35,
  spin: 2.2,
  piercing: 2,
  impact: SHURIKEN_IMPACT,
  fireSound: 'shuriken_fire',
  impactSound: 'shuriken_impact',
};

export const SHOTGUN: ProjectileWeapon = {
  id: 'shotgun',
  name: 'Shotgun',
  icon: '🏹',
  kind: 'projectile',
  damage: 5,
  fireRate: 1.5,
  range: 5,
  projectileSpeed: 12,
  color: 0xff6600,
  model: 'crossbow',
  attack: 'shoot',
  projectileShape: 'arrow',
  pellets: 6,
  spread: 0.35,
  impact: SHOTGUN_IMPACT,
  fireSound: 'shotgun_fire',
  impactSound: 'shotgun_impact',
};

export const LASER: ProjectileWeapon = {
  id: 'laser',
  name: 'Laser',
  icon: '🔫',
  kind: 'projectile',
  damage: 1.5,
  fireRate: 8,
  range: 9,
  projectileSpeed: 30,
  color: 0x00ffff,
  model: 'blaster',
  attack: 'shoot',
  projectileShape: 'beam',
  piercing: 2,
  impact: LASER_IMPACT,
  fireSound: 'laser_fire',
  impactSound: 'laser_impact',
};

// Only available through `weaponEvolutions.ts`.
export const PLASMA_BEAM: ProjectileWeapon = {
  id: 'plasma-beam',
  name: 'Plasma Beam',
  icon: '☄️',
  kind: 'projectile',
  damage: 3,
  fireRate: 12,
  range: 12,
  projectileSpeed: 30,
  color: 0xff00ff,
  model: 'blaster',
  attack: 'shoot',
  projectileShape: 'beam',
  piercing: 4,
  impact: PLASMA_IMPACT,
  fireSound: 'plasma_fire',
  impactSound: 'plasma_impact',
};

export const DRAGON_SHOTGUN: ProjectileWeapon = {
  id: 'dragon-shotgun',
  name: 'Dragon Shotgun',
  icon: '🐉',
  kind: 'projectile',
  damage: 8,
  fireRate: 2,
  range: 6,
  projectileSpeed: 12,
  color: 0xff2200,
  model: 'crossbow',
  attack: 'shoot',
  projectileShape: 'arrow',
  pellets: 8,
  spread: 0.5,
  impact: DRAGON_IMPACT,
  fireSound: 'dragon_fire',
  impactSound: 'dragon_impact',
};

const WEAPONS: readonly WeaponDefinition[] = [
  AURA,
  FIRESTAFF,
  SHURIKEN,
  SHOTGUN,
  LASER,
  PLASMA_BEAM,
  DRAGON_SHOTGUN,
];

export function weaponById(id: string): WeaponDefinition {
  const weapon = WEAPONS.find((candidate) => candidate.id === id);
  if (!weapon) {
    throw new Error(`Unknown weapon "${id}"`);
  }
  return weapon;
}
