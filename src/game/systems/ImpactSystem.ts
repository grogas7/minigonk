import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { Slope, Terrain } from '../core/Terrain';
import { MAX_IMPACT_LIGHTS } from '../data/effects';
import type { ImpactEffect, LightEffect } from '../data/effects';
import type { GameEvents } from '../entities/GameEvents';

const MAX_DT = 1 / 30;
/** Size at the start, as a share of the full one. */
const MIN_SIZE = 0.25;
/** Of the shockwaves above the ground. Hides that hills are not quite flat below them. */
const SHOCKWAVE_LIFT = 0.18; // Units.

const UP = new THREE.Vector3(0, 1, 0);

/** Brightest where the surface faces the camera, which makes a ball look soft. */
const FLASH_VERTEX = /* glsl */ `
  varying vec3 vColor;
  varying float vLight;
  void main() {
    vColor = instanceColor;
    vec4 viewPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vec3 viewNormal = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
    vLight = max(0.0, dot(viewNormal, normalize(-viewPosition.xyz)));
    gl_Position = projectionMatrix * viewPosition;
  }
`;
const FLASH_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vLight;
  void main() {
    gl_FragColor = vec4(vColor * vLight * vLight, 1.0);
  }
`;
/** A band that is bright at the rim of the circle and fades toward the middle. */
const SHOCKWAVE_VERTEX = /* glsl */ `
  varying vec3 vColor;
  varying vec2 vPosition;
  void main() {
    vColor = instanceColor;
    vPosition = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const SHOCKWAVE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying vec2 vPosition;
  void main() {
    float radius = length(vPosition);
    float light = smoothstep(0.55, 0.92, radius) * (1.0 - smoothstep(0.92, 1.0, radius));
    gl_FragColor = vec4(vColor * light, 1.0);
  }
`;

type Light = {
  readonly position: THREE.Vector3;
  readonly rotation: THREE.Quaternion;
  readonly color: THREE.Color;
  radius: number;
  duration: number;
  timeLeft: number;
};

/** The flashes and shockwaves of the weapons' impacts, with one draw call for each kind. */
export class ImpactSystem {
  private readonly terrain: Terrain;
  private readonly flashes: LightPool;
  private readonly shockwaves: LightPool;

  constructor(scene: THREE.Scene, events: EventBus<GameEvents>, terrain: Terrain) {
    this.terrain = terrain;
    this.flashes = new LightPool(
      scene,
      new THREE.SphereGeometry(1, 20, 14),
      FLASH_VERTEX,
      FLASH_FRAGMENT,
    );
    this.shockwaves = new LightPool(
      scene,
      new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
      SHOCKWAVE_VERTEX,
      SHOCKWAVE_FRAGMENT,
    );
    events.on('weapon:impact', ({ weapon, position, scale }) => {
      this.show(weapon.impact, weapon.color, position, scale);
    });
    events.on('blast:caused', ({ effect, color, position, scale }) => {
      this.show(effect, color, position, scale);
    });
    events.on('stage:entered', () => {
      this.flashes.clear();
      this.shockwaves.clear();
    });
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    this.flashes.update(step);
    this.shockwaves.update(step);
  }

  dispose(): void {
    this.flashes.dispose();
    this.shockwaves.dispose();
  }

  private show(
    { flash, shockwave }: ImpactEffect,
    color: number,
    position: Readonly<THREE.Vector3>,
    scale = 1,
  ): void {
    if (flash) {
      this.flashes.add(flash, color, scale)?.position.copy(position);
    }
    if (shockwave) {
      this.addShockwave(shockwave, color, scale, position);
    }
  }

  /** Lies on the slope below the impact. */
  private addShockwave(
    effect: LightEffect,
    weaponColor: number,
    scale: number,
    { x, z }: Readonly<THREE.Vector3>,
  ): void {
    const light = this.shockwaves.add(effect, weaponColor, scale);
    if (light) {
      light.position.set(x, this.terrain.getHeightAt(x, z) + SHOCKWAVE_LIFT, z);
      alignToSlope(light.rotation, this.terrain.getSlopeAt(x, z, light.radius));
    }
  }
}

const normal = new THREE.Vector3();

function alignToSlope(rotation: THREE.Quaternion, slope: Slope): void {
  rotation.setFromUnitVectors(UP, normal.set(-slope.x, 1, -slope.z).normalize());
}

/** Shapes that grow and fade, drawn as instances of one mesh. */
class LightPool {
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.InstancedMesh;
  private readonly active: Light[] = [];
  private readonly pool: Light[] = [];
  private readonly matrix = new THREE.Matrix4();
  private readonly scale = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(
    scene: THREE.Scene,
    geometry: THREE.BufferGeometry,
    vertexShader: string,
    fragmentShader: string,
  ) {
    this.geometry = geometry;
    // Fades through its color: added to the picture, black is the same as transparent.
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geometry, this.material, MAX_IMPACT_LIGHTS);
    this.mesh.count = 0;
    // Creates the color buffer that the shaders need.
    this.mesh.setColorAt(0, this.color);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** The caller places the light. Null if there are too many already. */
  add(
    { radius, duration, glow, color }: LightEffect,
    weaponColor: number,
    scale: number,
  ): Light | null {
    if (this.active.length >= MAX_IMPACT_LIGHTS) {
      return null;
    }
    const light = this.pool.pop() ?? createLight();
    light.color.set(color ?? weaponColor).multiplyScalar(glow);
    light.radius = radius * scale;
    light.duration = duration;
    light.timeLeft = duration;
    this.active.push(light);
    return light;
  }

  clear(): void {
    this.pool.push(...this.active);
    this.active.length = 0;
    this.mesh.count = 0;
  }

  update(dt: number): void {
    // Backwards, because finished lights are removed during the loop.
    for (let i = this.active.length - 1; i >= 0; i--) {
      const light = this.active[i];
      if (light && light.timeLeft <= 0) {
        this.active.splice(i, 1);
        this.pool.push(light);
      }
    }
    this.mesh.count = this.active.length;
    if (this.active.length === 0) {
      return;
    }
    let index = 0;
    for (const light of this.active) {
      const { position, rotation, color, radius, duration, timeLeft } = light;
      const remaining = timeLeft / duration;
      // Fast at first, like the blast of an explosion.
      const size = radius * THREE.MathUtils.lerp(1, MIN_SIZE, remaining ** 3);
      this.matrix.compose(position, rotation, this.scale.setScalar(size));
      this.mesh.setMatrixAt(index, this.matrix);
      this.mesh.setColorAt(index, this.color.copy(color).multiplyScalar(remaining));
      index++;
      // Advanced last, so that even a slow frame shows every light at least once.
      light.timeLeft -= dt;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}

function createLight(): Light {
  return {
    position: new THREE.Vector3(),
    rotation: new THREE.Quaternion(),
    color: new THREE.Color(),
    radius: 0,
    duration: 0,
    timeLeft: 0,
  };
}
