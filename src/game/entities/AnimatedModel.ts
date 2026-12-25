import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { cutClip, cutFlinch, cutUpperBody } from '../core/cutClips';
import {
  ANIMATION_FADE,
  ATTACK_FADE,
  DEATH_FADE,
  FLINCH_DURATION,
  MODELS,
} from '../data/models';
import type { AttackId, ModelId } from '../data/models';
import type { GlowingMaterial } from './glow';

/** A dead model falls once and stays in the last pose. */
export type ModelState = 'idle' | 'walk' | 'air' | 'dash' | 'dead';

/**
 * The most that an attack takes over from the state's animation. All of it would need an endless
 * weight.
 */
const MAX_ATTACK_SHARE = 0.98;

/** One entity's copy of a loaded model, with its own materials and animation. */
export class AnimatedModel {
  readonly object: THREE.Object3D;
  /** Owned by this copy, so changing them does not affect other entities. */
  readonly materials: readonly GlowingMaterial[];

  private readonly modelId: ModelId;
  private readonly clips: readonly THREE.AnimationClip[];
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Readonly<Record<ModelState, THREE.AnimationAction | null>>;
  private current: THREE.AnimationAction | null = null;
  private readonly walkSpeed: number;
  private pace = 1;

  private readonly attackActions = new Map<AttackId, THREE.AnimationAction | null>();
  private attackAction: THREE.AnimationAction | null = null;
  private attackTimeLeft = 0;
  /** Seconds in which the attack blends in, and out again. */
  private attackFade = 0;
  /** How much of the upper body follows the attack, from 0 to 1. */
  private attackShare = 0;
  private readonly flinchAction: THREE.AnimationAction | null;

  private constructor(
    object: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    modelId: ModelId,
  ) {
    this.object = object;
    this.clips = clips;
    this.modelId = modelId;
    this.materials = cloneMaterials(object);
    this.mixer = new THREE.AnimationMixer(object);

    const { idleClip, walkClip, airClip, dashClip, flinchClip, deathClip } = MODELS[modelId];
    const { walkClipSpeed = 1, dashClipSpeed = 1 } = MODELS[modelId];
    const usedClips = new Set<THREE.AnimationClip>();
    const createAction = (name: string | undefined, speed = 1): THREE.AnimationAction | null => {
      const clip = this.findClip(name);
      if (!clip) {
        return null;
      }
      // The mixer has a single action per clip, but two states can play one at different speeds.
      const ownClip = usedClips.has(clip) ? clip.clone() : clip;
      usedClips.add(clip);
      return this.mixer.clipAction(ownClip).setEffectiveTimeScale(speed);
    };
    this.walkSpeed = walkClipSpeed;
    const walk = createAction(walkClip, walkClipSpeed);

    const deathSource = this.findClip(deathClip?.name);
    const dead =
      deathClip && deathSource ? this.mixer.clipAction(cutClip(deathSource, deathClip)) : null;
    if (deathClip && dead) {
      dead.setLoop(THREE.LoopOnce, 1).setDuration(deathClip.duration);
      dead.clampWhenFinished = true;
    }
    this.actions = {
      idle: createAction(idleClip),
      walk,
      air: createAction(airClip) ?? walk,
      dash: createAction(dashClip, dashClipSpeed) ?? walk,
      dead,
    };

    const flinchSource = this.findClip(flinchClip);
    this.flinchAction = flinchSource ? this.mixer.clipAction(cutFlinch(flinchSource)) : null;
    this.flinchAction?.setLoop(THREE.LoopOnce, 1).setDuration(FLINCH_DURATION);
  }

  /** Returns null if the model is not loaded; the caller then shows a primitive shape. */
  static create(assets: AssetLoader, modelId: ModelId): AnimatedModel | null {
    const object = assets.get(modelId);
    return object ? new AnimatedModel(object, assets.getAnimations(modelId), modelId) : null;
  }

