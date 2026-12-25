import * as THREE from 'three';
import {
  DEFAULT_DISTANCE,
  DEFAULT_PITCH,
  MAX_DISTANCE,
  MAX_PITCH,
  MIN_DISTANCE,
  MIN_PITCH,
  MOUSE_SPEED,
  ZOOM_SPEED,
} from '../data/camera';
import type { CameraSettings } from './CameraSettings';
import type { Input } from './Input';

const FIELD_OF_VIEW = 60;
const NEAR = 0.1;
const FAR = 200;
/** Smoothing of the followed position and the zoom; higher is faster. */
const FOLLOW_SHARPNESS = 8;
/** Much higher, because a view that visibly trails the mouse feels sluggish. */
const ROTATION_SHARPNESS = 30;
const MAX_DT = 0.1;

export type OrbitCameraOptions = {
  readonly input: Pick<Input, 'consumeWheel' | 'consumeLook'>;
  /** Read every frame, so that changes made during a run apply at once. */
  readonly settings: Pick<CameraSettings, 'sensitivity'>;
};

/** Third-person camera: the mouse turns it around the target, the wheel zooms. */
export class OrbitCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly target: THREE.Object3D;
  private readonly options: OrbitCameraOptions;
  /**
   * The smoothed target position. The angles and the distance are smoothed separately:
   * smoothing the camera position instead would cut across the orbit on fast turns.
   */
  private readonly center = new THREE.Vector3();
  private currentYaw = 0;
  private currentPitch = DEFAULT_PITCH;
  private currentDistance = DEFAULT_DISTANCE;
  private desiredYaw = this.currentYaw;
  private desiredPitch = this.currentPitch;
  private desiredDistance = this.currentDistance;
  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeTimeLeft = 0;

  constructor(scene: THREE.Scene, target: THREE.Object3D, options: OrbitCameraOptions) {
    this.target = target;
    this.options = options;
    this.camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, NEAR, FAR);
    this.center.copy(target.position);
    this.place();
    scene.add(this.camera);
  }

  /** Rotation around Y: at 0 the camera looks toward -Z, and it grows counterclockwise. */
  get yaw(): number {
    return this.currentYaw;
  }

  /** The mouse listeners belong to `Input`, which removes them itself. */
  dispose(): void {
    this.camera.removeFromParent();
  }

  /**
   * Offsets the camera randomly by up to `intensity` units per axis, fading out over
   * `duration` seconds. A weaker shake does not replace a stronger one in progress.
   */
  shake(intensity: number, duration: number): void {
    if (duration <= 0 || intensity < this.currentShake()) {
      return;
    }
    this.shakeIntensity = intensity;
    this.shakeDuration = duration;
    this.shakeTimeLeft = duration;
  }

  update(dt: number): void {
    this.readInput();

    const step = Math.min(dt, MAX_DT);
    // Exponential smoothing behaves the same at every frame rate.
    const follow = 1 - Math.exp(-FOLLOW_SHARPNESS * step);
    const turn = 1 - Math.exp(-ROTATION_SHARPNESS * step);
    this.center.lerp(this.target.position, follow);
    this.currentDistance += (this.desiredDistance - this.currentDistance) * follow;
    this.currentYaw += (this.desiredYaw - this.currentYaw) * turn;
    this.currentPitch += (this.desiredPitch - this.currentPitch) * turn;
    this.place();

    // Added after aiming, so that shaking moves the view without turning it.
    const shake = this.currentShake();
    if (shake > 0) {
      this.camera.position.x += THREE.MathUtils.randFloatSpread(2 * shake);
      this.camera.position.y += THREE.MathUtils.randFloatSpread(2 * shake);
      this.camera.position.z += THREE.MathUtils.randFloatSpread(2 * shake);
      // Advanced last, so that even a slow frame shows every shake at least once.
      this.shakeTimeLeft = Math.max(0, this.shakeTimeLeft - dt);
    }
  }

  private readInput(): void {
    const { input, settings } = this.options;
    this.desiredDistance = THREE.MathUtils.clamp(
      this.desiredDistance + input.consumeWheel() * ZOOM_SPEED,
      MIN_DISTANCE,
      MAX_DISTANCE,
    );
    const look = input.consumeLook();
    const speed = MOUSE_SPEED * settings.sensitivity;
    this.desiredYaw -= look.x * speed;
    // Moving the mouse down looks further down, which takes the camera up.
    this.desiredPitch = THREE.MathUtils.clamp(
      this.desiredPitch + look.y * speed,
      MIN_PITCH,
      MAX_PITCH,
    );
  }

  private place(): void {
    const horizontal = Math.cos(this.currentPitch) * this.currentDistance;
    this.camera.position.set(
      this.center.x + Math.sin(this.currentYaw) * horizontal,
      this.center.y + Math.sin(this.currentPitch) * this.currentDistance,
      this.center.z + Math.cos(this.currentYaw) * horizontal,
    );
    this.camera.lookAt(this.target.position);
  }

  private currentShake(): number {
    return this.shakeTimeLeft > 0
      ? this.shakeIntensity * (this.shakeTimeLeft / this.shakeDuration)
      : 0;
  }
}
