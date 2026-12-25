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
/** A puff of gold. */
export const REVOLVER_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 3, maxCount: 4, size: 0.07, speed: 8, lifetime: 0.22, stretch: 6, glow: 3 },
  ],
  flash: { radius: 0.5, duration: 0.09, glow: 1.8 },
};

/** Splinters of bone. */
export const BONE_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 4, maxCount: 5, size: 0.14, speed: 5.5, lifetime: 0.4, gravity: 18, color: 0xf1e8d2 },
  ],
};

/** Flakes that sink slowly. */
export const FROST_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 4, maxCount: 6, size: 0.11, speed: 3, lifetime: 0.7, gravity: 3, glow: 1.8 },
  ],
  shockwave: { radius: 0.9, duration: 0.2, glow: 1.3 },
};
export const FROST_TRAIL: ParticleBurst = {
  minCount: 1,
  maxCount: 1,
  size: 0.12,
  speed: 0.6,
  lifetime: 0.4,
  gravity: 1.5,
  glow: 1.8,
};
/** A cloud of frost, as large as the blast of the `BLIZZARD_WAND` in `weapons.ts`. */
export const BLIZZARD_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 12, maxCount: 15, size: 0.17, speed: 7, lifetime: 0.7, gravity: 4, glow: 2 },
    { minCount: 4, maxCount: 5, size: 0.5, speed: 3.5, lifetime: 0.6, color: 0xbfe8ff },
  ],
  flash: { radius: 1.8, duration: 0.22, glow: 1.1 },
  shockwave: { radius: 2.4, duration: 0.32, glow: 1.8 },
};

/** Where lightning strikes. */
export const LIGHTNING_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 4, maxCount: 5, size: 0.06, speed: 10, lifetime: 0.2, stretch: 7, glow: 3.5 },
  ],
  flash: { radius: 0.8, duration: 0.12, glow: 1.5 },
};

/** Broken glass and a splash. */
export const FLASK_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 7, maxCount: 9, size: 0.17, speed: 5, lifetime: 0.5, gravity: 14, glow: 1.4 },
    { minCount: 3, maxCount: 4, size: 0.08, speed: 7, lifetime: 0.35, gravity: 16, color: 0xe8fff0 },
  ],
  shockwave: { radius: 2, duration: 0.3, glow: 1 },
};

export const MINE_IMPACT: ImpactEffect = {
  bursts: [
    {
      minCount: 12,
      maxCount: 15,
      size: 0.08,
      speed: 12,
      lifetime: 0.5,
      gravity: 20,
      stretch: 5,
      glow: 4,
      color: 0xffb347,
    },
    { minCount: 7, maxCount: 9, size: 0.45, speed: 5, lifetime: 0.4, gravity: -4, glow: 1.6 },
    { minCount: 4, maxCount: 5, size: 0.55, speed: 3.5, lifetime: 0.8, color: 0x5c5048 },
  ],
  flash: { radius: 2.2, duration: 0.24, glow: 2.2 },
  shockwave: { radius: 2.6, duration: 0.32, glow: 2 },
};

/** Dust that the whirl throws up. */
export const TORNADO_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 2, maxCount: 3, size: 0.16, speed: 4.5, lifetime: 0.4, gravity: -6, glow: 1.2 },
  ],
};

export const MAGIC_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 7, maxCount: 9, size: 0.13, speed: 6, lifetime: 0.45, gravity: -3, glow: 2.4 },
  ],
  flash: { radius: 1.4, duration: 0.2, glow: 1.5 },
  shockwave: { radius: 1.8, duration: 0.26, glow: 1.6 },
};
export const MAGIC_TRAIL: ParticleBurst = {
  minCount: 1,
  maxCount: 2,
  size: 0.14,
  speed: 0.7,
  lifetime: 0.4,
  glow: 2.4,
};
/** Of blasts that come as an extra to a hit. */
export const EXTRA_BLAST_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 6, maxCount: 8, size: 0.24, speed: 6, lifetime: 0.35, gravity: 6, glow: 2.2 },
  ],
  flash: { radius: 1.5, duration: 0.18, glow: 1.6 },
};
export const EXTRA_BLAST_COLOR = 0xff7a3d;
export const MINE_SHAKE: CameraShake = { intensity: 0.12, duration: 0.14 };

