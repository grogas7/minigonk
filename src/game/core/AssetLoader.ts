import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GROUNDS } from '../data/arena';
import type { GroundId } from '../data/arena';
import { CROWD_DETAIL, MODEL_LOAD_TIMEOUT, MODELS } from '../data/models';
import type { Attachment, ModelDefinition, ModelId } from '../data/models';
import { applyDyes } from './applyDyes';
import { bakePose } from './bakePose';
import { createCreature } from './createCreature';
import { createOrnament } from './createOrnament';
import { createShape } from './createShape';
import { addOutlines, createOutlineMaterial } from './inkOutline';
import { mergeParts } from './mergeParts';
import type { Recolor } from './mergeParts';
import { prepareThinOut, thinOut } from './thinOut';
import { ToonMaterial } from './ToonMaterial';

/** Animations reach beyond the bind pose that the culling bounds are computed from. */
const BOUNDS_MARGIN = 1.5;
/** Keeps the ground sharp at flat angles. The GPU lowers it to what it supports. */
const GROUND_ANISOTROPY = 8;

/** Changes below this do not count as an animation. */
const STILL_TOLERANCE = 1e-4;

/** What a model is made from. */
type Source = {
  readonly scene: THREE.Object3D;
  readonly animations: readonly THREE.AnimationClip[];
};

type Model = {
  readonly template: THREE.Object3D;
  readonly animations: readonly THREE.AnimationClip[];
  /** Undefined until it is first needed. */
  still?: THREE.BufferGeometry | null;
};

/**
 * Loads the 3D models and ground textures once per page. The game is playable without them, so
 * a missing one is reported as `null` and the entities fall back to primitive shapes and
 * plain colors.
 */
export class AssetLoader {
  /** Whether `preload` has finished, even if some files are missing. */
  ready = false;

  private readonly loader = new GLTFLoader();
  private readonly textureLoader = new THREE.TextureLoader();
  private readonly models = new Map<ModelId, Model>();
  /** By their files, because many models share them. */
  private readonly clips = new Map<string, Promise<readonly THREE.AnimationClip[]>>();
  private readonly outline = createOutlineMaterial();
  private readonly skinnedOutline = createOutlineMaterial();
  private readonly groundTextures = new Map<GroundId, THREE.Texture>();

  /** Never rejects: files that fail to load are left out. */
  async preload(): Promise<void> {
    await Promise.all([
      ...Object.keys(MODELS).filter(isModelId).map((id) => this.load(id)),
      ...Object.keys(GROUNDS).filter(isGroundId).map((id) => this.loadGround(id)),
      prepareThinOut(),
    ]);
    this.ready = true;
  }

  /**
   * A new copy of the model, scaled to its definition's size and standing on its origin.
   * Characters face +Z. Geometries, materials and textures are shared with every other copy.
   */
  get(id: ModelId): THREE.Object3D | null {
    const model = this.models.get(id);
    if (!model) {
      return null;
    }
    // A plain clone would leave the copy bound to the skeleton of the original.
    const copy = cloneSkinned(model.template);
    // Added to every copy, because each one has its own skeleton to share with its outline.
    addOutlines(copy, this.outline, this.skinnedOutline);
    return copy;
  }

  getAnimations(id: ModelId): readonly THREE.AnimationClip[] {
    return this.models.get(id)?.animations ?? [];
  }

  /**
   * The model in its idle pose, without bones and with its colors per vertex, for drawing
   * crowds as instances. Toon models lose most of their triangles, which nobody sees in a
   * crowd. Shared, so callers must not dispose it.
   */
  getStillGeometry(id: ModelId): THREE.BufferGeometry | null {
    const model = this.models.get(id);
    if (!model) {
      return null;
    }
    if (model.still === undefined) {
      const { idleClip, isToon } = MODELS[id];
      const baked = bakePose(
        cloneSkinned(model.template),
        model.animations.find(({ name }) => name === idleClip),
      );
      model.still = baked && isToon ? thinOut(baked, CROWD_DETAIL) : baked;
    }
    return model.still;
  }

  /** Which sides of the faces the model shows. */
  getSide(id: ModelId): THREE.Side {
    let side: THREE.Side = THREE.FrontSide;
    this.models.get(id)?.template.traverse((node) => {
      if (node instanceof THREE.Mesh && node.material instanceof ToonMaterial) {
        ({ side } = node.material);
      }
    });
    return side;
  }

