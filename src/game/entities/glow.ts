import type * as THREE from 'three';

/**
 * The factor on the colors of a glowing model. The glow itself only adds light, so without
 * this a purple enemy with a golden glow would turn pink.
 */
export function setGlowTint(target: THREE.Color, color: number, intensity: number): void {
  if (intensity === 0) {
    target.set(0xffffff);
  } else {
    target.set(color).multiplyScalar(1 - intensity);
  }
}
