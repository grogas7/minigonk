export const PLAYER_SIZE = 1;

// Half the size on Y so the cube rests on the ground plane.
export const PLAYER_START = { x: 0, y: PLAYER_SIZE / 2, z: 0 };

export const PLAYER_HIT_COLOR = 0xff0000;
export const PLAYER_HIT_FLASH_DURATION = 0.1; // Seconds.

/** How quickly the model turns into the direction of movement; higher is faster. */
export const PLAYER_TURN_SHARPNESS = 15;