  /** Of the model's first material. 1, the default of three.js, without a model. */
  getRoughness(id: ModelId): number {
    let roughness: number | null = null;
    this.models.get(id)?.template.traverse((node) => {
      if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
        roughness ??= node.material.roughness;
      }
    });
    return roughness ?? 1;
  }

  /** Repeats in both directions. Shared, so callers must not change or dispose it. */
  getGroundTexture(id: GroundId): THREE.Texture | null {
    return this.groundTextures.get(id) ?? null;
  }

  private async loadGround(id: GroundId): Promise<void> {
    try {
      const texture = await withTimeout(
        this.textureLoader.loadAsync(`${import.meta.env.BASE_URL}${GROUNDS[id].file}`),
        MODEL_LOAD_TIMEOUT * 1000,
      );
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = GROUND_ANISOTROPY;
      this.groundTextures.set(id, texture);
    } catch (error) {
      console.warn(`Could not load the ground texture "${id}"`, error);
    }
  }

  private async load(id: ModelId): Promise<void> {
    const definition = MODELS[id];
    try {
      const { attachments = [], animationFiles = [] } = definition;
      const [source, clips, objects] = await withTimeout(
        Promise.all([
          this.loadSource(definition),
          Promise.all(animationFiles.map((file) => this.loadClips(file))),
          Promise.all(attachments.map((attachment) => this.loadAttachment(attachment))),
        ]),
        MODEL_LOAD_TIMEOUT * 1000,
      );
      const { scene } = source;
      // Before attaching anything, which should keep its own colors.
      recolor(scene, definition);
      const dye = createDye(scene, definition);
      for (const { bone, object } of objects) {
        attach(scene, bone, object);
      }
      this.models.set(id, {
        template: createTemplate(scene, definition, dye),
        animations: [...source.animations, ...clips.flat()],
      });
    } catch (error) {
      console.warn(`Could not load the model "${id}"`, error);
    }
  }

  private async loadSource({ file, creature }: ModelDefinition): Promise<Source> {
    if (creature) {
      return createCreature(creature);
    }
    return file === undefined ? { scene: new THREE.Group(), animations: [] } : this.loadFile(file);
  }

  private loadFile(file: string): Promise<GLTF> {
    return this.loader.loadAsync(`${import.meta.env.BASE_URL}${file}`);
  }

  private loadClips(file: string): Promise<readonly THREE.AnimationClip[]> {
    let clips = this.clips.get(file);
    if (!clips) {
      clips = this.loadFile(file).then(({ animations }) => animations.map(withoutStillTracks));
      this.clips.set(file, clips);
    }
    return clips;
  }

  private async loadAttachment({
    source,
    bone,
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = 1,
  }: Attachment): Promise<{ bone: string | undefined; object: THREE.Object3D }> {
    const object = new THREE.Group();
    if ('file' in source) {
      const { scene } = await this.loadFile(source.file);
      const part = source.node === undefined ? scene : scene.getObjectByName(source.node);
      if (!part) {
        throw new Error(`There is no part "${source.node}"`);
      }
      object.add(part);
    } else {
      object.add('parts' in source ? createShape(source.parts) : createOrnament(source.ornament));
    }
    object.position.set(...position);
    object.rotation.set(...rotation);
    object.scale.setScalar(scale);
    return { bone, object };
  }
}

/**
 * Drops the positions and scales that never change. They only repeat what the skeleton has anyway,
 * but make up two thirds of every clip and would cost time in every frame.
 */
function withoutStillTracks(clip: THREE.AnimationClip): THREE.AnimationClip {
  clip.tracks = clip.tracks.filter((track) => {
    const size = track.getValueSize();
    return (
      track instanceof THREE.QuaternionKeyframeTrack ||
      track.values.some(
        (value, i) => Math.abs(value - (track.values[i % size] ?? value)) > STILL_TOLERANCE,
      )
    );
  });
  return clip;
}

function attach(scene: THREE.Object3D, bone: string | undefined, object: THREE.Object3D): void {
  const parent = bone === undefined ? scene : scene.getObjectByName(bone);
  if (!parent) {
    throw new Error(`There is no bone "${bone}"`);
  }
  parent.add(object);
}

/** Only for what is in the scene by now. */
function createDye(scene: THREE.Object3D, { dyes }: ModelDefinition): Recolor | undefined {
  if (!dyes) {
    return undefined;
  }
  const parts = new Set<THREE.Object3D>();
  scene.traverse((node) => parts.add(node));
  return (part, color) => {
    if (parts.has(part)) {
      applyDyes(color, dyes);
    }
  };
}

function createTemplate(
  scene: THREE.Object3D,
  definition: ModelDefinition,
  dye: Recolor | undefined,
): THREE.Object3D {
  for (const name of definition.hiddenNodes ?? []) {
    scene.getObjectByName(name)?.removeFromParent();
  }
  if (definition.isToon) {
    mergeParts(scene, dye);
  }

  const { fitAxis, size, stretch = 1 } = definition;
  // Wrapped, because animations may overwrite the transform of the scene's own nodes.
  const fitted = new THREE.Group();
  fitted.add(scene);
  if (fitAxis) {
    const bounds = new THREE.Box3().setFromObject(scene, true);
    const extent = bounds.getSize(new THREE.Vector3())[fitAxis];
    if (!(extent > 0)) {
      throw new Error('The model is empty');
    }
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = size / extent;
    fitted.scale.setScalar(scale);
    fitted.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  } else {
    fitted.scale.set(size * stretch, size, size * stretch);
  }
  const template = new THREE.Group();
  template.add(fitted);

  // Collected first, because several meshes can share a material.
  const materials = new Set<THREE.MeshStandardMaterial>();
  template.traverse((node) => {
    if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
      materials.add(node.material);
    }
    if (node instanceof THREE.Mesh) {
      // Copied by every clone.
      node.castShadow = true;
      // The soft and coarse shadows that toon models cast on themselves would blur their steps.
      node.receiveShadow = !definition.isToon;
    }
    if (node instanceof THREE.SkinnedMesh) {
      // Copied by every clone, which would otherwise skin all vertices again when it spawns.
      node.computeBoundingSphere();
      if (node.boundingSphere) {
        node.boundingSphere.radius *= BOUNDS_MARGIN;
      }
    }
  });
  for (const material of materials) {
    // Metal shows its surroundings, and turns dark in a scene without an environment map.
    material.metalness = 0;
  }
  return template;
}

function recolor(scene: THREE.Object3D, { colors }: ModelDefinition): void {
  if (!colors) {
    return;
  }
  scene.traverse((node) => {
    if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
      const { name, color, emissive } = node.material;
      const replacement = colors[name];
      if (replacement !== undefined) {
        const glows = emissive.r + emissive.g + emissive.b > 0;
        (glows ? emissive : color).set(replacement);
      }
    }
  });
}

function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out')), milliseconds);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function isModelId(id: string): id is ModelId {
  return id in MODELS;
}

function isGroundId(id: string): id is GroundId {
  return id in GROUNDS;
}
