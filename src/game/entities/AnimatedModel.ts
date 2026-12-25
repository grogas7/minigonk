import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { ANIMATION_FADE, ATTACK_FADE, MODELS } from '../data/models';
import type { AttackClip, ModelId } from '../data/models';
import type { GlowingMaterial } from './glow';

export type ModelState = 'idle' | 'walk' | 'air' | 'dash';

/** Frames per second at which the clips are cut. */
const CLIP_RATE = 30;

/** One entity's copy of a loaded model, with its own materials and animation. */
export class AnimatedModel {
  readonly object: THREE.Object3D;
  /** Owned by this copy, so changing them does not affect other entities. */
  readonly materials: readonly GlowingMaterial[];

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Readonly<Record<ModelState, THREE.AnimationAction | null>>;
  private current: THREE.AnimationAction | null = null;
  private readonly attackAction: THREE.AnimationAction | null;

  private constructor(
    object: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    modelId: ModelId,
  ) {
    this.object = object;
    this.materials = cloneMaterials(object);
    this.mixer = new THREE.AnimationMixer(object);

    const { idleClip, walkClip, airClip, dashClip, attackClip } = MODELS[modelId];
    const { walkClipSpeed = 1, dashClipSpeed = 1 } = MODELS[modelId];
    const findClip = (name: string | undefined): THREE.AnimationClip | undefined =>
      clips.find((candidate) => candidate.name === name);
    const usedClips = new Set<THREE.AnimationClip>();
    const createAction = (name: string | undefined, speed = 1): THREE.AnimationAction | null => {
      const clip = findClip(name);
      if (!clip) {
        return null;
      }
      // The mixer has a single action per clip, but two states can play one at different speeds.
      const ownClip = usedClips.has(clip) ? clip.clone() : clip;
      usedClips.add(clip);
      return this.mixer.clipAction(ownClip).setEffectiveTimeScale(speed);
    };
    const walk = createAction(walkClip, walkClipSpeed);
    this.actions = {
      idle: createAction(idleClip),
      walk,
      air: createAction(airClip) ?? walk,
      dash: createAction(dashClip, dashClipSpeed) ?? walk,
    };

    const source = findClip(attackClip?.name);
    this.attackAction =
      attackClip && source ? this.mixer.clipAction(cutAttack(source, attackClip)) : null;
    this.attackAction?.setLoop(THREE.LoopOnce, 1);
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

  /** Swings once on top of the state's animation, within `duration` seconds. */
  attack(duration: number): void {
    const action = this.attackAction;
    if (action) {
      const speed = Math.max(1, action.getClip().duration / duration);
      action.reset().setEffectiveTimeScale(speed).play();
    }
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
    const action = this.attackAction;
    if (action?.isRunning()) {
      // In and out, because the first and the last pose of the clip do not match the state's.
      const progress = action.time / action.getClip().duration;
      const weight = Math.min(progress, 1 - progress) / ATTACK_FADE;
      action.setEffectiveWeight(THREE.MathUtils.clamp(weight, 0, 1));
    }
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

/** Turns part of a clip into what it adds to the first pose of the whole clip. */
function cutAttack(clip: THREE.AnimationClip, { from, to }: AttackClip): THREE.AnimationClip {
  const part = THREE.AnimationUtils.subclip(
    clip,
    `${clip.name}|attack`,
    Math.round(from * CLIP_RATE),
    Math.round(to * CLIP_RATE),
    CLIP_RATE,
  );
  // Below the hips the state's animation goes on, or the feet would slide.
  part.tracks = part.tracks.filter(({ name }) => UPPER_BODY.test(name));
  return THREE.AnimationUtils.makeClipAdditive(part, 0, clip, CLIP_RATE);
}

const UPPER_BODY = /^(spine|chest|head|upperarm|lowerarm|wrist|hand)/;

function cloneMaterials(object: THREE.Object3D): GlowingMaterial[] {
  const clones = new Map<THREE.Material, GlowingMaterial>();
  object.traverse((node) => {
    // Every mesh has a single material; outlines share theirs with all others.
    if (!(node instanceof THREE.Mesh)) {
      return;
    }
    const original: unknown = node.material;
    if (
      original instanceof THREE.MeshStandardMaterial ||
      original instanceof THREE.MeshToonMaterial
    ) {
      const clone = clones.get(original) ?? original.clone();
      clones.set(original, clone);
      node.material = clone;
    }
  });
  return [...clones.values()];
}
