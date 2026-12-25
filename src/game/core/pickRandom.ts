/** Undefined only for an empty list. */
export function pickRandom<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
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
