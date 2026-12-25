import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { createOutlineMaterial, OUTLINE_NORMAL } from '../core/inkOutline';
import { ToonMaterial } from '../core/ToonMaterial';
import type { ModelId } from '../data/models';

const FALLBACK_GEOMETRY = new THREE.SphereGeometry(0.4, 10, 8).translate(0, 0.3, 0);

/** Many motionless copies of a toon model with their outlines, with two draw calls. */
export class ToonInstances {
  readonly root = new THREE.Group();

  private readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, ToonMaterial>;
  private readonly outline: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null;
  private readonly capacity: number;
  private count = 0;

  constructor(assets: AssetLoader, model: ModelId, capacity: number) {
    this.capacity = capacity;
    // Shared, so it is not disposed here.
    const geometry = assets.getStillGeometry(model) ?? FALLBACK_GEOMETRY;
    this.mesh = new THREE.InstancedMesh(
      geometry,
      new ToonMaterial({ vertexColors: geometry.hasAttribute('color') }),
      capacity,
    );
    // Creates the color buffer now; adding it later would recompile the shader mid-run.
    this.mesh.setColorAt(0, new THREE.Color(0xffffff));
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.outline = geometry.hasAttribute(OUTLINE_NORMAL)
      ? new THREE.InstancedMesh(geometry, createOutlineMaterial(), 0)
      : null;
    this.root.add(this.mesh);
    if (this.outline) {
      // The same buffer, so that it is only filled and uploaded once.
      this.outline.instanceMatrix = this.mesh.instanceMatrix;
      this.outline.frustumCulled = false;
      this.root.add(this.outline);
    }
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
    this.clear();
    this.commit();
  }

  /** Forgets the copies of the last frame. */
  clear(): void {
    this.count = 0;
  }

  /** A color beyond white makes the copy glow. */
  add(matrix: THREE.Matrix4, color: THREE.Color): void {
    if (this.count < this.capacity) {
      this.mesh.setMatrixAt(this.count, matrix);
      this.mesh.setColorAt(this.count, color);
      this.count++;
    }
  }

  /** Hands the copies to the renderer. */
  commit(): void {
    this.mesh.count = this.count;
    if (this.outline) {
      this.outline.count = this.count;
    }
    if (this.count > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) {
        this.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const mesh of [this.mesh, this.outline]) {
      mesh?.dispose();
      mesh?.material.dispose();
    }
  }
}
