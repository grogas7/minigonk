import { GROUND_HEIGHT } from './arena';

export const PLAYER_SIZE = 1.2;

// Half the size on Y so the cube rests on the ground plane.
export const PLAYER_START = { x: 0, y: GROUND_HEIGHT + PLAYER_SIZE / 2, z: 0 };

export const PLAYER_HIT_COLOR = 0xff0000;
export const PLAYER_HIT_FLASH_DURATION = 0.1; // Seconds.
/** Between two moments in which a poison takes HP. */
export const POISON_INTERVAL = 0.5; // Seconds.
export const POISON_FLASH_COLOR = 0x4fd13a;
/** Between two moments in which items repair the player. */
export const REPAIR_INTERVAL = 30; // Seconds.

/**
 * What the hits take from the enemies only counts for lifesteal up to this share of the player's
 * maximum HP per second. Without a limit, a weapon that hits a whole crowd makes immortal.
 */
export const LIFESTEAL_LIMIT = 0.5;

/** How quickly the model turns into the direction of movement; higher is faster. */
export const PLAYER_TURN_SHARPNESS = 15;

export const GRAVITY = -20; // Units per second squared.
/** Upward speed at takeoff, which reaches 1.6 units with the gravity above. */
export const JUMP_VELOCITY = 8; // Units per second.

/** Edges up to this height are walked down without a fall, and caught at the end of a jump. */
export const STEP_HEIGHT = 0.35; // Units.
/** Of the ground that decides whether it is too steep. */
export const FOOT_RADIUS = 0.45; // Units.
/** Units up per unit forward. Whatever is steeper is a cliff, for everyone but the enemies. */
export const MAX_WALK_SLOPE = 1.15;
export const SLIDE_SPEED = 9; // Units per second.

/** Longest hover; landing ends it early. */
export const HOVER_DURATION = 0.5; // Seconds.
export const HOVER_GRAVITY_MULT = 0.3;

export const DASH_SPEED_MULT = 2;
/** Longest dash; releasing the key ends it early. */
export const DASH_DURATION = 0.4; // Seconds.
export const DASH_COOLDOWN = 0.8; // Seconds from the end of one dash to the next.

/** Longest swing of the arm for a shot; faster weapons shorten it. */
export const ATTACK_DURATION = 0.4; // Seconds.
/** From the death to the game over screen, so that the fall is seen. */
export const PLAYER_DEATH_DURATION = 1.4; // Seconds.
/** From the death of the last boss to the victory screen. */
export const VICTORY_DURATION = 2.2; // Seconds.

/** How far the player leans forward during a dash. */
export const DASH_LEAN = 0.35; // Radians.
export const HOVER_BOB_HEIGHT = 0.08; // Units up and down.
export const HOVER_BOB_SPEED = 14; // Radians per second.
/** How quickly the player takes on and leaves these poses; higher is faster. */
export const PLAYER_POSE_SHARPNESS = 18;

export const HOVER_RING_COLOR = 0x66ddff;
export const HOVER_RING_RADIUS = 0.66; // Units.
export const HOVER_RING_THICKNESS = 0.06; // Units.

/** The bubble around the player while a skill protects them. */
export const SHIELD_COLOR = 0x66ddff;
export const SHIELD_RADIUS = 1.25; // Units.
export const SHIELD_OPACITY = 0.28;
