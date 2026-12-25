import * as THREE from 'three';
import {
  DASH_FIELD_OF_VIEW,
  DEFAULT_DISTANCE,
  DEFAULT_PITCH,
  FIELD_OF_VIEW,
  FIELD_OF_VIEW_SHARPNESS,
  JUMP_LOOK_UP,
  MAX_DISTANCE,
  MAX_PITCH,
  MIN_DISTANCE,
  MIN_PITCH,
  MOUSE_SPEED,
  ZOOM_SPEED,
} from '../data/camera';
import type { CameraSettings } from './CameraSettings';
import type { Input } from './Input';
import type { Terrain } from './Terrain';

const NEAR = 0.1;
/** Beyond the mountains on the far side of the horizon, see `MOUNTAIN_RANGES`. */
const FAR = 750;
/** Smoothing of the followed position and the zoom; higher is faster. */
const FOLLOW_SHARPNESS = 8;
/** Much higher, because a view that visibly trails the mouse feels sluggish. */
const ROTATION_SHARPNESS = 30;
const MAX_DT = 0.1;
/** Free space between the ground and both the camera and its view of the target. */
const GROUND_CLEARANCE = 0.4; // Units.
/** Points checked between the target and the camera, which is at most 30 units away. */
const SIGHT_SAMPLES = 24;
/** The first of them: right at the target, the slope it stands on would tilt the view too much. */
const FIRST_SIGHT_SAMPLE = 3;
/** Beyond this, the camera would look at the head of the player only. */
const MAX_TILTED_PITCH = 1.36; // Radians.
const TILT_SHARPNESS = { up: 11, down: 3 }; // Higher is faster.
/** Differences in degrees too small to see, at which the field of view stops changing. */
const FIELD_OF_VIEW_TOLERANCE = 0.01;

/** What the view reacts to besides the target's position. */
export type TargetMotion = {
  readonly isDashing: boolean;
  readonly feet: number; // Y of the soles.
};

export type OrbitCameraOptions = {
  readonly input: Pick<Input, 'consumeWheel' | 'consumeLook'>;
  /** Read every frame, so that changes made during a run apply at once. */
  readonly settings: Pick<CameraSettings, 'sensitivity'>;
  readonly motion: TargetMotion;
  readonly terrain: Pick<Terrain, 'getHeightAt'>;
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
  private readonly aim = new THREE.Vector3();
  /** How far above the target the camera aims. */
  private lookUp = 0;
  private currentYaw = 0;
  private currentPitch = DEFAULT_PITCH;
  /** Added to the pitch because of the hills. */
  private tilt = 0;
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

  /** Jumps to the target instead of following it there, after the target has done the same. */
  snap(): void {
    this.center.copy(this.target.position);
    this.lookUp = 0;
    this.tilt = this.neededTilt();
    this.place();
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

  update(dt: number, realDt: number): void {
    this.readInput();

    const step = Math.min(dt, MAX_DT);
    // Exponential smoothing behaves the same at every frame rate.
    const follow = 1 - Math.exp(-FOLLOW_SHARPNESS * step);
    // In real time, or the view would trail the mouse in slow motion.
    const turn = 1 - Math.exp(-ROTATION_SHARPNESS * Math.min(realDt, MAX_DT));
    this.center.lerp(this.target.position, follow);
    this.currentDistance += (this.desiredDistance - this.currentDistance) * follow;
    this.currentYaw += (this.desiredYaw - this.currentYaw) * turn;
    this.currentPitch += (this.desiredPitch - this.currentPitch) * turn;
    this.lookUp += (this.targetHeight() * JUMP_LOOK_UP - this.lookUp) * follow;
    this.updateFieldOfView(step);
    this.updateTilt(step);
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

  private updateFieldOfView(dt: number): void {
    const { camera } = this;
    const desired = this.options.motion.isDashing ? DASH_FIELD_OF_VIEW : FIELD_OF_VIEW;
    const difference = desired - camera.fov;
    if (difference === 0) {
      return;
    }
    camera.fov =
      Math.abs(difference) < FIELD_OF_VIEW_TOLERANCE
        ? desired
        : camera.fov + difference * (1 - Math.exp(-FIELD_OF_VIEW_SHARPNESS * dt));
    camera.updateProjectionMatrix();
  }

  /** Follows the hills: quickly when one gets in the way, and slowly back. */
  private updateTilt(dt: number): void {
    const desired = this.neededTilt();
    const sharpness = desired > this.tilt ? TILT_SHARPNESS.up : TILT_SHARPNESS.down;
    this.tilt += (desired - this.tilt) * (1 - Math.exp(-sharpness * dt));
  }

  private place(): void {
    const pitch = this.currentPitch + this.tilt;
    const horizontal = Math.cos(pitch) * this.currentDistance;
    this.camera.position.set(
      this.center.x + Math.sin(this.currentYaw) * horizontal,
      this.center.y + Math.sin(pitch) * this.currentDistance,
      this.center.z + Math.cos(this.currentYaw) * horizontal,
    );
    this.stayAboveGround();
    this.aim.copy(this.target.position);
    this.aim.y += this.lookUp;
    this.camera.lookAt(this.aim);
  }

  /**
   * How much more steeply the camera has to look down, so that neither it nor the target is behind a
   * hill. Turning around the target keeps the distance, while a cliff right behind the player would
   * lift the camera far into the sky.
   */
  private neededTilt(): number {
    const { center, options, currentPitch, currentDistance } = this;
    let pitch = currentPitch;
    for (let i = FIRST_SIGHT_SAMPLE; i <= SIGHT_SAMPLES; i++) {
      const distance = (i / SIGHT_SAMPLES) * currentDistance;
      if (distance > Math.cos(pitch) * currentDistance) {
        break;
      }
      const ground = options.terrain.getHeightAt(
        center.x + Math.sin(this.currentYaw) * distance,
        center.z + Math.cos(this.currentYaw) * distance,
      );
      pitch = Math.max(pitch, Math.atan2(ground + GROUND_CLEARANCE - center.y, distance));
    }
    return Math.max(0, Math.min(MAX_TILTED_PITCH, pitch) - currentPitch);
  }

  /** While the tilt is still on its way. */
  private stayAboveGround(): void {
    const { position } = this.camera;
    const ground = this.options.terrain.getHeightAt(position.x, position.z);
    position.y = Math.max(position.y, ground + GROUND_CLEARANCE);
  }

  /** Units above the ground, while in the air. */
  private targetHeight(): number {
    const { x, z } = this.target.position;
    return this.options.motion.feet - this.options.terrain.getHeightAt(x, z);
  }

  private currentShake(): number {
    return this.shakeTimeLeft > 0
      ? this.shakeIntensity * (this.shakeTimeLeft / this.shakeDuration)
      : 0;
  }
}
