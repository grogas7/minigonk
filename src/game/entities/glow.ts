import * as THREE from 'three';

/** The materials of the entities, which can light up. */
export type GlowingMaterial = THREE.MeshStandardMaterial | THREE.MeshToonMaterial;

/** The intensity from which on nothing is left of a model's own colors. */
const FULL_TINT_INTENSITY = 0.25;

const glow = new THREE.Color();

/**
 * The factor on the colors of a glowing model. The glow itself only adds light, so without
 * this a purple enemy with a golden glow would turn pink.
 */
export function setGlowTint(target: THREE.Color, color: number, intensity: number): void {
  target
    .set(0xffffff)
    .lerp(glow.set(color), Math.min(1, intensity / FULL_TINT_INTENSITY))
    .multiplyScalar(1 - intensity);
}
