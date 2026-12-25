import * as THREE from 'three';
import { GROUND_HEIGHT } from '../data/arena';
import {
  AMBIENT_COLOR,
  AMBIENT_INTENSITY,
  SHADOW_BIAS,
  SHADOW_CASTER_HEIGHT,
  SHADOW_DISTANCE,
  SHADOW_MAP_SIZE,
  SHADOW_RECEIVER_DEPTH,
  SHADOW_RECEIVER_HEIGHT,
  SUN_DIRECTION,
} from '../data/graphics';
import type { Mood } from '../data/scenery';

/** From the middle of the shadows to the sun. Only the direction shows. */
const SUN_OFFSET = new THREE.Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z).setLength(
  2 * SHADOW_DISTANCE,
);

/** The sun, which is the only light with shadows, and the light of the sky and the ground. */
export class ArenaLights {
  readonly root = new THREE.Group();
  private readonly sun = new THREE.DirectionalLight();
  private readonly sky = new THREE.HemisphereLight();
  /** Turns directions of the world into those of the shadow map, and back. */
  private readonly toShadowMap = new THREE.Quaternion();
  private readonly fromShadowMap = new THREE.Quaternion();
  /** Reused every frame. */
  private readonly middle = new THREE.Vector3();

  constructor(mood: Mood) {
    this.sun.position.copy(SUN_OFFSET);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    this.sun.shadow.bias = SHADOW_BIAS;
    fitShadowCamera(this.sun);
    this.fromShadowMap.setFromRotationMatrix(
      new THREE.Matrix4().lookAt(SUN_OFFSET, new THREE.Vector3(), THREE.Object3D.DEFAULT_UP),
    );
    this.toShadowMap.copy(this.fromShadowMap).invert();
    this.root.add(
      this.sun,
      this.sun.target,
      this.sky,
      new THREE.AmbientLight(AMBIENT_COLOR, AMBIENT_INTENSITY),
    );
    this.setMood(mood);
  }

  /** Changes the colors. The sun stays where it is, because the shadow map is fitted to it. */
  setMood(mood: Mood): void {
    this.sun.color.set(mood.sunColor);
    this.sun.intensity = mood.sunIntensity;
    this.sky.color.set(mood.skyLightColor);
    this.sky.groundColor.set(mood.groundLightColor);
    this.sky.intensity = mood.skyLightIntensity;
  }

  /** Moves the area with shadows to this position. */
  follow({ x, z }: Readonly<THREE.Vector3>): void {
    const { middle, sun } = this;
    const { left, right, bottom, top } = sun.shadow.camera;
    const pixelWidth = (right - left) / SHADOW_MAP_SIZE;
    const pixelHeight = (top - bottom) / SHADOW_MAP_SIZE;
    // In whole pixels of the shadow map, or the edges of all shadows would flicker.
    middle.set(x, 0, z).applyQuaternion(this.toShadowMap);
    middle.x = Math.round(middle.x / pixelWidth) * pixelWidth;
    middle.y = Math.round(middle.y / pixelHeight) * pixelHeight;
    middle.applyQuaternion(this.fromShadowMap);
    sun.target.position.copy(middle);
    sun.position.copy(middle).add(SUN_OFFSET);
  }

  /** Releases the shadow map. */
  dispose(): void {
    this.sun.dispose();
  }
}

/**
 * Covers exactly what receives a shadow, so that no pixel of the shadow map is wasted. Done once:
 * the camera moves together with the light, which keeps its direction.
 */
function fitShadowCamera({ position, shadow }: THREE.DirectionalLight): void {
  const toLight = new THREE.Matrix4()
    .lookAt(position, new THREE.Vector3(), THREE.Object3D.DEFAULT_UP)
    .setPosition(position)
    .invert();
  const low = GROUND_HEIGHT - SHADOW_RECEIVER_DEPTH;
  const receivers = boundsOf(toLight, SHADOW_DISTANCE, low, SHADOW_RECEIVER_HEIGHT);
  // Taller things cast their shadow into the area from farther away, toward the sun.
  const reach = SHADOW_DISTANCE + SHADOW_CASTER_HEIGHT;
  const casters = boundsOf(toLight, reach, low, SHADOW_CASTER_HEIGHT);
  const { camera } = shadow;
  camera.left = receivers.min.x;
  camera.right = receivers.max.x;
  camera.bottom = receivers.min.y;
  camera.top = receivers.max.y;
  // The light looks along its -Z axis.
  camera.near = -casters.max.z;
  camera.far = -receivers.min.z;
  camera.updateProjectionMatrix();
}

/** Of a square box around the origin, seen from the light. */
function boundsOf(toLight: THREE.Matrix4, half: number, low: number, high: number): THREE.Box3 {
  return new THREE.Box3(
    new THREE.Vector3(-half, low, -half),
    new THREE.Vector3(half, high, half),
  ).applyMatrix4(toLight);
}
