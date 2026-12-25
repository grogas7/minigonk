const BASE_XP = 5;
const XP_PER_LEVEL = 5;

/** XP needed to advance from `level` to the next one. */
export function xpForLevel(level: number): number {
  return BASE_XP + level * XP_PER_LEVEL;
}
