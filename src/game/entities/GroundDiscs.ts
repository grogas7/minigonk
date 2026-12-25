import * as THREE from 'three';
import type { HeightField } from '../core/HeightField';
import type { Terrain } from '../core/Terrain';
import { GROUND_DISC } from '../data/effects';

const SEGMENTS = 40;
/** Rings of vertices, as shares of the radius, so that the circles follow the hills. */
const RINGS = [0, 0.25, 0.5, 0.75, 1];

const VERTEX = /* glsl */ `
  uniform sampler2D heights;
  uniform float mapSize;
  uniform float mapPoints;
  // Share of the radius, and the angle in turns.
  attribute vec2 polar;
  // The middle and the radius.
  attribute vec3 place;
  attribute vec3 tint;
  // Opacity of the rim and of the filled part, and up to which share of the radius it is filled.
  attribute vec3 look;
  varying vec2 vPolar;
  varying vec3 vTint;
  varying vec3 vLook;
  varying float vRadius;
  void main() {
    vPolar = polar;
    vTint = tint;
    vLook = look;
    vRadius = place.z;
    float angle = polar.y * 6.2831853;
    vec2 point = place.xy + vec2(sin(angle), cos(angle)) * polar.x * place.z;
    // The pixels of the map are the corners of the squares that the ground is made of.
    vec2 pixel = ((point / mapSize + 0.5) * (mapPoints - 1.0) + 0.5) / mapPoints;
    float height = texture2D(heights, pixel).r + ${GROUND_DISC.lift.toFixed(2)};
    gl_Position = projectionMatrix * viewMatrix * vec4(point.x, height, point.y, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec2 vPolar;
  varying vec3 vTint;
  varying vec3 vLook;
  varying float vRadius;
  void main() {
    float width = ${GROUND_DISC.rimWidth.toFixed(2)} / vRadius;
    float rim = smoothstep(1.0 - 2.0 * width, 1.0 - width, vPolar.x);
    float filled = step(vPolar.x, vLook.z);
    // The edge of the filled part is brighter, so that one can see it grow.
    float front = filled * smoothstep(vLook.z - 2.5 * width, vLook.z, vPolar.x);
    float alpha = max(rim * vLook.x, vLook.y * (filled + front));
    gl_FragColor = vec4(vTint * (1.0 + 0.8 * max(rim, front)), min(1.0, alpha));
  }
`;

export type DiscLook = {
  readonly color: number;
  /** From 0 to 1. */
  readonly rimOpacity: number;
  /** Defaults to 0. */
  readonly fillOpacity?: number;
  /** Up to which share of the radius it is filled. Defaults to 1. */
  readonly fill?: number;
};

/** Circles on the ground that follow its hills, all with a single draw call. */
export class GroundDiscs {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  private readonly terrain: Terrain;
  private readonly capacity: number;
  private readonly places: THREE.InstancedBufferAttribute;
  private readonly tints: THREE.InstancedBufferAttribute;
  private readonly looks: THREE.InstancedBufferAttribute;
  private readonly color = new THREE.Color();
  private readonly heights: { value: THREE.DataTexture | null } = { value: null };
  private readonly mapSize = { value: 1 };
  private readonly mapPoints = { value: 1 };
  /** The one that the heights are from. */
  private hills: HeightField | null = null;
  private count = 0;

  constructor(terrain: Terrain, capacity: number) {
    this.terrain = terrain;
    this.capacity = capacity;
    const createAttribute = (itemSize: number): THREE.InstancedBufferAttribute =>
      new THREE.InstancedBufferAttribute(
        new Float32Array(capacity * itemSize),
        itemSize,
      ).setUsage(THREE.DynamicDrawUsage);
    this.places = createAttribute(3);
    this.tints = createAttribute(3);
    this.looks = createAttribute(3);
    const geometry = createDisc();
    geometry.setAttribute('place', this.places);
    geometry.setAttribute('tint', this.tints);
    geometry.setAttribute('look', this.looks);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          heights: this.heights,
          mapSize: this.mapSize,
          mapPoints: this.mapPoints,
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    // Its vertices are nowhere near where it is drawn.
    this.mesh.frustumCulled = false;
  }

  /** Forgets the circles of the last frame. */
  clear(): void {
    this.count = 0;
  }

  add(
    { x, z }: { readonly x: number; readonly z: number },
    radius: number,
    { color, rimOpacity, fillOpacity = 0, fill = 1 }: DiscLook,
  ): void {
    if (this.count >= this.capacity) {
      return;
    }
    this.places.setXYZ(this.count, x, z, radius);
    this.color.set(color);
    this.tints.setXYZ(this.count, this.color.r, this.color.g, this.color.b);
    this.looks.setXYZ(this.count, rimOpacity, fillOpacity, fill);
    this.count++;
  }

  /** Hands the circles to the renderer. */
  commit(): void {
    const { geometry } = this.mesh;
    geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count === 0) {
      return;
    }
    this.updateHeights();
    for (const attribute of [this.places, this.tints, this.looks]) {
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.heights.value?.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  /** Only after the ground has changed. */
  private updateHeights(): void {
    const { hills } = this.terrain;
    if (hills === this.hills) {
      return;
    }
    this.hills = hills;
    this.heights.value?.dispose();
    const points = hills.segments + 1;
    const texture = new THREE.DataTexture(
      // Half floats, because not every device can blend between full ones.
      Uint16Array.from(hills.heights, (height) => THREE.DataUtils.toHalfFloat(height)),
      points,
      points,
      THREE.RedFormat,
      THREE.HalfFloatType,
    );
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    this.heights.value = texture;
    this.mapSize.value = hills.size;
    this.mapPoints.value = points;
  }
}

/** Rings of squares around the middle. The shader places them. */
function createDisc(): THREE.InstancedBufferGeometry {
  const polar: number[] = [];
  const indices: number[] = [];
  RINGS.forEach((share, ring) => {
    for (let i = 0; i <= SEGMENTS; i++) {
      polar.push(share, i / SEGMENTS);
      if (ring > 0 && i < SEGMENTS) {
        const outer = ring * (SEGMENTS + 1) + i;
        const inner = outer - (SEGMENTS + 1);
        indices.push(inner, outer, outer + 1, inner, outer + 1, inner + 1);
      }
    }
  });
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('polar', new THREE.Float32BufferAttribute(polar, 2));
  geometry.setIndex(indices);
  geometry.instanceCount = 0;
  return geometry;
}
