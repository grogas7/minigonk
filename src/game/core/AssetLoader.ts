import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GROUNDS } from '../data/arena';
import type { GroundId } from '../data/arena';
import { MODEL_LOAD_TIMEOUT, MODELS } from '../data/models';
import type { ModelDefinition, ModelId } from '../data/models';
import { bakePose } from './bakePose';

/** Animations reach beyond the bind pose that the culling bounds are computed from. */
const BOUNDS_MARGIN = 1.5;
/** Keeps the ground sharp at flat angles. The GPU lowers it to what it supports. */
const GROUND_ANISOTROPY = 8;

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
  private readonly groundTextures = new Map<GroundId, THREE.Texture>();

  /** Never rejects: files that fail to load are left out. */
  async preload(): Promise<void> {
    await Promise.all([
      ...Object.keys(MODELS).filter(isModelId).map((id) => this.load(id)),
      ...Object.keys(GROUNDS).filter(isGroundId).map((id) => this.loadGround(id)),
    ]);
    this.ready = true;
  }

  /**
   * A new copy of the model, scaled to its definition's size and standing on its origin.
   * Characters face +Z. Geometries, materials and textures are shared with every other copy.
   */
  get(id: ModelId): THREE.Object3D | null {
    const model = this.models.get(id);
    // A plain clone would leave the copy bound to the skeleton of the original.
    return model ? cloneSkinned(model.template) : null;
  }

  getAnimations(id: ModelId): readonly THREE.AnimationClip[] {
    return this.models.get(id)?.animations ?? [];
  }

  /**
   * The model in its idle pose, without bones and with its colors per vertex, for drawing
   * crowds as instances. Shared, so callers must not dispose it.
   */
  getStillGeometry(id: ModelId): THREE.BufferGeometry | null {
    const model = this.models.get(id);
    if (!model) {
      return null;
    }
    if (model.still === undefined) {
      const { idleClip } = MODELS[id];
      model.still = bakePose(
        cloneSkinned(model.template),
        model.animations.find(({ name }) => name === idleClip),
      );
    }
    return model.still;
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
      const gltf = await withTimeout(
        this.loader.loadAsync(`${import.meta.env.BASE_URL}${definition.file}`),
        MODEL_LOAD_TIMEOUT * 1000,
      );
      this.models.set(id, {
        template: createTemplate(gltf.scene, definition),
        animations: gltf.animations,
      });
    } catch (error) {
      console.warn(`Could not load the model "${id}"`, error);
    }
  }
}

function createTemplate(scene: THREE.Object3D, definition: ModelDefinition): THREE.Object3D {
  for (const name of definition.hiddenNodes ?? []) {
    scene.getObjectByName(name)?.removeFromParent();
  }
  // Before merging, which leaves a single material.
  recolor(scene, definition);
  brighten(scene, definition.brightness ?? 1);
  if (definition.mergeParts) {
    mergeSkinnedParts(scene);
  }

  const bounds = new THREE.Box3().setFromObject(scene, true);
  const size = bounds.getSize(new THREE.Vector3());
  const extent = size[definition.fitAxis];
  if (!(extent > 0)) {
    throw new Error('The model is empty');
  }
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = definition.size / extent;

  // Wrapped, because animations may overwrite the transform of the scene's own nodes.
  const fitted = new THREE.Group();
  fitted.add(scene);
  fitted.scale.setScalar(scale);
  fitted.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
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
      node.receiveShadow = true;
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
      const color = colors[node.material.name];
      if (color !== undefined) {
        node.material.color.set(color);
      }
    }
  });
}

function brighten(scene: THREE.Object3D, factor: number): void {
  // Collected first, because several meshes can share a material.
  const materials = new Set<THREE.MeshStandardMaterial>();
  scene.traverse((node) => {
    if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
      materials.add(node.material);
    }
  });
  for (const { color } of materials) {
    // Nothing reflects more light than it receives. White eyes would glow in the bloom.
    color.setRGB(
      Math.min(1, color.r * factor),
      Math.min(1, color.g * factor),
      Math.min(1, color.b * factor),
    );
  }
}

/**
 * Replaces the skinned meshes by a single one that keeps their colors per vertex. glTF has a
 * mesh for every material, and each one costs a draw call and a skeleton in every copy.
 */
function mergeSkinnedParts(scene: THREE.Object3D): void {
  const parts: THREE.SkinnedMesh[] = [];
  scene.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh) {
      parts.push(node);
    }
  });
  const [first] = parts;
  // Parts that are bound differently would be deformed by the wrong bones.
  if (!first || !parts.every((part) => hasSameBinding(part, first))) {
    return;
  }

  const merged = mergeGeometries(parts.map(withVertexColors));
  // Null if the parts have different vertex attributes; they then stay separate.
  if (!merged) {
    return;
  }
  const [material] = [first.material].flat();
  if (!(material instanceof THREE.MeshStandardMaterial)) {
    return;
  }
  material.color.set(0xffffff);
  material.vertexColors = true;
  for (const part of parts) {
    part.geometry.dispose();
    if (part !== first) {
      part.removeFromParent();
    }
  }
  first.geometry = merged;
}

function hasSameBinding(a: THREE.SkinnedMesh, b: THREE.SkinnedMesh): boolean {
  return (
    a.bindMatrix.equals(b.bindMatrix) &&
    a.skeleton.bones.length === b.skeleton.bones.length &&
    a.skeleton.bones.every((bone, index) => {
      const inverse = a.skeleton.boneInverses[index];
      const otherInverse = b.skeleton.boneInverses[index];
      return (
        bone === b.skeleton.bones[index] &&
        inverse !== undefined &&
        otherInverse !== undefined &&
        inverse.equals(otherInverse)
      );
    })
  );
}

function withVertexColors(part: THREE.SkinnedMesh): THREE.BufferGeometry {
  const geometry = part.geometry.clone();
  const [material] = [part.material].flat();
  const color =
    material instanceof THREE.MeshStandardMaterial ? material.color : new THREE.Color(0xffffff);
  const colors = new Float32Array(geometry.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += 3) {
    color.toArray(colors, i);
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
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
