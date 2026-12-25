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
  readonly lifetime?: number; // Seconds. Defaults to `PARTICLE_LIFETIME`.
  /** Units per second squared, downward; negative ones make the particles rise. Defaults to 0. */
  readonly gravity?: number;
  /** Length along the flight relative to the width, for sparks. Defaults to 1. */
  readonly stretch?: number;
  /** Factor on the color. More than 1 makes the particles glow in the bloom. Defaults to 1. */
  readonly glow?: number;
  /** Instead of the color of what the burst comes from. */
  readonly color?: number;
};

/** A shape of light that grows to its full size while it fades. */
export type LightEffect = {
  readonly radius: number; // Units.
  readonly duration: number; // Seconds.
  readonly glow: number; // Factor on the color, which is added to what is behind.
  /** Instead of the color of the weapon. */
  readonly color?: number;
};

/** What is seen where a weapon hits. */
export type ImpactEffect = {
  readonly bursts: readonly ParticleBurst[];
  /** A ball of light. */
  readonly flash?: LightEffect;
  /** A ring along the ground. */
  readonly shockwave?: LightEffect;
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
/**
 * Further hits on enemies get none, or no number would stay long enough to be read. Each of them is
 * a layer of the page: with 64, a late weapon in a crowd cost a fifth of the frame rate.
 */
export const MAX_DAMAGE_NUMBERS = 40;
export const DAMAGE_NUMBER_JITTER = 0.4; // Largest random offset per axis, in units.

export const PROJECTILE_EMISSIVE_INTENSITY = 2;
/** Share of white in the glow of the core, which is what makes it look hot. */
export const PROJECTILE_CORE_WHITENESS = 0.15;
export const PROJECTILE_HALO_SCALE = 1.8; // Relative to the projectile.
export const PROJECTILE_HALO_OPACITY = 0.35;
export const FIREBALL_CORE_COLOR = 0xffb347;
/** Weaker than the others, so that the blades still look like steel. */
export const SHURIKEN_EMISSIVE_INTENSITY = 0.55;
/** Seconds between the particles of a weapon's trail. */
export const WEAPON_TRAIL_INTERVAL = 0.025;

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
/** Of the enemies' projectiles; the weapons of the player have an `ImpactEffect` each. */
export const ENEMY_PROJECTILE_HIT_BURST: ParticleBurst = {
  minCount: 3,
  maxCount: 4,
  size: 0.12,
  speed: 4,
};

/** Embers that rise from everyone the aura burns. */
export const AURA_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 2, maxCount: 3, size: 0.17, speed: 1.6, lifetime: 0.6, gravity: -5, glow: 2.2 },
  ],
};
export const AURA_TRAIL: ParticleBurst = {
  minCount: 1,
  maxCount: 1,
  size: 0.13,
  speed: 0.5,
  lifetime: 0.9,
  gravity: -2.2,
  glow: 2.2,
};

/** Fills the area of the explosion, which `FIRESTAFF` in `weapons.ts` sets to 2.5 units. */
export const FIRESTAFF_IMPACT: ImpactEffect = {
  bursts: [
    // Sparks that fly beyond the fire and fall.
    {
      minCount: 16,
      maxCount: 20,
      size: 0.09,
      speed: 13,
      lifetime: 0.55,
      gravity: 20,
      stretch: 5,
      glow: 4,
      color: 0xffb347,
    },
    // Flames.
    { minCount: 9, maxCount: 11, size: 0.5, speed: 5, lifetime: 0.4, gravity: -4, glow: 1.8 },
    // Smoke.
    {
      minCount: 5,
      maxCount: 6,
      size: 0.6,
      speed: 4,
      lifetime: 0.8,
      gravity: -2,
      color: 0x5c5048,
    },
  ],
  flash: { radius: 2.5, duration: 0.26, glow: 2.6 },
  shockwave: { radius: 2.9, duration: 0.34, glow: 2.2, color: 0xffa24d },
};
export const FIREBALL_TRAIL: ParticleBurst = {
  minCount: 1,
  maxCount: 2,
  size: 0.26,
  speed: 0.9,
  lifetime: 0.35,
  gravity: -3,
  glow: 1.8,
};
/** Short and weak, because it comes with every shot that hits. */
export const FIRESTAFF_SHAKE: CameraShake = { intensity: 0.13, duration: 0.14 };

/** Thin steel sparks. */
export const SHURIKEN_IMPACT: ImpactEffect = {
  bursts: [
    {
      minCount: 4,
      maxCount: 5,
      size: 0.05,
      speed: 9,
      lifetime: 0.22,
      gravity: 8,
      stretch: 9,
      glow: 3,
      color: 0xe6e0ff,
    },
  ],
  flash: { radius: 0.55, duration: 0.1, glow: 1.6 },
};

/** Heavy splinters that drop to the ground. */
export const SHOTGUN_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 3, maxCount: 4, size: 0.15, speed: 5.5, lifetime: 0.45, gravity: 22, glow: 1.4 },
  ],
};

/** A small ring, without splinters. */
export const LASER_IMPACT: ImpactEffect = {
  bursts: [{ minCount: 1, maxCount: 2, size: 0.09, speed: 3, lifetime: 0.25, glow: 2 }],
  shockwave: { radius: 0.75, duration: 0.16, glow: 1.4 },
};

/** Bits of banana. */
export const BANANARANG_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 3, maxCount: 4, size: 0.16, speed: 5, lifetime: 0.4, gravity: 18, glow: 1.2 },
    { minCount: 1, maxCount: 2, size: 0.12, speed: 4, lifetime: 0.4, gravity: 18, color: 0xfff3c4 },
  ],
};

/** Drops of plasma that float upward out of a ball of light. */
export const PLASMA_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 2, maxCount: 3, size: 0.2, speed: 1.8, lifetime: 0.5, gravity: -7, glow: 2 },
  ],
  flash: { radius: 0.85, duration: 0.14, glow: 1.3 },
};

/** Puffs of fire. */
export const DRAGON_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 2, maxCount: 3, size: 0.32, speed: 2.6, lifetime: 0.4, gravity: -6, glow: 2.2 },
    {
      minCount: 1,
      maxCount: 2,
      size: 0.07,
      speed: 8,
      lifetime: 0.35,
      gravity: 16,
      stretch: 5,
      glow: 4,
      color: 0xffb347,
    },
  ],
  // Weak, because the flashes of all pellets add up.
  flash: { radius: 0.8, duration: 0.16, glow: 0.4 },
};
/** Further flashes and shockwaves are left out while this many of the same kind are visible. */
export const MAX_IMPACT_LIGHTS = 64;

/** The field of the aura, on the ground around the player. */
export const AURA_FIELD = {
  /** Above the ground, which its triangles do not follow exactly. */
  lift: 0.09, // Units.
  /** Of the area, from 0 to 1; the rim is almost solid. */
  opacity: 0.16,
  rimOpacity: 0.85,
  /** Factor on the color of the rim, which makes it glow in the bloom. */
  glow: 1.7,
  /** Of the light that runs from the player to the rim with every pulse. */
  waveOpacity: 0.5,
  spin: 0.5, // Radians per second of the marks inside the rim.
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
