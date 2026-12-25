/**
 * Heights on a square grid around the origin. In between, they lie on the same triangles that
 * `THREE.PlaneGeometry` has, so that nobody floats above the visible ground or sinks into it.
 */
export class HeightField {
  readonly size: number; // Units along each side.
  readonly segments: number; // Squares along each side.
  /** Row by row from north to south, and from west to east. */
  readonly heights: Readonly<Float32Array>;

  constructor(size: number, segments: number, heightAt: (x: number, z: number) => number) {
    this.size = size;
    this.segments = segments;
    const row = segments + 1;
    const heights = new Float32Array(row * row);
    for (let iz = 0; iz < row; iz++) {
      for (let ix = 0; ix < row; ix++) {
        heights[iz * row + ix] = heightAt(this.coordinate(ix), this.coordinate(iz));
      }
    }
    this.heights = heights;
  }

  /** 0 outside of the grid. */
  at(x: number, z: number): number {
    const gridX = (x / this.size + 0.5) * this.segments;
    const gridZ = (z / this.size + 0.5) * this.segments;
    const ix = Math.floor(gridX);
    const iz = Math.floor(gridZ);
    if (ix < 0 || iz < 0 || ix >= this.segments || iz >= this.segments) {
      return 0;
    }
    const shareX = gridX - ix;
    const shareZ = gridZ - iz;
    const east = this.corner(ix + 1, iz);
    const south = this.corner(ix, iz + 1);
    if (shareX + shareZ <= 1) {
      const corner = this.corner(ix, iz);
      return corner + (east - corner) * shareX + (south - corner) * shareZ;
    }
    const corner = this.corner(ix + 1, iz + 1);
    return corner + (south - corner) * (1 - shareX) + (east - corner) * (1 - shareZ);
  }

  private corner(ix: number, iz: number): number {
    return this.heights[iz * (this.segments + 1) + ix] ?? 0;
  }

  private coordinate(index: number): number {
    return (index / this.segments - 0.5) * this.size;
  }
}
