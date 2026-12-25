/** A camera shake that fades out over its duration. */
export type CameraShake = {
  readonly intensity: number; // Largest offset per axis, in units.
  readonly duration: number; // Seconds.
};

/** A moment of slow motion that gives a hit more weight. */
export type HitStop = {
  readonly factor: number; // On the speed of the game.
  readonly duration: number; // Seconds of real time.
  /** Seconds of real time from its start until the next one with a cooldown. Defaults to 0. */
  readonly cooldown?: number;
};

export type ParticleBurst = {
  readonly minCount: number;
  readonly maxCount: number;
  readonly size: number; // Diameter in units at the start; shrinks to 0.
  readonly speed: number; // Units per second of the fastest particles.
};

export const ENEMY_HIT_FLASH_COLOR = 0xffffff;
export const ENEMY_HIT_FLASH_DURATION = 0.08; // Seconds.
/** Light that the flash adds to the lit color, from 0 to 1. More makes the bloom hide the enemy. */
export const ENEMY_HIT_FLASH_GLOW = 0.3;

export const PLAYER_HIT_SHAKE: CameraShake = { intensity: 0.15, duration: 0.1 };
export const LEVEL_UP_SHAKE: CameraShake = { intensity: 0.15, duration: 0.1 };
export const BOSS_DEATH_SHAKE: CameraShake = { intensity: 0.4, duration: 0.3 };

export const EVOLUTION_SHAKE: CameraShake = { intensity: 0.6, duration: 0.6 };

export const CRIT_HIT_STOP: HitStop = { factor: 0.5, duration: 0.03 };
/**
 * The cooldown keeps a boss fight above 85% of the normal speed with a freshly evolved Plasma
 * Beam and 10% critical hits. 0.15 seconds would only reach 77%.
 */
export const BOSS_HIT_STOP: HitStop = { factor: 0.3, duration: 0.05, cooldown: 0.3 };
export const BOSS_DEATH_HIT_STOP: HitStop = { factor: 0.2, duration: 0.15 };
/** Seen after the evolution screen, which pauses the game at once. */
export const EVOLUTION_HIT_STOP: HitStop = { factor: 0.3, duration: 0.2 };

export const EVOLUTION_FLASH_COLOR = 0xffcc33;
export const EVOLUTION_FLASH_DURATION = 0.6; // Seconds.

export const DAMAGE_NUMBER_LIFETIME = 0.7; // Seconds.
/** When more hits land at once, the oldest numbers are replaced. */
export const MAX_DAMAGE_NUMBERS = 64;
export const DAMAGE_NUMBER_JITTER = 0.4; // Largest random offset per axis, in units.

export const PROJECTILE_EMISSIVE_INTENSITY = 2;
/** Share of white in the glow of the core, which is what makes it look hot. */
export const PROJECTILE_CORE_WHITENESS = 0.15;
export const PROJECTILE_HALO_SCALE = 1.8; // Relative to the projectile.
export const PROJECTILE_HALO_OPACITY = 0.35;

export const PARTICLE_LIFETIME = 0.5; // Seconds.
/** Bursts beyond this many living particles are cut short to protect the frame rate. */
export const MAX_PARTICLES = 512;

export const ENEMY_DEATH_BURST: ParticleBurst = { minCount: 8, maxCount: 12, size: 0.25, speed: 5 };
export const BOSS_DEATH_BURST: ParticleBurst = { minCount: 32, maxCount: 40, size: 0.5, speed: 9 };
export const EVOLUTION_BURST: ParticleBurst = { minCount: 60, maxCount: 70, size: 0.45, speed: 11 };
export const ENEMY_CONTACT_BURST: ParticleBurst = {
  minCount: 4,
  maxCount: 6,
  size: 0.25,
  speed: 5,
};
/** Emitted again and again during a dash, which leaves a trail. */
export const DASH_TRAIL_BURST: ParticleBurst = { minCount: 2, maxCount: 3, size: 0.22, speed: 1.2 };
export const DASH_TRAIL_INTERVAL = 0.03; // Seconds.
export const DASH_TRAIL_COLOR = 0xcfe8ff;
export const PROJECTILE_HIT_BURST: ParticleBurst = {
  minCount: 3,
  maxCount: 4,
  size: 0.12,
  speed: 4,
};

export const CHEST_BURST: ParticleBurst = { minCount: 40, maxCount: 48, size: 0.3, speed: 7 };
export const CHEST_BURST_COLOR = 0xffd24a;
export const SKILL_BURST: ParticleBurst = { minCount: 36, maxCount: 44, size: 0.3, speed: 8 };
/** The fastest particles reach the edge of the explosion, 8 units away, as they disappear. */
export const BOMB_BURST: ParticleBurst = { minCount: 90, maxCount: 100, size: 0.6, speed: 16 };
export const BOMB_SHAKE: CameraShake = { intensity: 0.45, duration: 0.35 };

/** The glowing specks around the player. */
export const FIREFLIES = {
  count: 18,
  radius: 0.05, // Units.
  color: 0xffd36a,
  /** Factor on the color, which makes them glow in the bloom. */
  glow: 5,
  /** They stay within this distance of the player along both axes. */
  range: 16, // Units.
  /** Before the end of the range, where they fade out and in. */
  fadeDistance: 3, // Units.
  minHeight: 0.7, // Units above the ground.
  maxHeight: 3.4,
  speed: 0.45, // Units per second.
  turnSpeed: 0.9, // Radians per second.
  swayHeight: 0.25, // Units up and down.
  swaySpeed: 1.1, // Radians per second.
  pulseSpeed: 0.7, // Radians per second.
};
