/** Factor on the brightness of the whole picture before it is mapped to the screen. */
export const EXPOSURE = 1.1;
/** The canvas has its own antialiasing, but that does not apply to the post-processing. */
export const MSAA_SAMPLES = 4;

/** The glow around everything brighter than the threshold, such as projectiles and hit flashes. */
export const BLOOM = {
  threshold: 0.75,
  strength: 0.35,
  radius: 0.4,
};

export const SUN_COLOR = 0xffd6a1;
export const SUN_INTENSITY = 3.4;
/** From the middle of the arena toward the sun. Its length does not matter. */
export const SUN_DIRECTION = { x: 0.62, y: 0.85, z: 0.32 };

export const SKY_LIGHT_COLOR = 0xc4e4ff;
export const GROUND_LIGHT_COLOR = 0x8fae6c;
export const SKY_LIGHT_INTENSITY = 0.4;
export const AMBIENT_COLOR = 0xffffff;
export const AMBIENT_INTENSITY = 0.1;

export const SHADOW_MAP_SIZE = 4096; // Pixels along each side.
export const SHADOW_BIAS = -0.0005;
/** Shadows are drawn on everything between these heights, and this far beyond the arena. */
export const SHADOW_RECEIVER_HEIGHT = 6; // Units.
export const SHADOW_RECEIVER_DEPTH = 5; // Units below the level ground, for the valleys.
export const SHADOW_MARGIN = 3; // Units.
/** The tallest things that cast a shadow into the arena, on top of the hills. */
export const SHADOW_CASTER_HEIGHT = 18; // Units.