/** Dust and stones all over the area of the slam of a golem, see `hazards.ts`. */
export const SLAM_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 26, maxCount: 32, size: 0.55, speed: 13, lifetime: 0.75, gravity: 9, color: 0x8a7a64 },
    { minCount: 14, maxCount: 18, size: 0.24, speed: 11, lifetime: 0.7, gravity: 24, color: 0x6b6259 },
  ],
  flash: { radius: 3, duration: 0.2, glow: 0.9 },
  shockwave: { radius: 8.4, duration: 0.5, glow: 2 },
};
export const SMALL_SLAM_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 14, maxCount: 18, size: 0.42, speed: 8.5, lifetime: 0.6, gravity: 9, color: 0x8a7a64 },
    { minCount: 7, maxCount: 9, size: 0.18, speed: 8, lifetime: 0.6, gravity: 22, glow: 1.6 },
  ],
  flash: { radius: 1.8, duration: 0.18, glow: 1 },
  shockwave: { radius: 4.9, duration: 0.4, glow: 1.9 },
};
export const BOULDER_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 6, maxCount: 8, size: 0.34, speed: 5.5, lifetime: 0.55, gravity: 6, color: 0x8a7a64 },
    { minCount: 6, maxCount: 8, size: 0.22, speed: 8, lifetime: 0.6, gravity: 24 },
  ],
  shockwave: { radius: 2.5, duration: 0.28, glow: 1.2 },
};
export const BOLT_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 8, maxCount: 10, size: 0.07, speed: 12, lifetime: 0.3, gravity: 12, stretch: 6, glow: 4 },
  ],
  flash: { radius: 1.8, duration: 0.16, glow: 2 },
  shockwave: { radius: 2.2, duration: 0.24, glow: 1.8 },
};
/** Earth that something breaks through from below. */
export const ROOT_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 8, maxCount: 10, size: 0.3, speed: 6.5, lifetime: 0.55, gravity: 16, color: 0x6b4a2e },
    { minCount: 5, maxCount: 7, size: 0.2, speed: 7, lifetime: 0.6, gravity: 14 },
  ],
  shockwave: { radius: 2.3, duration: 0.26, glow: 1.2 },
};
export const SOUL_FIRE_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 10, maxCount: 12, size: 0.36, speed: 4.5, lifetime: 0.55, gravity: -8, glow: 2 },
  ],
  flash: { radius: 1.7, duration: 0.22, glow: 1.4 },
  shockwave: { radius: 2.3, duration: 0.28, glow: 1.5 },
};
/** Of the enemies that blow up. */
export const BURST_IMPACT: ImpactEffect = {
  bursts: [
    { minCount: 8, maxCount: 10, size: 0.42, speed: 5.5, lifetime: 0.4, gravity: -3, glow: 1.7 },
    { minCount: 6, maxCount: 8, size: 0.08, speed: 11, lifetime: 0.45, gravity: 18, stretch: 5, glow: 3.5 },
  ],
  flash: { radius: 2.2, duration: 0.2, glow: 1.6 },
  shockwave: { radius: 2.9, duration: 0.3, glow: 1.6 },
};

/** Bolts between those that lightning hits. */
export const LIGHTNING_ARC = {
  duration: 0.16, // Seconds.
  width: 0.09, // Units.
  /** Units from one bend to the next, roughly, and how far each of them leaves the line. */
  bendDistance: 0.7,
  bendWidth: 0.32,
  glow: 3.2,
};
/** Straight pieces of all bolts that are visible at a time. */
export const MAX_ARC_SEGMENTS = 320;

/** Of the tints on enemies that a weapon has slowed down or poisoned. */
export const SLOWED_TINT = 0x7fc4ff;
export const POISONED_TINT = 0x8fe070;
/** Of the numbers of the damage by poison. */
export const POISON_NUMBER_COLOR = '#9bf07a';

/** Of the puddles that weapons leave behind. */
export const ZONE_LOOK = { rimOpacity: 0.55, fillOpacity: 0.2 };
/** Bubbles that rise from them. */
export const ZONE_BURST: ParticleBurst = {
  minCount: 1,
  maxCount: 1,
  size: 0.2,
  speed: 0.7,
  lifetime: 0.7,
  gravity: -2.4,
  glow: 1.4,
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
/** Rises from a closed chest once the player is this close. */
export const CHEST_GLINT: ParticleBurst = {
  minCount: 2,
  maxCount: 3,
  size: 0.13,
  speed: 1.5,
  lifetime: 1,
  gravity: -1.2,
  glow: 2.6,
};
export const CHEST_GLINT_DISTANCE = 20; // Units.
export const CHEST_GLINT_INTERVAL = 0.35; // Seconds.
export const SKILL_BURST: ParticleBurst = { minCount: 36, maxCount: 44, size: 0.3, speed: 8 };
/** The fastest particles reach the edge of the explosion, 8 units away, as they disappear. */
export const BOMB_BURST: ParticleBurst = { minCount: 90, maxCount: 100, size: 0.6, speed: 16 };
export const BOMB_SHAKE: CameraShake = { intensity: 0.45, duration: 0.35 };

/** The way to the next stage. */
export const PORTAL_COLOR = 0x8f6bff;
export const PORTAL_BURST: ParticleBurst = {
  minCount: 70,
  maxCount: 80,
  size: 0.34,
  speed: 10,
  lifetime: 0.9,
  glow: 2.4,
};
/** Rise from the ring for as long as it is open. */
export const PORTAL_SPARKS: ParticleBurst = {
  minCount: 1,
  maxCount: 2,
  size: 0.17,
  speed: 1.3,
  lifetime: 0.9,
  gravity: -2.5,
  glow: 2.6,
};
export const PORTAL_SPARK_INTERVAL = 0.035; // Seconds.

/** Circles on the ground around structures and dangers, see `entities/GroundDiscs`. */
export const GROUND_DISC = {
  /** Above the ground, which its triangles do not follow exactly. */
  lift: 0.1, // Units.
  rimWidth: 0.13, // Units.
};
/** Around a structure that waits for the player. Fainter from afar. */
export const STRUCTURE_RING = { opacity: 0.75, visibleDistance: 24 }; // Units.
/** Fills the circle while the player charges a structure. */
export const STRUCTURE_FILL_OPACITY = 0.3;
export const STRUCTURE_BURST: ParticleBurst = {
  minCount: 34,
  maxCount: 42,
  size: 0.26,
  speed: 7,
  lifetime: 0.8,
  glow: 2.2,
};

/** The glowing specks around the player. */
export const FIREFLIES = {
  count: 18,
  radius: 0.05, // Units.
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
