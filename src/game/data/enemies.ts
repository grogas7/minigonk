import type { ModelId } from './models';

/** For enemies that keep their distance and shoot. */
export type RangedAttack = {
  readonly attackRange: number; // Units to the player that the enemy tries to keep.
  readonly attackCooldown: number; // Seconds between shots.
  readonly projectileDamage: number;
  readonly projectileSpeed: number; // Units per second.
};

export type EnemyDefinition = {
  readonly id: string;
  readonly model: ModelId;
  readonly name: string;
  readonly hp: number;
  readonly speed: number; // Units per second.
  readonly damage: number;
  /** Seconds between contact hits. 0 means the enemy is used up by its first hit. */
  readonly contactDamageInterval: number;
  /** Of its particles, and of the primitive shape shown when the model is missing. */
  readonly color: number;
  readonly size: number; // Diameter in units.
  readonly xp: number; // Dropped on death.
  readonly coins: number; // Earned per kill.
  /** Without it the enemy walks into the player. */
  readonly ranged?: RangedAttack;
  readonly isElite?: boolean;
};

export const SLIME: EnemyDefinition = {
  id: 'slime',
  model: 'slime',
  name: 'Slime',
  hp: 12,
  speed: 2,
  damage: 5,
  contactDamageInterval: 0,
  color: 0xe8d5b5,
  size: 0.96,
  xp: 1,
  coins: 1,
};

export const RUNNER: EnemyDefinition = {
  id: 'runner',
  model: 'runner',
  name: 'Runner',
  hp: 5,
  speed: 4,
  damage: 3,
  contactDamageInterval: 0,
  color: 0xa8263c,
  size: 0.6,
  xp: 1,
  coins: 1,
};

export const TANK: EnemyDefinition = {
  id: 'tank',
  model: 'tank',
  name: 'Tank',
  hp: 40,
  speed: 1,
  damage: 10,
  contactDamageInterval: 0,
  color: 0x9aa3ad,
  size: 1.68,
  xp: 3,
  coins: 3,
};

export const SHOOTER: EnemyDefinition = {
  id: 'shooter',
  model: 'shooter',
  name: 'Shooter',
  hp: 8,
  speed: 2,
  damage: 6,
  contactDamageInterval: 0,
  color: 0xcc44cc,
  size: 1.08,
  xp: 2,
  coins: 2,
  ranged: { attackRange: 10, attackCooldown: 2, projectileDamage: 4, projectileSpeed: 8 },
};

export const BOSS: EnemyDefinition = {
  id: 'boss',
  model: 'boss',
  name: 'Boss',
  hp: 100,
  speed: 1.5,
  damage: 15,
  contactDamageInterval: 1,
  color: 0xcc2222,
  size: 2.4,
  xp: 20,
  coins: 20,
};

/** Everything but the bosses. Each of them can also appear as an elite. */
export const REGULAR_ENEMIES: readonly EnemyDefinition[] = [SLIME, RUNNER, TANK, SHOOTER];

/** How far a ranged enemy lets the distance drift before it starts to walk again. */
export const ATTACK_RANGE_TOLERANCE = 0.5; // Units.

/**
 * The swing or cast of an enemy, whose blow lands or whose projectile leaves in the middle. Only
 * for show: when the player is hit does not depend on it.
 */
export const ENEMY_ATTACK_DURATION = 0.6; // Seconds.

/** Enemies cannot hit a player who stands more than this above them. */
export const MELEE_REACH_HEIGHT = 0.75; // Units.
/** Jumping does not dodge enemies, but a player falling from a platform is out of reach above this. */
export const AIR_REACH_HEIGHT = 2; // Units.
/** Enemies walk through the foot of a ramp up to this height, and around the rest of it. */
export const ENEMY_RAMP_HEIGHT = 0.5; // Units.

/** Enemies that cannot reach the player circle the platform at this distance from its corners. */
export const ORBIT_MARGIN = 0.8; // Units.
/** How far ahead on the circle they aim. */
export const ORBIT_LEAD = 0.5; // Radians.

/** Keeps enemies from standing inside each other. */
export const ENEMY_SEPARATION = {
  /** Space that two of them want between their middles, as a share of both radii together. */
  spacing: 0.95,
  /**
   * Fastest they move apart, as a share of their own speed. Below 1, or a crowd could hold
   * someone back for good.
   */
  speed: 0.7,
};

export const ENEMY_PROJECTILE_RADIUS = 0.2; // Units.
export const ENEMY_PROJECTILE_COLOR = 0xff2a1a;
/** Brightness of the projectiles. Red alone is too dark to reach the threshold of the bloom. */
export const ENEMY_PROJECTILE_GLOW = 3.5;
/** No enemy shoots while this many projectiles are in the air. */
export const MAX_ENEMY_PROJECTILES = 256;

/** Chance of every regular spawn to be an elite, unless enough of them are alive. */
export const ELITE_CHANCE = 0.1;
export const MAX_ELITES = 2;
export const ELITE_COLOR = 0xffcc00;
/** Strength of the golden glow, from 0 to 1. A strong one hides the steps of the toon shading. */
export const ELITE_GLOW = 0.2;
/** Factors on the values of the regular enemy. */
export const ELITE_MULTIPLIERS = { size: 1.5, hp: 2, damage: 1.5, xp: 3 };

/** The elite variant of a regular enemy. */
export function eliteOf(definition: EnemyDefinition): EnemyDefinition {
  const { ranged } = definition;
  return {
    ...definition,
    isElite: true,
    name: `Elite ${definition.name}`,
    size: definition.size * ELITE_MULTIPLIERS.size,
    hp: definition.hp * ELITE_MULTIPLIERS.hp,
    damage: definition.damage * ELITE_MULTIPLIERS.damage,
    xp: definition.xp * ELITE_MULTIPLIERS.xp,
    color: ELITE_COLOR,
    ranged: ranged && {
      ...ranged,
      projectileDamage: ranged.projectileDamage * ELITE_MULTIPLIERS.damage,
    },
  };
}

/** A boss that lives for too long keeps getting stronger until it dies. */
export const BOSS_ENRAGE = {
  delay: 90, // Seconds from the spawn to the first step.
  interval: 10, // Seconds between further steps.
  /** Added by every step, as shares of the original values. */
  damageStep: 0.25,
  speedStep: 0.1,
  color: 0xff1500,
  /** Strength of the red glow, which every step increases up to the maximum. */
  glowStep: 0.04,
  maxGlow: 0.2,
};
