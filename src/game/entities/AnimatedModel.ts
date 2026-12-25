import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { ANIMATION_FADE, MODELS } from '../data/models';
import type { ModelId } from '../data/models';

export type ModelState = 'idle' | 'walk' | 'air';

/** One entity's copy of a loaded model, with its own materials and animation. */
export class AnimatedModel {
  readonly object: THREE.Object3D;
  /** Owned by this copy, so changing them does not affect other entities. */
  readonly materials: readonly THREE.MeshStandardMaterial[];

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Readonly<Record<ModelState, THREE.AnimationAction | null>>;
  private current: THREE.AnimationAction | null = null;

  private constructor(
    object: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    modelId: ModelId,
  ) {
    this.object = object;
    this.materials = cloneMaterials(object);
    this.mixer = new THREE.AnimationMixer(object);

    const { idleClip, walkClip, airClip, walkClipSpeed = 1 } = MODELS[modelId];
    const createAction = (name: string | undefined): THREE.AnimationAction | null => {
      const clip = clips.find((candidate) => candidate.name === name);
      return clip ? this.mixer.clipAction(clip) : null;
    };
    const walk = createAction(walkClip);
    walk?.setEffectiveTimeScale(walkClipSpeed);
    this.actions = { idle: createAction(idleClip), walk, air: createAction(airClip) ?? walk };
  }

  /** Returns null if the model is not loaded; the caller then shows a primitive shape. */
  static create(assets: AssetLoader, modelId: ModelId): AnimatedModel | null {
    const object = assets.get(modelId);
    return object ? new AnimatedModel(object, assets.getAnimations(modelId), modelId) : null;
  }

  /** Blends into the state's animation, or keeps the current one if the model lacks it. */
  play(state: ModelState): void {
    const next = this.actions[state];
    if (!next || next === this.current) {
      return;
    }
    next.reset().play();
    if (this.current) {
      next.crossFadeFrom(this.current, ANIMATION_FADE, false);
    }
    this.current = next;
  }

  /** Returns to the bind pose, so that the next animation starts without a blend. */
  stop(): void {
    this.mixer.stopAllAction();
    this.current = null;
  }

  /** Jumps to a random moment, so that a crowd does not move in lockstep. */
  randomizePhase(): void {
    if (this.current) {
      this.current.time = Math.random() * this.current.getClip().duration;
      // Applied now, or the first frame would show the bind pose.
      this.mixer.update(0);
    }
  }

  update(dt: number): void {
    this.mixer.update(dt);
  }

  /** Geometries and textures belong to the AssetLoader and stay loaded. */
  dispose(): void {
    this.mixer.stopAllAction();
    this.object.traverse((node) => {
      if (node instanceof THREE.SkinnedMesh) {
        // Each copy has a bone texture of its own on the GPU.
        node.skeleton.dispose();
      }
    });
    for (const material of this.materials) {
      material.dispose();
    }
  }
}

function cloneMaterials(object: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const clones = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  object.traverse((node) => {
    // glTF gives every mesh a single material; parts with several become several meshes.
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) {
      return;
    }
    const original = node.material;
    const clone = clones.get(original) ?? original.clone();
    clones.set(original, clone);
    node.material = clone;
  });
  return [...clones.values()];
}
