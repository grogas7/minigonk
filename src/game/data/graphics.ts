/** Factor on the brightness of the whole picture before it is mapped to the screen. */
export const EXPOSURE = 0.95;
/** The canvas has its own antialiasing, but that does not apply to the post-processing. */
export const MSAA_SAMPLES = 4;

/** The glow around everything brighter than the threshold, such as projectiles and hit flashes. */
export const BLOOM = {
  threshold: 0.65,
  strength: 0.35,
  radius: 0.4,
};

export const SUN_COLOR = 0xffd4a0;
export const SUN_INTENSITY = 1.2;
/** From the middle of the arena toward the sun. Its length does not matter. */
export const SUN_DIRECTION = { x: 0.62, y: 0.85, z: 0.32 };

/** Blue from above and orange from below, which makes up for the weak sun. */
export const SKY_LIGHT_COLOR = 0x9dbbe8;
export const GROUND_LIGHT_COLOR = 0xd99e4a;
export const SKY_LIGHT_INTENSITY = 2.4;
export const AMBIENT_COLOR = 0xffffff;
export const AMBIENT_INTENSITY = 0.05;

/** The shading of the player and the enemies. Everything else has smooth light. */
export const TOON = {
  /** Share of the sunlight on surfaces that face away from the sun up to those that face it. */
  steps: [0, 0.3, 0.7, 1],
  /**
   * Factors on the sun, for red, green and blue, and on the sky. The sun of the arena is too weak
   * to show the steps, and its orange would turn steel into bronze. Brighter than this, and white
   * bones glow in the bloom.
   */
  sunlight: [1.55, 1.95, 2.7],
  skylight: 0.72,
};

/** The dark line around the player and the enemies. */
export const OUTLINE = {
  color: 0x120c18,
  /** Thickness as a share of the height of the picture. */
  width: 0.003,
  /** Keeps those far away from turning into black blots. */
  maxWidth: 0.055, // Units.
};

export const SHADOW_MAP_SIZE = 4096; // Pixels along each side.
export const SHADOW_BIAS = -0.0005;
/**
 * Shadows are drawn on everything up to this far from the player on both axes, and between these
 * heights. The camera is behind the player, so this is close to where the props end.
 */
export const SHADOW_DISTANCE = 75; // Units.
export const SHADOW_RECEIVER_HEIGHT = 6; // Units.
export const SHADOW_RECEIVER_DEPTH = 5; // Units below the level ground, for the valleys.
/** The tallest things that cast a shadow into this area, on top of the hills. */
export const SHADOW_CASTER_HEIGHT = 18; // Units.

/** How the props are drawn, by their distance from the camera in units. */
export const PROP_LOD = {
  /**
   * A prop gets its simple shape beyond the second distance, and its full one back within the
   * first. The gap keeps those at the limit from switching back and forth.
   */
  fullDistance: 60,
  simpleDistance: 65,
  /** Nothing is drawn from here on. */
  hiddenDistance: 80,
  /** Props dissolve over this distance before that, because the fog alone does not hide them. */
  fadeDistance: 14,
};
