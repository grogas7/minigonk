import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** Largest change of the shape, relative to its size. */
const MAX_ERROR = 0.02;
const REMOVED = 0xffffffff;

let isReady = false;

/** Has to finish before `thinOut` can be used. Never rejects. */
export async function prepareThinOut(): Promise<void> {
  try {
    await MeshoptSimplifier.ready;
    isReady = true;
  } catch (error) {
    console.warn('Could not start the mesh simplifier', error);
  }
}

/**
 * A copy with only about `share` of the triangles, for shapes that are drawn many times and seen
 * from some distance. Returns the geometry itself if the simplifier is not available.
 */
export function thinOut(geometry: THREE.BufferGeometry, share: number): THREE.BufferGeometry {
  if (!isReady || !geometry.index) {
    return geometry;
  }
  const source = geometry.getAttribute('position');
  const positions = new Float32Array(source.count * 3);
  for (let i = 0; i < source.count; i++) {
    positions.set([source.getX(i), source.getY(i), source.getZ(i)], i * 3);
  }
  const target = Math.floor((geometry.index.count * share) / 3) * 3;
  const [index] = MeshoptSimplifier.simplify(
    Uint32Array.from(geometry.index.array),
    positions,
    3,
    target,
    MAX_ERROR,
    // Without it, the hard edges between the faces would hardly leave anything to remove.
    ['Permissive'],
  );
  const [numbers, count] = MeshoptSimplifier.compactMesh(index);

  const thinned = new THREE.BufferGeometry();
  thinned.setIndex(new THREE.BufferAttribute(index, 1));
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const { itemSize } = attribute;
    const values = new Float32Array(count * itemSize);
    numbers.forEach((number, vertex) => {
      if (number !== REMOVED) {
        for (let i = 0; i < itemSize; i++) {
          values[number * itemSize + i] = attribute.getComponent(vertex, i);
        }
      }
    });
    thinned.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
  }
  return thinned;
}
