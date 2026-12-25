/** Distances between the camera and the followed point, in units. */
export const MIN_ZOOM = 8;
export const MAX_ZOOM = 30;
export const DEFAULT_ZOOM = 18;
/** Units per pixel of wheel movement; most mice report 100 pixels per notch. */
export const ZOOM_SPEED = 0.02;

export const MAX_PAN = 8; // Units from the player.
export const PAN_SPEED = 0.02; // Units per pixel of mouse movement.
/** How fast the pan fades after the drag; at 2, half of it is gone after 0.35 s. */
export const PAN_RETURN_SHARPNESS = 2;

/** Factor on `ZOOM_SPEED`, chosen by the player. */
export const MIN_CAMERA_SENSITIVITY = 0.25;
export const MAX_CAMERA_SENSITIVITY = 2;
export const DEFAULT_CAMERA_SENSITIVITY = 1;
