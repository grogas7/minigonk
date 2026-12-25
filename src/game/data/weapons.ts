/** Purely visual: every projectile hits with `PROJECTILE_RADIUS`. */
export type ProjectileShape = 'ball' | 'arrow' | 'beam';

export type WeaponDefinition = {
  readonly id: string;
  readonly name: string;
  /** Damage, fire rate and range fall back to the character's, see `characters.ts`. */
  readonly damage?: number; // Per projectile.
  readonly fireRate?: number; // Shots per second.
  readonly range?: number; // Units.
  readonly projectileSpeed: number; // Units per second.
  readonly color: number;
  readonly projectileShape: ProjectileShape;
  /** Projectiles per shot. Defaults to 1. */
  readonly pellets?: number;
  /** Angle in radians between the outermost pellets. */
  readonly spread?: number;
  /** Enemies a projectile passes through; it stops at the next one. Defaults to 0. */
  readonly piercing?: number;
};

/** Factor on the damage of a critical hit. */
export const CRIT_MULTIPLIER = 2;
export const PROJECTILE_RADIUS = 0.15;
/**
 * Projectiles of both sides hit bodies less than this above or below them. Generous, because
 * a height is hard to judge from the camera.
 */
export const PROJECTILE_HIT_HEIGHT = 1; // Units.
export const ARROW_LENGTH = 0.45;
export const BEAM_LENGTH = 1.4;
export const BEAM_RADIUS = 0.05;

export const PISTOL: WeaponDefinition = {
  id: 'pistol',
  name: 'Pistol',
  projectileSpeed: 15,
  color: 0xffff00,
  projectileShape: 'ball',
};

export const SHOTGUN: WeaponDefinition = {
  id: 'shotgun',
  name: 'Shotgun',
  damage: 5,
  fireRate: 1.5,
  range: 5,
  projectileSpeed: 12,
  color: 0xff6600,
  projectileShape: 'arrow',
  pellets: 6,
  spread: 0.35,
};

export const LASER: WeaponDefinition = {
  id: 'laser',
  name: 'Laser',
  damage: 1.5,
  fireRate: 8,
  range: 9,
  projectileSpeed: 30,
  color: 0x00ffff,
  projectileShape: 'beam',
  piercing: 2,
};

// Only available through `weaponEvolutions.ts`.
export const PLASMA_BEAM: WeaponDefinition = {
  id: 'plasma-beam',
  name: 'Plasma Beam',
  damage: 3,
  fireRate: 12,
  range: 12,
  projectileSpeed: 30,
  color: 0xff00ff,
  projectileShape: 'beam',
  piercing: 4,
};

export const DRAGON_SHOTGUN: WeaponDefinition = {
  id: 'dragon-shotgun',
  name: 'Dragon Shotgun',
  damage: 8,
  fireRate: 2,
  range: 6,
  projectileSpeed: 12,
  color: 0xff2200,
  projectileShape: 'arrow',
  pellets: 8,
  spread: 0.5,
};

const WEAPONS: readonly WeaponDefinition[] = [
  PISTOL,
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
