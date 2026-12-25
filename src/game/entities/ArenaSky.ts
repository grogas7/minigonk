import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNoise } from '../core/createNoise';
import {
  FOG_DENSITY,
  HORIZON_COLOR,
  MOUNTAIN_RANGES,
  MOUNTAIN_SEED,
  SKY_COLOR,
} from '../data/arena';
import type { MountainRange } from '../data/arena';

const GRADIENT_ROWS = 256;
const MOUNTAIN_SEGMENTS = 144;
/** Below the ground, so that no gap opens between the two. */
const MOUNTAIN_FOOT = -4; // Units.

/** The background, the fog and the mountains at the horizon. */
export class ArenaSky {
  readonly mountains: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  private readonly scene: THREE.Scene;
  private readonly gradient = createGradient();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    scene.background = this.gradient;
    scene.fog = new THREE.FogExp2(HORIZON_COLOR, FOG_DENSITY);

    const noise = createNoise(MOUNTAIN_SEED);
    const ranges = MOUNTAIN_RANGES.map((range, index) =>
      createRange(range, (x, z) => noise.noise3d(x, index * 10, z)),
    );
    this.mountains = new THREE.Mesh(
      mergeGeometries(ranges),
      // Their colors already include the fog, which would swallow them at this distance.
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }),
    );
    for (const range of ranges) {
      range.dispose();
    }
  }

  dispose(): void {
    this.scene.background = null;
    this.scene.fog = null;
    this.gradient.dispose();
    this.mountains.geometry.dispose();
    this.mountains.material.dispose();
  }
}

/** A vertical gradient, projected around the scene. Below the horizon it has one color. */
function createGradient(): THREE.DataTexture {
  const horizon = new THREE.Color(HORIZON_COLOR);
  const zenith = new THREE.Color(SKY_COLOR);
  const color = new THREE.Color();
  // More than 8 bits per channel, because dark gradients show steps otherwise.
  const data = new Uint16Array(GRADIENT_ROWS * 4);
  for (let row = 0; row < GRADIENT_ROWS; row++) {
    // The first row is straight down.
    const height = Math.max(0, (row / (GRADIENT_ROWS - 1)) * 2 - 1);
    // The square root keeps the glow close to the horizon.
    color.lerpColors(horizon, zenith, Math.sqrt(height));
    data.set(
      [color.r, color.g, color.b, 1].map((channel) => THREE.DataUtils.toHalfFloat(channel)),
      row * 4,
    );
  }
  const texture = new THREE.DataTexture(
    data,
    1,
    GRADIENT_ROWS,
    THREE.RGBAFormat,
    THREE.HalfFloatType,
  );
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** A jagged wall around the scene, which fades into the horizon at its foot. */
function createRange(
  { distance, minHeight, maxHeight, color }: MountainRange,
  noiseAt: (x: number, z: number) => number,
): THREE.BufferGeometry {
  const foot = new THREE.Color(HORIZON_COLOR);
  const peak = new THREE.Color(color);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= MOUNTAIN_SEGMENTS; i++) {
    const angle = (i / MOUNTAIN_SEGMENTS) * Math.PI * 2;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    // Sampled on circles, so that the end meets the beginning.
    const shape = noiseAt(x * 2.5, z * 2.5) * 0.65 + noiseAt(x * 11, z * 11) * 0.35;
    const height = THREE.MathUtils.mapLinear(shape, -1, 1, minHeight, maxHeight);
    positions.push(x * distance, MOUNTAIN_FOOT, z * distance);
    positions.push(x * distance, height, z * distance);
    colors.push(...foot.toArray(), ...peak.toArray());
    if (i < MOUNTAIN_SEGMENTS) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    .setIndex(indices);
}
