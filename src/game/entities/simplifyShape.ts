import * as THREE from 'three';

/** Points along each side of a triangle that is looked at. */
const TRIANGLE_SAMPLES = 6;
/** Half a side of the square that covers as much as a circle, relative to its radius. */
const SQUARE_HALF = Math.sqrt(Math.PI) / 2;
/** Of a square, in the order in which the sides go around. */
const CORNERS = [
  { x: 1, z: 1 },
  { x: 1, z: -1 },
  { x: -1, z: -1 },
  { x: -1, z: 1 },
] as const;

/** Sums over the surface around one height, weighted by the area. */
type Level = {
  area: number;
  x: number;
  z: number;
  xx: number;
  zz: number;
  readonly color: THREE.Color;
};

/** A rectangular cross-section. */
type Ring = {
  readonly corners: readonly THREE.Vector3[];
  readonly color: THREE.Color;
};

/**
 * A coarse copy of a shape, for seeing it from far away: four sides that follow its outline in
 * `layerCount` steps from the bottom to the top. The shape needs colors per vertex. The caller
 * owns the result.
 */
export function simplifyShape(
  shape: THREE.BufferGeometry,
  layerCount: number,
): THREE.BufferGeometry {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox ?? new THREE.Box3();
  const layerHeight = (max.y - min.y) / layerCount;
  const levels = measureLevels(geometry, min.y, layerHeight, layerCount + 1);
  if (geometry !== shape) {
    geometry.dispose();
  }
  const rings = levels.flatMap((level, index) =>
    level.area > 0 ? [createRing(level, min.y + index * layerHeight)] : [],
  );
  return connect(rings);
}

/** Looks at points spread evenly over every triangle, because large ones span several levels. */
function measureLevels(
  geometry: THREE.BufferGeometry,
  bottom: number,
  layerHeight: number,
  levelCount: number,
): readonly Level[] {
  const levels = Array.from({ length: levelCount }, () => ({
    area: 0,
    x: 0,
    z: 0,
    xx: 0,
    zz: 0,
    color: new THREE.Color(0, 0, 0),
  }));
  const position = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  const triangle = new THREE.Triangle();
  const point = new THREE.Vector3();
  const color = new THREE.Color();
  const samples = (TRIANGLE_SAMPLES * (TRIANGLE_SAMPLES + 1)) / 2;
  for (let i = 0; i < position.count; i += 3) {
    triangle.setFromAttributeAndIndices(position, i, i + 1, i + 2);
    const area = triangle.getArea() / samples;
    // The models have one color per triangle.
    color.fromBufferAttribute(colors, i);
    for (let row = 0; row < TRIANGLE_SAMPLES; row++) {
      for (let column = 0; column < TRIANGLE_SAMPLES - row; column++) {
        const a = (row + 1 / 3) / TRIANGLE_SAMPLES;
        const b = (column + 1 / 3) / TRIANGLE_SAMPLES;
        point
          .set(0, 0, 0)
          .addScaledVector(triangle.a, a)
          .addScaledVector(triangle.b, b)
          .addScaledVector(triangle.c, 1 - a - b);
        const level = levels[Math.round((point.y - bottom) / layerHeight)];
        if (!level) {
          continue;
        }
        level.area += area;
        level.x += point.x * area;
        level.z += point.z * area;
        level.xx += point.x * point.x * area;
        level.zz += point.z * point.z * area;
        level.color.r += color.r * area;
        level.color.g += color.g * area;
        level.color.b += color.b * area;
      }
    }
  }
  return levels;
}

function createRing({ area, x, z, xx, zz, color }: Level, height: number): Ring {
  const middleX = x / area;
  const middleZ = z / area;
  // On the side of a cylinder, the mean square of each coordinate is half that of the radius.
  const halfX = SQUARE_HALF * Math.sqrt(2 * Math.max(0, xx / area - middleX * middleX));
  const halfZ = SQUARE_HALF * Math.sqrt(2 * Math.max(0, zz / area - middleZ * middleZ));
  return {
    corners: CORNERS.map(
      (corner) =>
        new THREE.Vector3(middleX + corner.x * halfX, height, middleZ + corner.z * halfZ),
    ),
    color: color.clone().multiplyScalar(1 / area),
  };
}

/** Closed at the top, but open at the bottom, which stands on the ground. */
function connect(rings: readonly Ring[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const addCorner = (ring: Ring, index: number): void => {
    positions.push(...(ring.corners[index % CORNERS.length]?.toArray() ?? [0, 0, 0]));
    colors.push(...ring.color.toArray());
  };
  rings.forEach((ring, index) => {
    const above = rings[index + 1];
    if (!above) {
      for (const corner of [0, 1, 2, 0, 2, 3]) {
        addCorner(ring, corner);
      }
      return;
    }
    for (let side = 0; side < CORNERS.length; side++) {
      addCorner(ring, side);
      addCorner(ring, side + 1);
      addCorner(above, side + 1);
      addCorner(ring, side);
      addCorner(above, side + 1);
      addCorner(above, side);
    }
  });
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
