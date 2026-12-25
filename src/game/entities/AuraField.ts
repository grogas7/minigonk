import * as THREE from 'three';
import { distanceToRect, levelAt } from '../core/Terrain';
import type { Terrain } from '../core/Terrain';
import { AURA_FIELD } from '../data/effects';

const SEGMENTS = 72;
/** Rings of vertices, as shares of the radius; closer together than the squares of the ground. */
const RINGS = [0, 0.17, 0.34, 0.5, 0.65, 0.78, 0.89, 1];
const VERTICES_PER_RING = SEGMENTS + 1;
/** Platforms up to this far above the player's surface count as the same one. */
const LEVEL_TOLERANCE = 0.05; // Units.
/** Of a point; `Terrain.findSurface` finds nothing within a radius of 0. */
const POINT_RADIUS = 0.001; // Units.

const VERTEX = /* glsl */ `
  // Share of the radius, and the angle in turns.
  attribute vec2 polar;
  varying vec2 vPolar;
  void main() {
    vPolar = polar;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  uniform vec3 color;
  uniform float opacity;
  uniform float rimOpacity;
  uniform float glow;
  uniform float waveOpacity;
  // Progress from one pulse to the next, from 0 to 1.
  uniform float wave;
  // In turns.
  uniform float rotation;
  varying vec2 vPolar;

  float band(float from, float to, float softness) {
    float inner = smoothstep(from - softness, from, vPolar.x);
    return inner * (1.0 - smoothstep(to, to + softness, vPolar.x));
  }

  void main() {
    float strength = 1.0 - wave;
    float area = opacity * (0.3 + 0.7 * vPolar.x * vPolar.x);
    float rim = band(0.955, 0.985, 0.015) * mix(0.7, 1.0, strength);
    float dashes = smoothstep(0.35, 0.45, abs(fract(vPolar.y * 24.0 + rotation) - 0.5) * 2.0);
    float marks = band(0.84, 0.885, 0.012) * dashes * 0.45;
    float light = smoothstep(wave - 0.22, wave, vPolar.x) * step(vPolar.x, wave) * strength;
    float alpha = min(1.0, area + rim * rimOpacity + marks + light * waveOpacity);
    gl_FragColor = vec4(color * mix(1.0, glow * (1.0 + strength), max(rim, light)), alpha);
  }
`;

/** The visible area of an aura. It lies on the ground, on hills, ramps and platforms alike. */
export class AuraField {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  private readonly terrain: Terrain;
  private readonly positions = new THREE.BufferAttribute(
    new Float32Array(RINGS.length * VERTICES_PER_RING * 3),
    3,
  ).setUsage(THREE.DynamicDrawUsage);
  private readonly color = { value: new THREE.Color() };
  private readonly wave = { value: 0 };
  private readonly rotation = { value: 0 };

  constructor(terrain: Terrain) {
    this.terrain = terrain;
    const { opacity, rimOpacity, glow, waveOpacity } = AURA_FIELD;
    this.mesh = new THREE.Mesh(
      createGeometry(this.positions),
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          color: this.color,
          wave: this.wave,
          rotation: this.rotation,
          opacity: { value: opacity },
          rimOpacity: { value: rimOpacity },
          glow: { value: glow },
          waveOpacity: { value: waveOpacity },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /**
   * `level` is the height of the surface that the player stands on or would land on, and `wave`
   * the progress from one pulse to the next, from 0 to 1.
   */
  update(
    dt: number,
    { x, z }: Readonly<THREE.Vector3>,
    level: number,
    radius: number,
    color: number,
    wave: number,
  ): void {
    this.color.value.set(color);
    this.wave.value = wave;
    this.rotation.value = (this.rotation.value + (AURA_FIELD.spin * dt) / (Math.PI * 2)) % 1;

    const isNearPlatform = this.terrain.surfaces.some(
      (surface) => distanceToRect(surface, x, z) < radius,
    );
    let index = 0;
    for (const share of RINGS) {
      for (let i = 0; i < VERTICES_PER_RING; i++) {
        const angle = (i / SEGMENTS) * Math.PI * 2;
        const pointX = x + Math.sin(angle) * share * radius;
        const pointZ = z + Math.cos(angle) * share * radius;
        const height = isNearPlatform
          ? this.surfaceHeightAt(pointX, pointZ, level, radius)
          : this.terrain.getHeightAt(pointX, pointZ);
        this.positions.setXYZ(index, pointX, height + AURA_FIELD.lift, pointZ);
        index++;
      }
    }
    this.positions.needsUpdate = true;
  }

  /** Writes a random point on the rim of the area to `target`. */
  pickRimPoint(target: THREE.Vector3): void {
    const first = (RINGS.length - 1) * VERTICES_PER_RING;
    target.fromBufferAttribute(this.positions, first + Math.floor(Math.random() * SEGMENTS));
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  /** Of the ground, or of a platform or ramp that is not above the player's own surface. */
  private surfaceHeightAt(x: number, z: number, level: number, radius: number): number {
    const surface = this.terrain.findSurface(
      x,
      z,
      POINT_RADIUS,
      level + LEVEL_TOLERANCE,
      // Ramps rise from the player's surface to beyond it.
      level + radius,
    );
    return surface ? levelAt(surface, x, z) : this.terrain.getHeightAt(x, z);
  }
}

/** Rings of squares around the middle, whose positions are set every frame. */
function createGeometry(positions: THREE.BufferAttribute): THREE.BufferGeometry {
  const polar: number[] = [];
  const indices: number[] = [];
  RINGS.forEach((share, ring) => {
    for (let i = 0; i < VERTICES_PER_RING; i++) {
      polar.push(share, i / SEGMENTS);
      if (ring > 0 && i < SEGMENTS) {
        const outer = ring * VERTICES_PER_RING + i;
        const inner = outer - VERTICES_PER_RING;
        indices.push(inner, outer, outer + 1, inner, outer + 1, inner + 1);
      }
    }
  });
  return new THREE.BufferGeometry()
    .setAttribute('position', positions)
    .setAttribute('polar', new THREE.Float32BufferAttribute(polar, 2))
    .setIndex(indices);
}
