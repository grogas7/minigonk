import type { BossMoves } from './bosses';
import { PUMPKIN_BURST, SPORE_BURST, URN_BURST } from './hazards';
import type { DeathBlast } from './hazards';
import type { ModelId } from './models';

export type EnemyShot = {
  readonly projectileDamage: number;
  readonly projectileSpeed: number; // Units per second.
  /** Projectiles per shot. Defaults to 1. */
  readonly count?: number;
  /** Angle between the outermost of them; a full turn makes a ring. Defaults to 0. */
  readonly spread?: number; // Radians.
};

/** For enemies that keep their distance and shoot. */
export type RangedAttack = EnemyShot & {
  readonly attackRange: number; // Units to the player that the enemy tries to keep.
  readonly attackCooldown: number; // Seconds between shots.
};

/** Goes on after the hit that has caused it. */
export type Poison = {
  readonly damagePerSecond: number;
  readonly duration: number; // Seconds.
};

/**
 * `mini` bosses come in every stage at even intervals. The one of the `stage` comes once and opens
 * the way out. `hidden` ones wait to be found.
 */
export type BossRank = 'mini' | 'stage' | 'hidden';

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
  /** Of the player, by every contact hit. */
  readonly venom?: Poison;
  /**
   * Flies this far above the ground, over all props, and up a cliff as fast as anywhere else.
   */
  readonly flightHeight?: number; // Units.
  /** How far it strays from the straight way, from side to side. Defaults to 0. */
  readonly weave?: number; // Radians.
  /** Cannot turn or stop at once, so it rolls past those who step aside. */
  readonly isRolling?: boolean;
  /** Enemies that appear together. Defaults to 1. */
  readonly packSize?: number;
  /**
   * No more of them are alive at a time. For those that do not come to the player, or they would
   * use up the limit of the wave and nobody else would appear. Defaults to no limit.
   */
  readonly maxAlive?: number;
  /** Blows up a moment after its death, or at once when it reaches the player. */
  readonly deathBlast?: DeathBlast;
  readonly isElite?: boolean;
  /** Only for bosses, which are in `bosses.ts`. */
  readonly bossRank?: BossRank;
  readonly moves?: BossMoves;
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

/** Better kept at a distance, or in the middle of its friends. */
export const BOOMCAP: EnemyDefinition = {
  id: 'boomcap',
  model: 'boomcap',
  name: 'Boomcap',
  hp: 10,
  speed: 2.4,
  damage: 9,
  contactDamageInterval: 0,
  color: 0xff7a2a,
  size: 0.95,
  xp: 2,
  coins: 2,
  deathBlast: SPORE_BURST,
};

export const WASP: EnemyDefinition = {
  id: 'wasp',
  model: 'wasp',
  name: 'Wasp',
  hp: 3,
  speed: 4.3,
  damage: 2,
  contactDamageInterval: 0,
  color: 0xf2b21c,
  size: 0.62,
  xp: 1,
  coins: 1,
  flightHeight: 0.6,
  weave: 0.8,
  packSize: 6,
};

export const SCORPION: EnemyDefinition = {
  id: 'scorpion',
  model: 'scorpion',
  name: 'Scorpion',
  hp: 10,
  speed: 3.3,
  damage: 3,
  contactDamageInterval: 0,
  color: 0xc98a3a,
  size: 1,
  xp: 1,
  coins: 1,
  venom: { damagePerSecond: 2, duration: 3 },
};

/** Stands where it has appeared, and shoots its thorns in all directions. */
export const CACTUS: EnemyDefinition = {
  id: 'cactus',
  model: 'cactus',
  name: 'Cactus',
  hp: 24,
  speed: 0,
  damage: 5,
  contactDamageInterval: 0.8,
  color: 0x6aa84f,
  size: 1.2,
  xp: 2,
  coins: 2,
  maxAlive: 10,
  ranged: {
    attackRange: 9,
    attackCooldown: 3.2,
    projectileDamage: 4,
    projectileSpeed: 6,
    count: 8,
    spread: Math.PI * 2,
  },
};

export const SKELETON_BALL: EnemyDefinition = {
  id: 'skeleton-ball',
  model: 'skeletonBall',
  name: 'Skeleton Ball',
  hp: 20,
  speed: 6,
  damage: 7,
  contactDamageInterval: 1,
  color: 0xe8dcc0,
  size: 1.15,
  xp: 2,
  coins: 2,
  isRolling: true,
};

/** Hides below its shell. */
export const SCARAB: EnemyDefinition = {
  id: 'scarab',
  model: 'scarab',
  name: 'Scarab',
  hp: 55,
  speed: 1.1,
  damage: 9,
  contactDamageInterval: 0,
  color: 0x1f8f8a,
  size: 1.6,
  xp: 4,
  coins: 3,
};

export const LOCUST: EnemyDefinition = {
  id: 'locust',
  model: 'locust',
  name: 'Locust',
  hp: 3,
  speed: 4.7,
  damage: 2,
  contactDamageInterval: 0,
  color: 0x9db04a,
  size: 0.6,
  xp: 1,
  coins: 1,
  flightHeight: 0.5,
  weave: 1,
  packSize: 7,
};

