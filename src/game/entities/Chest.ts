import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { levelAt } from '../core/Terrain';
import type { Terrain } from '../core/Terrain';
import type { ChestPlacement } from '../data/arena';

const WIDTH = 1.2; // Units.
const DEPTH = 0.8; // Units.
const BODY_HEIGHT = 0.55; // Units.
/** How far the metal sticks out of the wood. */
const RELIEF = 0.03; // Units.
/** Of the bands, from the middle of the chest. */
const BAND_OFFSET = 0.4; // Units.

const OPEN_ANGLE = 1.9; // Radians.
const OPEN_DURATION = 0.35; // Seconds.
/** From the start of the opening until the chest begins to shrink. */
const SHRINK_DELAY = 0.8; // Seconds.
const SHRINK_DURATION = 0.3; // Seconds.

/** Shows the way to a closed chest, across the whole arena. */
const BEAM_HEIGHT = 16; // Units.
const BEAM_RADIUS = 0.2; // Units.

const COLORS = {
  wood: new THREE.Color(0x7d4a24),
  darkWood: new THREE.Color(0x4a2a15),
  metal: new THREE.Color(0xd9a035),
  keyhole: new THREE.Color(0x1c120a),
  treasure: new THREE.Color(0xffd970),
  beam: new THREE.Color(0xffc040).multiplyScalar(0.22),
  nothing: new THREE.Color(0x000000),
};

// All chests look the same, so everything is shared between them and between the runs.
const MATERIAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const BEAM_MATERIAL = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  // Additive, so fog would make a distant beam brighter instead of fainter.
  fog: false,
  depthWrite: false,
});
const BODY_GEOMETRY = createBody();
const LID_GEOMETRY = createLid();
const BEAM_GEOMETRY = createBeam();

/** Opens once and then disappears. */
export class Chest {
  readonly root = new THREE.Group();

  /** Turns around the upper edge at the back. */
  private readonly lid = new THREE.Mesh(LID_GEOMETRY, MATERIAL);
  private readonly beam = new THREE.Mesh(BEAM_GEOMETRY, BEAM_MATERIAL);
  /** Seconds since it was opened, or null while it is closed. */
  private openTime: number | null = null;

  constructor({ x, z, yaw }: ChestPlacement, terrain: Terrain) {
    const radius = DEPTH / 2;
    const surface = terrain.findSurface(x, z, radius, Infinity, Infinity);
    const y = surface ? levelAt(surface, x, z) : terrain.getLowestHeightAround(x, z, radius);
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;

    const body = new THREE.Mesh(BODY_GEOMETRY, MATERIAL);
    for (const mesh of [body, this.lid]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    this.lid.position.set(0, BODY_HEIGHT, -DEPTH / 2);
    this.root.add(body, this.lid, this.beam);
  }

  /** The middle of its lower side. */
  get position(): THREE.Vector3 {
    return this.root.position;
  }

  get isOpen(): boolean {
    return this.openTime !== null;
  }

  /** Whether it has disappeared after it was opened. */
  get isGone(): boolean {
    return this.openTime !== null && this.openTime >= SHRINK_DELAY + SHRINK_DURATION;
  }

  open(): void {
    this.openTime ??= 0;
    this.beam.visible = false;
  }

  /** Advances the opening. */
  update(dt: number): void {
    if (this.openTime === null) {
      return;
    }
    this.openTime += dt;
    const opening = Math.min(1, this.openTime / OPEN_DURATION);
    // Fast at first, as if the lid sprang open.
    this.lid.rotation.x = -OPEN_ANGLE * (1 - (1 - opening) ** 3);
    const shrinking = Math.max(0, this.openTime - SHRINK_DELAY) / SHRINK_DURATION;
    // A scale of 0 cannot be inverted, which the normals need.
    this.root.scale.setScalar(Math.max(0.001, 1 - shrinking));
  }
}

function createBody(): THREE.BufferGeometry {
  const metalDepth = DEPTH + 2 * RELIEF;
  const front = DEPTH / 2 + RELIEF;
  return merge([
    paint(box(WIDTH, BODY_HEIGHT, DEPTH), COLORS.wood),
    ...[-BAND_OFFSET, BAND_OFFSET].map((x) =>
      paint(box(0.12, BODY_HEIGHT - 0.01, metalDepth).translate(x, 0, 0), COLORS.metal),
    ),
    // Just above the wood, and hidden by the lid while the chest is closed.
    paint(box(WIDTH - 0.16, 0.02, DEPTH - 0.16).translate(0, BODY_HEIGHT, 0), COLORS.treasure),
    paint(box(0.24, 0.26, 0.08).translate(0, BODY_HEIGHT - 0.2, front), COLORS.metal),
    paint(box(0.06, 0.12, 0.02).translate(0, BODY_HEIGHT - 0.14, front + 0.04), COLORS.keyhole),
  ]);
}

/** Its hinge is the X axis, and it extends toward +Z. */
function createLid(): THREE.BufferGeometry {
  const radius = DEPTH / 2;
  return merge([
    paint(halfCylinder(radius, WIDTH), COLORS.wood),
    ...[-BAND_OFFSET, BAND_OFFSET].map((x) =>
      paint(halfCylinder(radius + RELIEF, 0.12).translate(x, 0, 0), COLORS.metal),
    ),
    // The inside, because the half cylinder is open below.
    paint(box(WIDTH - 0.02, 0.03, DEPTH - 0.02), COLORS.darkWood),
  ]).translate(0, 0, radius);
}

/** Fades out toward its upper end. */
function createBeam(): THREE.BufferGeometry {
  const beam = new THREE.CylinderGeometry(BEAM_RADIUS, BEAM_RADIUS, BEAM_HEIGHT, 12, 1, true);
  beam.translate(0, BEAM_HEIGHT / 2, 0);
  const position = beam.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const isTop = position.getY(i) > BEAM_HEIGHT / 2;
    (isTop ? COLORS.nothing : COLORS.beam).toArray(colors, i * 3);
  }
  return beam.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Stands on the origin. */
function box(width: number, height: number, depth: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(width, height, depth).translate(0, height / 2, 0);
}

/** The upper half of a cylinder along the X axis. */
function halfCylinder(radius: number, width: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(radius, radius, width, 8, 1, false, 0, Math.PI).rotateZ(
    Math.PI / 2,
  );
}

/** Gives the geometry a single color and a flat shade per triangle, like the rocks have. */
function paint(geometry: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const faceted = geometry.toNonIndexed();
  geometry.dispose();
  faceted.deleteAttribute('uv');
  faceted.computeVertexNormals();
  const colors = new Float32Array(faceted.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += 3) {
    color.toArray(colors, i);
  }
  return faceted.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const part of parts) {
    part.dispose();
  }
  return merged;
}
