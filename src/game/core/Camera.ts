import * as THREE from 'three';
import {
  DEFAULT_ZOOM,
  MAX_PAN,
  MAX_ZOOM,
  MIN_ZOOM,
  PAN_RETURN_SHARPNESS,
  PAN_SPEED,
  ZOOM_SPEED,
} from '../data/camera';
import type { Input } from './Input';

const FIELD_OF_VIEW = 60;
const NEAR = 0.1;
const FAR = 200;
/** From the target to the camera. Zooming moves along it, so the viewing angle never changes. */
const VIEW_DIRECTION = new THREE.Vector3(0, 18, 12).normalize();
const FOLLOW_SHARPNESS = 8;
const MAX_DT = 0.1;

export type FollowCameraOptions = {
  readonly input: Pick<Input, 'isDragging' | 'consumeWheel' | 'consumeDrag'>;
  readonly zoomSensitivity: number; // Factor on the zoom speed.
};

/** Follows a target; the wheel zooms and dragging with the right button pans temporarily. */
export class FollowCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly target: THREE.Object3D;
  private readonly options: FollowCameraOptions;
  /** On the ground plane, relative to the target. */
  private readonly panOffset = new THREE.Vector3();
  private readonly desiredPosition = new THREE.Vector3();
  /** Followed position without the shake, so that shaking never makes the camera drift. */
  private readonly basePosition = new THREE.Vector3();
  private zoom = DEFAULT_ZOOM;
  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeTimeLeft = 0;

  constructor(scene: THREE.Scene, target: THREE.Object3D, options: FollowCameraOptions) {
    this.target = target;
    this.options = options;
    this.camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, NEAR, FAR);
    this.basePosition.copy(target.position).addScaledVector(VIEW_DIRECTION, this.zoom);
    this.camera.position.copy(this.basePosition);
    // Aim only once: re-aiming while the position lags would tilt the view.
    this.camera.lookAt(target.position);
    scene.add(this.camera);
  }

  /** The distance the camera is at or still moving to. */
  getZoom(): number {
    return this.zoom;
  }

  /** The camera moves there smoothly. */
  setZoom(distance: number): void {
    this.zoom = THREE.MathUtils.clamp(distance, MIN_ZOOM, MAX_ZOOM);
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
    const step = Math.min(dt, MAX_DT);
    const { input, zoomSensitivity } = this.options;
    this.setZoom(this.zoom + input.consumeWheel() * ZOOM_SPEED * zoomSensitivity);
    this.updatePan(step);

    this.desiredPosition
      .copy(this.target.position)
      .add(this.panOffset)
      .addScaledVector(VIEW_DIRECTION, this.zoom);
    // Exponential smoothing behaves the same at every frame rate.
    const blend = 1 - Math.exp(-FOLLOW_SHARPNESS * step);
    this.basePosition.lerp(this.desiredPosition, blend);
    this.camera.position.copy(this.basePosition);

    const shake = this.currentShake();
    if (shake > 0) {
      this.camera.position.x += THREE.MathUtils.randFloatSpread(2 * shake);
      this.camera.position.y += THREE.MathUtils.randFloatSpread(2 * shake);
      this.camera.position.z += THREE.MathUtils.randFloatSpread(2 * shake);
      // Advanced last, so that even a slow frame shows every shake at least once.
      this.shakeTimeLeft = Math.max(0, this.shakeTimeLeft - dt);
    }
  }

  private updatePan(dt: number): void {
    const { input } = this.options;
    const drag = input.consumeDrag();
    // The view is not rotated around the vertical axis, so screen down is +z.
    this.panOffset.x += drag.x * PAN_SPEED;
    this.panOffset.z += drag.y * PAN_SPEED;
    this.panOffset.clampLength(0, MAX_PAN);
    if (!input.isDragging) {
      this.panOffset.multiplyScalar(Math.exp(-PAN_RETURN_SHARPNESS * dt));
    }
  }

  private currentShake(): number {
    return this.shakeTimeLeft > 0
      ? this.shakeIntensity * (this.shakeTimeLeft / this.shakeDuration)
      : 0;
  }
}
