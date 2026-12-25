import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { ENEMY_HIT_FLASH_COLOR, ENEMY_HIT_FLASH_GLOW } from '../data/effects';
import type { EnemyDefinition } from '../data/enemies';
import type { Enemy } from './Enemy';
import { setGlowTint } from './glow';

const INITIAL_CAPACITY = 128;
/**
 * Instance colors only multiply, so it takes a huge factor to turn dark colors white.
 * `limitFlash` cuts off what is too much.
 */
const FLASH_GAIN = 100;

// Stands in for a missing model. Unit diameter and standing on its origin, like the models.
const FALLBACK_GEOMETRY = new THREE.SphereGeometry(0.5, 16, 12).translate(0, 0.5, 0);

const NORMAL_COLOR = new THREE.Color(0xffffff);
const FLASH_COLOR = new THREE.Color(ENEMY_HIT_FLASH_COLOR).multiplyScalar(FLASH_GAIN);
const tint = new THREE.Color();
const matrix = new THREE.Matrix4();
const scale = new THREE.Vector3();

/**
 * Draws any number of motionless enemies of one type with a single draw call. They share one
 * glow: elites have batches of their own, and there is never more than one boss.
 */
export class EnemyBatch {
  /** Whether the type has a model that could be shown animated instead. */
  readonly hasModel: boolean;

  private readonly scene: THREE.Scene;
  /** Shared, so it is not disposed here. */
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshStandardMaterial;
  private mesh: THREE.InstancedMesh;
  private capacity = INITIAL_CAPACITY;
  private count = 0;

  constructor(scene: THREE.Scene, definition: EnemyDefinition, assets: AssetLoader) {
    this.scene = scene;
    const geometry = assets.getStillGeometry(definition.model);
    this.hasModel = geometry !== null;
    this.geometry = geometry ?? FALLBACK_GEOMETRY;
    this.material = geometry
      ? new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: assets.getRoughness(definition.model),
        })
      : new THREE.MeshStandardMaterial({ color: definition.color });
    limitFlash(this.material);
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
      .scale(scale.set(definition.size, definition.size * enemy.duck, definition.size))
      .setPosition(position.x, position.y - radius, position.z);
    this.mesh.setMatrixAt(this.count, matrix);
    setGlowTint(tint, enemy.glowColor, enemy.glowIntensity);
    this.mesh.setColorAt(this.count, enemy.isFlashing ? FLASH_COLOR : tint);
    this.count++;
    this.material.emissive.set(enemy.glowColor).multiplyScalar(enemy.glowIntensity);
  }

  /** Hands the added instances to the renderer. */
  commit(): void {
    this.mesh.count = this.count;
    if (this.count === 0) {
      return;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.material.dispose();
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
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  /** The buffers of an instanced mesh have a fixed size, so it is replaced. */
  private grow(): void {
    const old = this.mesh;
    this.capacity *= 2;
    this.mesh = this.createMesh();
    this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    if (old.instanceColor) {
      this.mesh.instanceColor?.array.set(old.instanceColor.array);
    }
    old.removeFromParent();
    old.dispose();
  }
}

/**
 * Turns colors beyond white into the same glow that `HitFlash` gives the animated models.
 * The bloom would make an enemy a hundred times brighter than white blind the player.
 */
function limitFlash(material: THREE.MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      totalEmissiveRadiance +=
        ${ENEMY_HIT_FLASH_GLOW.toFixed(2)} * clamp(diffuseColor.rgb - 1.0, 0.0, 1.0);
      diffuseColor.rgb = min(diffuseColor.rgb, vec3(1.0));`,
    );
  };
}
