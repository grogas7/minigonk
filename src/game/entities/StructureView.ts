import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { StructureDefinition } from '../data/structures';
import { AnimatedModel } from './AnimatedModel';

const FLOAT_HEIGHT = 0.14; // Units up and down.
const FLOAT_SPEED = 2.2; // Radians per second.
const TURN_SPEED = 0.9; // Radians per second.
/** A shaking token rests for most of the time. */
const SHAKE_INTERVAL = 2.4; // Seconds.
const SHAKE_DURATION = 0.5; // Seconds.
const SHAKE_ANGLE = 0.09; // Radians.
const VANISH_DURATION = 0.5; // Seconds.
/** Of a drained token, relative to its size at the beginning. */
const DRAINED_SCALE = 0.25;
/** From the use until the prisoner runs off, so that they are seen without the bars. */
const PRISONER_DELAY = 1.6; // Seconds.
/** Of a prisoner, on the floor of the cage. */
const PRISONER_HEIGHT = 0.3; // Units.

/** The part of a structure that moves, or disappears once it is used. */
export class StructureView {
  readonly root = new THREE.Group();

  private readonly definition: StructureDefinition;
  private readonly token: THREE.Object3D | null;
  private readonly prisoner: AnimatedModel | null;
  private time = Math.random() * SHAKE_INTERVAL;
  /** From 0, when it is gone, to 1. */
  private presence = 1;
  /** Seconds since the last use, or null before. */
  private usedTime: number | null = null;

  constructor(
    assets: AssetLoader,
    definition: StructureDefinition,
    position: Readonly<THREE.Vector3>,
    yaw: number,
  ) {
    const { token, body, prisoner } = definition;
    this.definition = definition;
    this.root.position.copy(position);
    this.root.rotation.y = yaw;
    this.token = token ? assets.get(token.model) : null;
    if (this.token && token) {
      this.token.position.y = token.height;
      this.root.add(this.token);
    }
    const bodyModel = body ? assets.get(body) : null;
    if (bodyModel) {
      bodyModel.position.y = token?.height ?? 0;
      this.root.add(bodyModel);
    }
    this.prisoner = prisoner ? AnimatedModel.create(assets, prisoner) : null;
    if (this.prisoner) {
      this.prisoner.object.position.y = PRISONER_HEIGHT;
      this.prisoner.play('idle');
      this.root.add(this.prisoner.object);
    }
  }

  /** Has to be called whenever the structure was used. */
  use(): void {
    this.usedTime = 0;
  }

  /**
   * `isReady` is whether it has something to give, and `supply` how much of it, as a share of what
   * there was at the beginning.
   */
  update(dt: number, isReady: boolean, supply: number): void {
    this.time += dt;
    const change = dt / VANISH_DURATION;
    const target = isReady ? 1 : 0;
    this.presence += THREE.MathUtils.clamp(target - this.presence, -change, change);
    this.updateToken(supply);
    if (this.usedTime !== null) {
      this.usedTime += dt;
    }
    this.updatePrisoner(dt);
  }

  dispose(): void {
    this.root.removeFromParent();
    // The geometries and materials of the token belong to the AssetLoader.
    this.prisoner?.dispose();
  }

  private updateToken(supply: number): void {
    const { token } = this;
    const definition = this.definition.token;
    if (!token || !definition) {
      return;
    }
    const { motion, height, drains = false } = definition;
    if (drains) {
      const scale = THREE.MathUtils.lerp(DRAINED_SCALE, 1, supply);
      token.scale.set(scale, 1, scale);
      return;
    }
    token.visible = this.presence > 0;
    // A scale of 0 cannot be inverted, which the normals need.
    token.scale.setScalar(Math.max(0.001, this.presence));
    if (motion === 'float') {
      token.position.y = height + Math.sin(this.time * FLOAT_SPEED) * FLOAT_HEIGHT;
      token.rotation.y = this.time * TURN_SPEED;
    } else if (motion === 'shake') {
      const shake = this.time % SHAKE_INTERVAL;
      const strength = Math.max(0, 1 - shake / SHAKE_DURATION);
      token.rotation.z = Math.sin(shake * 40) * strength * SHAKE_ANGLE;
    }
  }

  /** Stays for a moment, and then vanishes. */
  private updatePrisoner(dt: number): void {
    if (!this.prisoner || !this.prisoner.object.visible) {
      return;
    }
    this.prisoner.update(dt);
    if (this.usedTime !== null && this.usedTime > PRISONER_DELAY) {
      const share = 1 - (this.usedTime - PRISONER_DELAY) / VANISH_DURATION;
      this.prisoner.object.visible = share > 0;
      this.prisoner.object.scale.setScalar(Math.max(0.001, share));
    }
  }
}
