import * as THREE from 'three';

/** Few enough that its edges show, like those of a real one. */
const SIDES = 5;
/** Half of the angle along which it is bent. */
const BEND = 1.15; // Radians.
/** From the stem to the other end: the place along its length and the radius there. */
const SECTIONS: readonly (readonly [place: number, radius: number])[] = [
  [0, 0.03],
  [0.1, 0.034],
  [0.2, 0.078],
  [0.35, 0.112],
  [0.5, 0.122],
  [0.65, 0.114],
  [0.8, 0.084],
  [0.93, 0.045],
  [1, 0.026],
];

const PEEL_COLOR = 0xffd21f;
const END_COLOR = 0x5a3714;

/** Stands upright around its origin, is one unit tall, and bends toward +X. */
export function createBanana(): THREE.Object3D {
  const last = SECTIONS.length - 1;
  const banana = new THREE.Group();
  banana.add(
    new THREE.Mesh(
      createTube(1, last - 1),
      new THREE.MeshStandardMaterial({ color: PEEL_COLOR }),
    ),
    new THREE.Mesh(
      createTube(0, 1, last - 1, last),
      new THREE.MeshStandardMaterial({ color: END_COLOR }),
    ),
  );
  return banana;
}

/** The parts of the banana between pairs of sections. */
function createTube(...limits: readonly number[]): THREE.BufferGeometry {
  const corners: THREE.Vector3[] = [];
  for (let i = 0; i < limits.length; i += 2) {
    const [from = 0, to = 0] = limits.slice(i, i + 2);
    for (let section = from; section < to; section++) {
      for (let side = 0; side < SIDES; side++) {
        const a = pointAt(section, side);
        const b = pointAt(section, side + 1);
        const c = pointAt(section + 1, side + 1);
        const d = pointAt(section + 1, side);
        corners.push(a, d, c, a, c, b);
      }
    }
    for (let side = 0; side < SIDES; side++) {
      corners.push(middleOf(from), pointAt(from, side), pointAt(from, side + 1));
      corners.push(middleOf(to), pointAt(to, side + 1), pointAt(to, side));
    }
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(corners);
  // Without shared vertices, so that every face is flat.
  geometry.computeVertexNormals();
  return geometry;
}

/** On the surface. */
function pointAt(section: number, side: number): THREE.Vector3 {
  const [, radius = 0] = SECTIONS[section] ?? [];
  const bend = bendAt(section);
  const angle = (side / SIDES) * Math.PI * 2;
  const outward = Math.cos(angle) * radius;
  return middleOf(section).add(
    new THREE.Vector3(Math.cos(bend) * outward, Math.sin(bend) * outward, Math.sin(angle) * radius),
  );
}

function middleOf(section: number): THREE.Vector3 {
  const curve = 0.5 / Math.sin(BEND);
  const bend = bendAt(section);
  // Half of its depth to each side of the origin.
  const offset = (1 + Math.cos(BEND)) / 2;
  return new THREE.Vector3((Math.cos(bend) - offset) * curve, Math.sin(bend) * curve, 0);
}

function bendAt(section: number): number {
  const [place = 0] = SECTIONS[section] ?? [];
  return (place * 2 - 1) * BEND;
}
