import * as THREE from 'three';
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';

/** Smooth noise between -1 and 1. The same seed always gives the same noise. */
export function createNoise(seed: number): SimplexNoise {
  // Seeds the generator; the calls without an argument continue its sequence.
  THREE.MathUtils.seededRandom(seed);
  return new SimplexNoise({ random: () => THREE.MathUtils.seededRandom() });
}