export const CURSED_URN: EnemyDefinition = {
  id: 'cursed-urn',
  model: 'cursedUrn',
  name: 'Cursed Urn',
  hp: 12,
  speed: 2.2,
  damage: 10,
  contactDamageInterval: 0,
  color: 0xffa53a,
  size: 1,
  xp: 2,
  coins: 2,
  deathBlast: URN_BURST,
};

export const GHOST: EnemyDefinition = {
  id: 'ghost',
  model: 'ghost',
  name: 'Ghost',
  hp: 14,
  speed: 1.6,
  damage: 7,
  contactDamageInterval: 0,
  color: 0xc4dcee,
  size: 1.1,
  xp: 2,
  coins: 2,
  flightHeight: 0.3,
};

export const ZOMBIE: EnemyDefinition = {
  id: 'zombie',
  model: 'zombie',
  name: 'Zombie',
  hp: 15,
  speed: 2.2,
  damage: 6,
  contactDamageInterval: 0,
  color: 0x6f9a55,
  size: 1,
  xp: 1,
  coins: 1,
};

export const BAT: EnemyDefinition = {
  id: 'bat',
  model: 'bat',
  name: 'Bat',
  hp: 4,
  speed: 4.4,
  damage: 2,
  contactDamageInterval: 0,
  color: 0x6b3f7a,
  size: 0.65,
  xp: 1,
  coins: 1,
  flightHeight: 0.55,
  weave: 0.9,
  packSize: 5,
};

export const GRAVEWALKER: EnemyDefinition = {
  id: 'gravewalker',
  model: 'gravewalker',
  name: 'Gravewalker',
  hp: 65,
  speed: 0.95,
  damage: 11,
  contactDamageInterval: 0,
  color: 0x8d90a0,
  size: 1.65,
  xp: 4,
  coins: 3,
};

export const JACK_O_LANTERN: EnemyDefinition = {
  id: 'jack-o-lantern',
  model: 'jackOLantern',
  name: "Jack-o'-lantern",
  hp: 12,
  speed: 2.5,
  damage: 10,
  contactDamageInterval: 0,
  color: 0xffa53a,
  size: 1,
  xp: 2,
  coins: 2,
  deathBlast: PUMPKIN_BURST,
};

/** Lives in the mushroom grove, and is worth the trouble. */
export const MUSHLING: EnemyDefinition = {
  id: 'mushling',
  model: 'mushling',
  name: 'Mushling',
  hp: 14,
  speed: 2.6,
  damage: 4,
  contactDamageInterval: 0,
  color: 0xb06ae0,
  size: 0.9,
  xp: 6,
  coins: 2,
};

/** Slow enough that a fast player gets behind them for a moment. */
export const ENEMY_TURN_SPEED = 5; // Radians per second.
/** How fast rolling enemies change their direction, relative to their speed. */
export const ROLL_ACCELERATION = 1.1; // Per second.
/** How fast those who fly rise over an obstacle and sink again. */
export const CLIMB_SPEED = 7; // Units per second.
/** Swings per second of those who weave. */
export const WEAVE_FREQUENCY = 0.8;
/** Between the members of a pack, when they appear. */
export const PACK_SPACING = 0.9; // Units.

/** How far a ranged enemy lets the distance drift before it starts to walk again. */
export const ATTACK_RANGE_TOLERANCE = 0.5; // Units.

/**
 * The swing or cast of an enemy, whose blow lands or whose projectile leaves in the middle. Only
 * for show: when the player is hit does not depend on it.
 */
export const ENEMY_ATTACK_DURATION = 0.6; // Seconds.

/**
 * Those with a `maxAlive` that are farther away than this are no threat. Instead of another one,
 * the farthest of them then appears next to the player.
 */
export const ROOTED_REACH = 24; // Units.

/** How much a slope slows an enemy down on its way up, compared to its way down. */
export const CLIMB_EFFORT = 1.6;
/**
 * Enemies cannot hit a player whose feet are farther above them than this. Jumping does not dodge
 * them, but a cliff keeps those at its foot away.
 */
export const REACH_ABOVE = 2; // Units.
/** The same for a player below them, such as at the foot of their cliff. */
export const REACH_BELOW = 1.4; // Units.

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
  const { ranged, deathBlast } = definition;
  return {
    ...definition,
    isElite: true,
    name: `Elite ${definition.name}`,
    size: definition.size * ELITE_MULTIPLIERS.size,
    // The leader of the pack comes alone.
    packSize: 1,
    hp: definition.hp * ELITE_MULTIPLIERS.hp,
    damage: definition.damage * ELITE_MULTIPLIERS.damage,
    xp: definition.xp * ELITE_MULTIPLIERS.xp,
    color: ELITE_COLOR,
    ranged: ranged && {
      ...ranged,
      projectileDamage: ranged.projectileDamage * ELITE_MULTIPLIERS.damage,
    },
    deathBlast: deathBlast && {
      ...deathBlast,
      damage: deathBlast.damage * ELITE_MULTIPLIERS.damage,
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
