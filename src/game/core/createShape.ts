import * as THREE from 'three';
import type { ShapePart } from '../data/shapes';

const DEFAULT_SIDES = 7;
/** Of a ring, relative to its width. */
const RING_THICKNESS = 0.09;

/** Builds a shape from its parts, with flat faces and one mesh for each of them. */
export function createShape(parts: readonly ShapePart[]): THREE.Group {
  const group = new THREE.Group();
  for (const part of parts) {
    const { size, at = [0, 0, 0], turn = [0, 0, 0], color, glows = false } = part;
    const geometry = flatten(createForm(part)).scale(...size);
    // After scaling, which would leave the normals of slanted faces wrong.
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      glows
        ? new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color })
        : new THREE.MeshStandardMaterial({ color }),
    );
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    group.add(mesh);
  }
  return group;
}

/** One unit in size along all axes, around the origin. */
function createForm({ form, taper = 1, sides = DEFAULT_SIDES }: ShapePart): THREE.BufferGeometry {
  switch (form) {
    case 'box':
      return new THREE.BoxGeometry(1, 1, 1);
    case 'ball':
      return new THREE.IcosahedronGeometry(0.5, 1);
    case 'rock':
      return new THREE.IcosahedronGeometry(0.5, 0);
    case 'gem':
      return new THREE.OctahedronGeometry(0.5);
    case 'cone':
      return new THREE.ConeGeometry(0.5, 1, sides);
    case 'tube':
      return new THREE.CylinderGeometry(0.5 * taper, 0.5, 1, sides);
    case 'ring':
      // Around the Z axis.
      return new THREE.TorusGeometry(0.5 - RING_THICKNESS / 2, RING_THICKNESS / 2, 5, sides * 2);
  }
}

/** Without shared vertices, so that every face gets a normal of its own. */
function flatten(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geometry.index) {
    return geometry;
  }
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  return flat;
}
