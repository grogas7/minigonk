import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { createOutlineMaterial, OUTLINE_NORMAL } from '../core/inkOutline';
import { ToonMaterial } from '../core/ToonMaterial';
import { ENEMY_HIT_FLASH_COLOR } from '../data/effects';
import type { EnemyDefinition } from '../data/enemies';
import type { Enemy } from './Enemy';
import { setGlowTint } from './glow';

const INITIAL_CAPACITY = 128;
/**
 * Instance colors only multiply, so it takes a huge factor to turn dark colors white.
 * `ToonMaterial` cuts off what is too much.
 */
const FLASH_GAIN = 100;

// Stands in for a missing model. Unit diameter and standing on its origin, like the models.
const FALLBACK_GEOMETRY = new THREE.SphereGeometry(0.5, 16, 12).translate(0, 0.5, 0);

const NORMAL_COLOR = new THREE.Color(0xffffff);
const FLASH_COLOR = new THREE.Color(ENEMY_HIT_FLASH_COLOR).multiplyScalar(FLASH_GAIN);
const tint = new THREE.Color();
const statusTint = new THREE.Color();
const matrix = new THREE.Matrix4();
const scale = new THREE.Vector3();

/**
 * Draws any number of motionless enemies of one type with two draw calls, one of them for the
 * outlines. They share one glow: elites have batches of their own, and there is never more than
 * one boss.
 */
export class EnemyBatch {
  /** Whether the type has a model that could be shown animated instead. */
  readonly hasModel: boolean;

  private readonly scene: THREE.Scene;
  /** Shared, so it is not disposed here. */
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: ToonMaterial;
  private readonly outlineMaterial: THREE.ShaderMaterial | null;
  private mesh: THREE.InstancedMesh;
  private outline: THREE.InstancedMesh | null = null;
  private capacity = INITIAL_CAPACITY;
  private count = 0;

  constructor(scene: THREE.Scene, definition: EnemyDefinition, assets: AssetLoader) {
    this.scene = scene;
    const geometry = assets.getStillGeometry(definition.model);
    this.hasModel = geometry !== null;
    this.geometry = geometry ?? FALLBACK_GEOMETRY;
    this.material = geometry
      ? new ToonMaterial({ vertexColors: true, side: assets.getSide(definition.model) })
      : new ToonMaterial({ color: definition.color });
    this.outlineMaterial = this.geometry.hasAttribute(OUTLINE_NORMAL)
      ? createOutlineMaterial()
      : null;
    this.mesh = this.createMesh();
  }

  /** Forgets the instances of the last frame, so dead enemies leave no gaps. */
  clear(): void {
    this.count = 0;
  }

  add(enemy: Enemy): void {
    if (this.count === this.capacity) {
      this.grow();
    }
    const { position, radius, yaw, definition } = enemy;
    matrix
      .makeRotationY(yaw)
      .scale(scale.setScalar(definition.size))
      .setPosition(position.x, position.y - radius, position.z);
    this.mesh.setMatrixAt(this.count, matrix);
    setGlowTint(tint, enemy.glowColor, enemy.glowIntensity);
    tint.multiply(statusTint.set(enemy.tint));
    this.mesh.setColorAt(this.count, enemy.isFlashing ? FLASH_COLOR : tint);
    this.count++;
    this.material.emissive.set(enemy.glowColor).multiplyScalar(enemy.glowIntensity);
  }

  /** Hands the added instances to the renderer. */
  commit(): void {
    this.mesh.count = this.count;
    if (this.outline) {
      this.outline.count = this.count;
    }
    if (this.count === 0) {
      return;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.removeMeshes();
    this.material.dispose();
    this.outlineMaterial?.dispose();
  }

  private createMesh(): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, this.capacity);
    mesh.count = 0;
    // Creates the color buffer now; adding it later would recompile the shader mid-run.
    mesh.setColorAt(0, NORMAL_COLOR);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    // Only visible enemies are added in the first place.
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    this.scene.add(mesh);
    if (this.outlineMaterial) {
      const outline = new THREE.InstancedMesh(this.geometry, this.outlineMaterial, 0);
      // The same buffer, so that it is only filled and uploaded once.
      outline.instanceMatrix = mesh.instanceMatrix;
      outline.frustumCulled = false;
      this.scene.add(outline);
      this.outline = outline;
    }
    return mesh;
  }

  private removeMeshes(): void {
    for (const mesh of [this.mesh, this.outline]) {
      mesh?.removeFromParent();
      mesh?.dispose();
    }
  }

  /** The buffers of an instanced mesh have a fixed size, so it is replaced. */
  private grow(): void {
    const old = this.mesh;
    this.removeMeshes();
    this.capacity *= 2;
    this.mesh = this.createMesh();
    this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    if (old.instanceColor) {
      this.mesh.instanceColor?.array.set(old.instanceColor.array);
    }
  }
}
