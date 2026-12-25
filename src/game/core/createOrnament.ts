import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { OrnamentId } from '../data/models';
import { createBanana } from './createBanana';

const GOLD = 0xffc21f;
const RUBY = 0xe0203a;
const AURA_LIGHT = 0xffa01e;

const CROWN_POINTS = 7;
/** Relative to its width of 1. */
const CROWN = { radius: 0.5, height: 0.26, thickness: 0.05, pointHeight: 0.3, gemSize: 0.06 };
const HALO = { radius: 0.5, thickness: 0.09, coreSize: 0.2 };

/** Shapes that no model file has. They are one unit in size, and become part of a model. */
export function createOrnament(id: OrnamentId): THREE.Object3D {
  switch (id) {
    case 'banana':
      return createBanana();
    case 'crown':
      return createCrown();
    case 'halo':
      return createHalo();
  }
}

/** Stands on its origin. */
function createCrown(): THREE.Object3D {
  const { radius, height, thickness, pointHeight, gemSize } = CROWN;
  const around = (geometry: THREE.BufferGeometry, turns: number): THREE.BufferGeometry =>
    geometry.rotateY(turns * Math.PI * 2);
  const band = new THREE.LatheGeometry(
    [
      new THREE.Vector2(radius - thickness, 0),
      new THREE.Vector2(radius, 0),
      new THREE.Vector2(radius, height),
      new THREE.Vector2(radius - thickness, height),
      new THREE.Vector2(radius - thickness, 0),
    ],
    CROWN_POINTS * 2,
  );
  const points = Array.from({ length: CROWN_POINTS }, (_, i) =>
    around(
      new THREE.ConeGeometry(radius * 0.36, pointHeight, 4)
        .scale(1, 1, 0.35)
        .translate(0, height + pointHeight / 2 - 0.02, radius - thickness / 2),
      i / CROWN_POINTS,
    ),
  );
  const gems = Array.from({ length: CROWN_POINTS }, (_, i) =>
    around(
      new THREE.OctahedronGeometry(gemSize).translate(0, height / 2, radius),
      i / CROWN_POINTS,
    ),
  );
  const crown = new THREE.Group();
  crown.add(
    new THREE.Mesh(mergeAll([band, ...points]), new THREE.MeshStandardMaterial({ color: GOLD })),
    new THREE.Mesh(mergeAll(gems), new THREE.MeshStandardMaterial({ color: RUBY })),
  );
  return crown;
}

/** A glowing ring around a glowing core, centered on its origin. */
function createHalo(): THREE.Object3D {
  const { radius, thickness, coreSize } = HALO;
  return new THREE.Mesh(
    mergeAll([
      new THREE.TorusGeometry(radius - thickness, thickness, 6, 20),
      new THREE.OctahedronGeometry(coreSize),
    ]),
    new THREE.MeshStandardMaterial({ color: 0x000000, emissive: AURA_LIGHT }),
  );
}

/** Without an index, so that every face is flat and all geometries can be merged. */
function mergeAll(geometries: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = geometries.map((geometry) =>
    geometry.index ? geometry.toNonIndexed() : geometry,
  );
  const merged = mergeGeometries(flat);
  merged.computeVertexNormals();
  return merged;
}
