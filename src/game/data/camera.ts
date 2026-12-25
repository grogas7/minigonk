/** Distances between the camera and the player, in units. */
export const MIN_DISTANCE = 8;
export const MAX_DISTANCE = 30;
export const DEFAULT_DISTANCE = 18;
/** Units per pixel of wheel movement; most mice report 100 pixels per notch. */
export const ZOOM_SPEED = 0.02;

/** Height of the camera above the horizon, seen from the player, in radians. */
export const MIN_PITCH = (5 * Math.PI) / 180;
export const MAX_PITCH = (75 * Math.PI) / 180;
export const DEFAULT_PITCH = (35 * Math.PI) / 180;

export const MOUSE_SPEED = 0.0025; // Radians per pixel, for both yaw and pitch.
/** Factor on `MOUSE_SPEED`, chosen by the player. */
export const MIN_MOUSE_SENSITIVITY = 0.25;
export const MAX_MOUSE_SENSITIVITY = 2;
export const DEFAULT_MOUSE_SENSITIVITY = 1;
