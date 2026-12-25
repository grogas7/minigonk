/** A point on the ground plane. */
export type GroundPoint = { readonly x: number; readonly z: number };

/** The straight line from one corner to the next. */
type Side = {
  readonly start: GroundPoint;
  /** Of length 1. */
  readonly direction: GroundPoint;
  readonly length: number;
  /** Whether its ends are at corners that point inward. */
  readonly startsInward: boolean;
  readonly endsInward: boolean;
};

/**
 * The closed line around something on the ground, for finding the way around it. The corners go
 * clockwise as seen from above, with north (-Z) at the top.
 */
export class Outline {
  private readonly sides: readonly Side[];

  constructor(corners: readonly GroundPoint[]) {
    const sides = corners.map((start, index) => {
      const end = corners[(index + 1) % corners.length] ?? start;
      const length = Math.hypot(end.x - start.x, end.z - start.z);
      const direction = { x: (end.x - start.x) / length, z: (end.z - start.z) / length };
      return { start, direction, length };
    });
    const isInward = (index: number): boolean => {
      const before = sides[(index + sides.length - 1) % sides.length]?.direction;
      const after = sides[index % sides.length]?.direction;
      return before && after ? before.x * after.z - before.z * after.x < 0 : false;
    };
    this.sides = sides.map((side, index) => ({
      ...side,
      startsInward: isInward(index),
      endsInward: isInward(index + 1),
    }));
  }

  /**
   * Length of the shorter way for something with this radius. Negative if it leads
   * counterclockwise.
   */
  shorterWay(from: GroundPoint, to: GroundPoint, radius: number): number {
    let length = 0;
    for (const side of this.sides) {
      length += reachableEnd(side, radius) - reachableStart(side, radius);
    }
    const way = (this.positionOf(to, radius) - this.positionOf(from, radius) + length) % length;
    return way <= length / 2 ? way : way - length;
  }

  /** Distance along the line from its first corner to its point closest to this one. */
  private positionOf({ x, z }: GroundPoint, radius: number): number {
    let best = 0;
    let bestDistance = Infinity;
    let passed = 0;
    for (const side of this.sides) {
      const { start, direction } = side;
      const from = reachableStart(side, radius);
      const to = reachableEnd(side, radius);
      const projection = (x - start.x) * direction.x + (z - start.z) * direction.z;
      const along = Math.min(to, Math.max(from, projection));
      const distance = Math.hypot(
        x - start.x - direction.x * along,
        z - start.z - direction.z * along,
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        best = passed + along - from;
      }
      passed += to - from;
    }
    return best;
  }
}

/**
 * Nothing round gets into a corner that points inward. Without the part of the sides that is out
 * of reach, the position of someone in the corner would jump from one side to the other, and
 * they could be sent back and forth between the two forever.
 */
function reachableStart({ startsInward, length }: Side, radius: number): number {
  return startsInward ? Math.min(radius, length) : 0;
}

function reachableEnd(side: Side, radius: number): number {
  const { endsInward, length } = side;
  return endsInward ? Math.max(length - radius, reachableStart(side, radius)) : length;
}
