import { SPATIAL_CELL_SIZE } from '../data/arena';

/** Cells along one axis that have a key of their own. More than any arena has. */
const KEYS_PER_AXIS = 1 << 13;

/** An item and the cells that it reaches into, as a range along both axes. */
type Entry<T> = {
  readonly item: T;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Keeps an item that spans several cells from being found more than once. */
  lastQuery: number;
};

/**
 * Finds what is near a point on the ground plane without looking at everything else. Items are
 * listed in every square cell that they reach into. Nothing is ever rebuilt: moving an item is
 * almost free until it enters another cell.
 */
export class SpatialHash<T> {
  private readonly cells = new Map<number, Entry<T>[]>();
  private readonly entries = new Map<T, Entry<T>>();
  private queryCount = 0;

  /**
   * Adds an item, or moves it if it is already here. It reaches this far from its middle: the
   * radius of a circle, or half the sides of a rectangle.
   */
  place(item: T, x: number, z: number, halfWidth: number, halfDepth = halfWidth): void {
    const minX = toCell(x - halfWidth);
    const maxX = toCell(x + halfWidth);
    const minZ = toCell(z - halfDepth);
    const maxZ = toCell(z + halfDepth);
    let entry = this.entries.get(item);
    if (!entry) {
      entry = { item, minX, maxX, minZ, maxZ, lastQuery: 0 };
      this.entries.set(item, entry);
    } else if (
      entry.minX === minX &&
      entry.maxX === maxX &&
      entry.minZ === minZ &&
      entry.maxZ === maxZ
    ) {
      return;
    } else {
      this.leaveCells(entry);
      entry.minX = minX;
      entry.maxX = maxX;
      entry.minZ = minZ;
      entry.maxZ = maxZ;
    }
    this.enterCells(entry);
  }

  remove(item: T): void {
    const entry = this.entries.get(item);
    if (entry) {
      this.leaveCells(entry);
      this.entries.delete(item);
    }
  }

  clear(): void {
    this.cells.clear();
    this.entries.clear();
  }

  /**
   * Replaces the content of `results` with everything that may be within `radius`, and returns
   * it. That includes all items of the cells there, so the caller has to check the distance.
   */
  query(x: number, z: number, radius: number, results: T[]): T[] {
    results.length = 0;
    this.queryCount++;
    const maxX = toCell(x + radius);
    const minZ = toCell(z - radius);
    const maxZ = toCell(z + radius);
    for (let cellX = toCell(x - radius); cellX <= maxX; cellX++) {
      for (let cellZ = minZ; cellZ <= maxZ; cellZ++) {
        const cell = this.cells.get(toKey(cellX, cellZ));
        if (!cell) {
          continue;
        }
        for (const entry of cell) {
          if (entry.lastQuery !== this.queryCount) {
            entry.lastQuery = this.queryCount;
            results.push(entry.item);
          }
        }
      }
    }
    return results;
  }

  private enterCells(entry: Entry<T>): void {
    for (let cellX = entry.minX; cellX <= entry.maxX; cellX++) {
      for (let cellZ = entry.minZ; cellZ <= entry.maxZ; cellZ++) {
        const key = toKey(cellX, cellZ);
        const cell = this.cells.get(key);
        if (cell) {
          cell.push(entry);
        } else {
          this.cells.set(key, [entry]);
        }
      }
    }
  }

  /** Empty cells stay, because someone else will soon enter them. */
  private leaveCells(entry: Entry<T>): void {
    for (let cellX = entry.minX; cellX <= entry.maxX; cellX++) {
      for (let cellZ = entry.minZ; cellZ <= entry.maxZ; cellZ++) {
        const cell = this.cells.get(toKey(cellX, cellZ));
        const last = cell?.pop();
        // The last one takes the place of the one that leaves, unless they are the same.
        if (cell && last && last !== entry) {
          cell[cell.indexOf(entry)] = last;
        }
      }
    }
  }
}

function toCell(coordinate: number): number {
  return Math.floor(coordinate / SPATIAL_CELL_SIZE);
}

function toKey(cellX: number, cellZ: number): number {
  return (cellX + KEYS_PER_AXIS / 2) * KEYS_PER_AXIS + cellZ + KEYS_PER_AXIS / 2;
}
