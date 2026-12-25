/** A streak ends when no further enemy is killed within this time. */
export const STREAK_TIMEOUT = 2; // Seconds.

/** Streaks that are announced, in ascending order. */
export const STREAK_MILESTONES: readonly number[] = [5, 10, 20, 50, 100];

/** Added to the pitch of a kill's sound by every further kill of the streak. */
const STREAK_PITCH_STEP = 0.02;
const MAX_STREAK_PITCH = 1.8;

/** Pitch of the sound of a streak's latest kill; 1 is the original. */
export function streakPitch(streak: number): number {
  return Math.min(MAX_STREAK_PITCH, 1 + (streak - 1) * STREAK_PITCH_STEP);
}
