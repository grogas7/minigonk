/**
 * What happens to a player who stays in one place, where a strong weapon would otherwise kill
 * everyone on arrival: lightning strikes them, harder every time, until they move on.
 */
export const STANDSTILL = {
  /**
   * Whoever stays within this distance of a place has not moved on. Small, or it would also hit
   * those who fight and dodge in a small area.
   */
  radius: 2.5, // Units.
  /** At the beginning of every stage, to look around. */
  grace: 45, // Seconds.
  /** Until the first strike. */
  patience: 10, // Seconds.
  /** From one strike to the next. */
  interval: 2.2, // Seconds.
  /** From the circle until the blow, long enough to step out of it. */
  warning: 1, // Seconds.
  /** Of the first strike, before the factor of the stage. */
  damage: 14,
  /** Added by every further strike, as a share of the first one. */
  damageStep: 0.3,
};