  /** Whether the model can fall, instead of just disappearing. */
  get canDie(): boolean {
    return this.actions.dead !== null;
  }

  /** Blends into the state's animation, or keeps the current one if the model lacks it. */
  play(state: ModelState): void {
    const next = this.actions[state];
    if (!next || next === this.current) {
      return;
    }
    next.reset().play();
    if (this.current) {
      next.crossFadeFrom(this.current, state === 'dead' ? DEATH_FADE : ANIMATION_FADE, false);
    }
    this.current = next;
    if (state === 'dead') {
      // Blends out from here, or the arms would go on with it while the body falls.
      this.attackTimeLeft = Math.min(this.attackTimeLeft, this.attackFade);
    }
  }

  /**
   * Attacks once with the upper body, within `duration` seconds unless the pose is held. Models
   * without that attack do nothing.
   */
  attack(id: AttackId, duration: number): void {
    const action = this.attackActionOf(id);
    if (!action) {
      return;
    }
    if (action !== this.attackAction) {
      this.stopAttack();
      this.attackAction = action;
    }
    const clipDuration = action.getClip().duration;
    const isHeld = MODELS[this.modelId].attackClips?.[id]?.isHeld ?? false;
    this.attackTimeLeft = isHeld ? clipDuration : duration;
    this.attackFade = this.attackTimeLeft * ATTACK_FADE;
    action.reset().setDuration(this.attackTimeLeft).play();
    this.applyAttackShare(action);
  }

  /** Jerks back once, on top of everything else. */
  flinch(): void {
    const action = this.flinchAction;
    if (action && !action.isRunning()) {
      action.reset().play();
    }
  }

  /** Factor on the speed of the walk, for those who are slowed down. */
  setPace(pace: number): void {
    if (pace !== this.pace) {
      this.pace = pace;
      this.actions.walk?.setEffectiveTimeScale(this.walkSpeed * pace);
    }
  }

  /** Returns to the bind pose, so that the next animation starts without a blend. */
  stop(): void {
    this.stopAttack();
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
    this.updateAttack(dt);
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

  private stopAttack(): void {
    this.attackAction?.stop();
    this.attackAction = null;
    this.attackTimeLeft = 0;
    this.attackShare = 0;
  }

  private updateAttack(dt: number): void {
    const action = this.attackAction;
    if (!action) {
      return;
    }
    this.attackTimeLeft -= dt;
    if (this.attackTimeLeft <= 0) {
      this.stopAttack();
      return;
    }
    // In and out, because the first and the last pose of the clip do not match the state's.
    const step = this.attackTimeLeft > this.attackFade ? dt : -dt;
    this.attackShare = THREE.MathUtils.clamp(this.attackShare + step / this.attackFade, 0, 1);
    this.applyAttackShare(action);
  }

  /** The mixer takes the average by weight, and the state's animation has a weight of 1. */
  private applyAttackShare(action: THREE.AnimationAction): void {
    const share = Math.min(this.attackShare, MAX_ATTACK_SHARE);
    action.setEffectiveWeight(share / (1 - share));
  }

  /** Created when it is first needed: the player has all of them, but uses few. */
  private attackActionOf(id: AttackId): THREE.AnimationAction | null {
    let action = this.attackActions.get(id);
    if (action === undefined) {
      const cut = MODELS[this.modelId].attackClips?.[id];
      const source = this.findClip(cut?.name);
      action = cut && source ? this.mixer.clipAction(cutUpperBody(source, cut)) : null;
      if (action) {
        action.setLoop(THREE.LoopOnce, 1);
        // Holds the last pose while it blends out.
        action.clampWhenFinished = true;
      }
      this.attackActions.set(id, action);
    }
    return action;
  }

  private findClip(name: string | undefined): THREE.AnimationClip | undefined {
    return this.clips.find((candidate) => candidate.name === name);
  }
}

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
