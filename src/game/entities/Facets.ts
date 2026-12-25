import * as THREE from 'three';

type Point = Readonly<THREE.Vector3>;
/** The color of a triangle, from its middle and its normal. The result may be reused. */
export type FacetColor = (center: Point, normal: Point) => THREE.Color;

/** Collects triangles with a flat shade and a single color each, like those of the rock models. */
export class Facets {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly colorOf: FacetColor;
  // Reused for every triangle.
  private readonly center = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly side = new THREE.Vector3();

  constructor(colorOf: FacetColor) {
    this.colorOf = colorOf;
  }

  /** The corners go counterclockwise as seen from outside. */
  addTriangle(a: Point, b: Point, c: Point): void {
    const { center, normal, side } = this;
    normal.subVectors(b, a).cross(side.subVectors(c, a));
    // Without an area, there is no direction it could face.
    if (normal.lengthSq() === 0) {
      return;
    }
    normal.normalize();
    center.copy(a).add(b).add(c).divideScalar(3);
    const color = this.colorOf(center, normal);
    for (const corner of [a, b, c]) {
      this.positions.push(corner.x, corner.y, corner.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(color.r, color.g, color.b);
    }
  }

  /**
   * Closes the space between two lines of equally many points, of which the second one is above
   * the first and both lead to the right as seen from outside. `isClosed` also connects the ends.
   */
  addBand(lower: readonly Point[], upper: readonly Point[], isClosed: boolean): void {
    const count = isClosed ? lower.length : lower.length - 1;
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % lower.length;
      const [a, b, c, d] = [lower[i], lower[next], upper[next], upper[i]];
      if (!a || !b || !c || !d) {
        continue;
      }
      // Along the shorter diagonal, or the wall would show long splinters.
      if (a.distanceToSquared(c) <= b.distanceToSquared(d)) {
        this.addTriangle(a, b, c);
        this.addTriangle(a, c, d);
      } else {
        this.addTriangle(a, b, d);
        this.addTriangle(b, c, d);
      }
    }
  }

  /** A model with colors per vertex, which keeps them and its normals. */
  addModel(model: THREE.BufferGeometry, matrix: THREE.Matrix4): void {
    const geometry = (model.index ? model.toNonIndexed() : model.clone()).applyMatrix4(matrix);
    const color = geometry.getAttribute('color');
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < position.count; i++) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.colors.push(color.getX(i), color.getY(i), color.getZ(i));
    }
    geometry.dispose();
  }

  /** The caller owns the result. With `tileSize`, it has a texture laid over it from above. */
  build(tileSize?: number): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
      .setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (tileSize !== undefined) {
      const uv: number[] = [];
      for (let i = 0; i < this.positions.length; i += 3) {
        const x = this.positions[i] ?? 0;
        const y = this.positions[i + 1] ?? 0;
        const z = this.positions[i + 2] ?? 0;
        // The height keeps steep parts from smearing the texture.
        uv.push((x + y) / tileSize, (y - z) / tileSize);
      }
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    }
    return geometry;
  }
}
