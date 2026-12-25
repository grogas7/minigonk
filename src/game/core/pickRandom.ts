/** Undefined only for an empty list. */
export function pickRandom<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * Up to `count` different entries, in a random order. One with twice the weight of another is
 * picked twice as often.
 */
export function pickWeighted<T>(
  list: readonly T[],
  count: number,
  weightOf: (entry: T) => number,
): T[] {
  const remaining = [...list];
  const picked: T[] = [];
  while (picked.length < count && remaining.length > 0) {
    let roll = Math.random() * remaining.reduce((sum, entry) => sum + weightOf(entry), 0);
    const index = remaining.findIndex((entry) => {
      roll -= weightOf(entry);
      return roll < 0;
    });
    // Only after rounding errors is there none.
    picked.push(...remaining.splice(Math.max(0, index), 1));
  }
  return picked;
}

/** Up to `count` different entries, in a random order. */
export function pickSeveral<T>(list: readonly T[], count: number): T[] {
  const remaining = [...list];
  const picked: T[] = [];
  while (picked.length < count && remaining.length > 0) {
    picked.push(...remaining.splice(Math.floor(Math.random() * remaining.length), 1));
  }
  return picked;
}
