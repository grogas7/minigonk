import * as THREE from 'three';
import { ARENA_SIZE, GROUND_HEIGHT } from '../data/arena';
import {
  AMBIENT_COLOR,
  AMBIENT_INTENSITY,
  GROUND_LIGHT_COLOR,
  SHADOW_BIAS,
  SHADOW_CASTER_HEIGHT,
  SHADOW_MAP_SIZE,
  SHADOW_MARGIN,
  SHADOW_RECEIVER_DEPTH,
  SHADOW_RECEIVER_HEIGHT,
  SKY_LIGHT_COLOR,
  SKY_LIGHT_INTENSITY,
  SUN_COLOR,
  SUN_DIRECTION,
  SUN_INTENSITY,
} from '../data/graphics';

/** The sun, which is the only light with shadows, and the light of the sky and the ground. */
export class ArenaLights {
  readonly root = new THREE.Group();
  private readonly sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);

  constructor() {
    const { x, y, z } = SUN_DIRECTION;
    this.sun.position.set(x, y, z).setLength(ARENA_SIZE);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    this.sun.shadow.bias = SHADOW_BIAS;
    fitShadowCamera(this.sun);
    this.root.add(
      this.sun,
      this.sun.target,
      new THREE.HemisphereLight(SKY_LIGHT_COLOR, GROUND_LIGHT_COLOR, SKY_LIGHT_INTENSITY),
      new THREE.AmbientLight(AMBIENT_COLOR, AMBIENT_INTENSITY),
    );
  }

  /** Releases the shadow map. */
  dispose(): void {
    this.sun.dispose();
  }
}

/**
 * Covers exactly what can receive a shadow, so that no pixel of the shadow map is wasted.
 * The arena never moves, so this is done once.
 */
function fitShadowCamera({ position, shadow }: THREE.DirectionalLight): void {
  const toLight = new THREE.Matrix4()
    .lookAt(position, new THREE.Vector3(), THREE.Object3D.DEFAULT_UP)
    .setPosition(position)
    .invert();
  const half = ARENA_SIZE / 2 + SHADOW_MARGIN;
  const low = GROUND_HEIGHT - SHADOW_RECEIVER_DEPTH;
  const receivers = boundsOf(toLight, half, low, SHADOW_RECEIVER_HEIGHT);
  // Taller things cast their shadow into the arena from farther away, toward the sun.
  const reach = half + SHADOW_CASTER_HEIGHT;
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

/** Of a square box in the middle of the arena, seen from the light. */
function boundsOf(toLight: THREE.Matrix4, half: number, low: number, high: number): THREE.Box3 {
  return new THREE.Box3(
    new THREE.Vector3(-half, low, -half),
    new THREE.Vector3(half, high, half),
  ).applyMatrix4(toLight);
}
