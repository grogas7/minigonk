import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addOutlineNormals } from './inkOutline';
import { ToonMaterial } from './ToonMaterial';

/** Brightness of glowing materials. Beyond white, which `ToonMaterial` turns into a glow. */
const GLOW_GAIN = 3;

/** The pixels of the texture atlases, by their images, because all parts share them. */
type Atlases = Map<unknown, ImageData | null>;

/** What ties a geometry to the bones. */
type Skin = { readonly skeleton: THREE.Skeleton; readonly bindMatrix: THREE.Matrix4 };

/** Changes the color that a part has at one of its vertices. */
export type Recolor = (part: THREE.Mesh, color: THREE.Color) => void;

/**
 * Replaces all meshes in `root` by a single toon-shaded one, with their colors and textures per
 * vertex. glTF has a mesh for every body part, and each one costs a draw call and a skeleton in
 * every copy. Parts that hang on a bone, such as hats and weapons, become part of the skin.
 * Returns the new mesh.
 */
export function mergeParts(
  root: THREE.Object3D,
  recolor?: Recolor,
): THREE.Mesh<THREE.BufferGeometry, ToonMaterial> {
  root.updateMatrixWorld(true);
  const parts: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      parts.push(node);
    }
  });
  const skin: Skin | null =
    parts.find((part) => part instanceof THREE.SkinnedMesh) ?? createSkin(root);
  const toRoot = root.matrixWorld.clone().invert();
  const atlases: Atlases = new Map();
  const merged = mergeGeometries(
    parts.map((part) => {
      const geometry = copyWithColors(part, atlases, recolor);
      if (skin) {
        bindTo(skin, part, geometry);
      } else {
        geometry.applyMatrix4(toRoot.clone().multiply(part.matrixWorld));
      }
      addOutlineNormals(geometry);
      return geometry;
    }),
  );

  const isDoubleSided = parts.some((part) =>
    [part.material].flat().some(({ side }) => side === THREE.DoubleSide),
  );
  const material = new ToonMaterial({
    vertexColors: true,
    side: isDoubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });
  for (const part of parts) {
    part.removeFromParent();
    part.geometry.dispose();
  }
  if (skin) {
    const mesh = new THREE.SkinnedMesh(merged, material);
    root.add(mesh);
    mesh.bind(skin.skeleton, skin.bindMatrix);
    return mesh;
  }
  const mesh = new THREE.Mesh(merged, material);
  root.add(mesh);
  return mesh;
}

/** For models that have bones, but only rigid parts on them. Null without any bones. */
function createSkin(root: THREE.Object3D): Skin | null {
  const bones: THREE.Bone[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Bone) {
      bones.push(node);
    }
  });
  return bones.length > 0
    ? { skeleton: new THREE.Skeleton(bones), bindMatrix: new THREE.Matrix4() }
    : null;
}

/** Only has the attributes that all parts share, or they could not be merged. */
function copyWithColors(
  part: THREE.Mesh,
  atlases: Atlases,
  recolor: Recolor | undefined,
): THREE.BufferGeometry {
  const source = part.geometry;
  const position = source.getAttribute('position');
  const uv = source.hasAttribute('uv') ? source.getAttribute('uv') : null;
  const [material] = [part.material].flat();
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  const texel = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    color.set(0xffffff);
    if (material instanceof THREE.MeshStandardMaterial) {
      const { emissive, map } = material;
      if (emissive.r + emissive.g + emissive.b > 0) {
        color.copy(emissive).multiplyScalar(GLOW_GAIN);
      } else {
        color.copy(material.color);
        const atlas = map && uv ? atlasOf(map, atlases) : null;
        if (atlas && uv) {
          color.multiply(readTexel(texel, atlas, uv.getX(i), uv.getY(i)));
        }
        recolor?.(part, color);
      }
    }
    color.toArray(colors, i * 3);
  }

  const copy = new THREE.BufferGeometry();
  copy.setAttribute('position', toFloats(position, 3));
  copy.setAttribute('normal', toFloats(source.getAttribute('normal'), 3));
  copy.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const indices = source.index
    ? Array.from({ length: source.index.count }, (_, i) => source.index?.getX(i) ?? 0)
    : Array.from({ length: position.count }, (_, i) => i);
  copy.setIndex(indices);
  return copy;
}

/** Adds the influence of the bones, and moves a part that hangs on one to where the skin is. */
function bindTo(skin: Skin, part: THREE.Mesh, geometry: THREE.BufferGeometry): void {
  const { bones, boneInverses } = skin.skeleton;
  const { count } = geometry.getAttribute('position');
  const indices = new Uint16Array(count * 4);
  let weights = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
  if (part instanceof THREE.SkinnedMesh) {
    // Every file has its own order of the bones, but all parts of a file share it.
    if (!part.skeleton.bones.every((bone, index) => bone === bones[index])) {
      throw new Error(`"${part.name}" has another skeleton`);
    }
    const source = part.geometry.getAttribute('skinIndex');
    for (let i = 0; i < indices.length; i++) {
      indices[i] = source.getComponent(Math.floor(i / 4), i % 4);
    }
    weights = toFloats(part.geometry.getAttribute('skinWeight'), 4);
  } else {
    const index = bones.findIndex((bone) => isInside(part, bone));
    const bone = bones[index];
    const boneInverse = boneInverses[index];
    if (!bone || !boneInverse) {
      throw new Error(`"${part.name}" hangs on no bone`);
    }
    for (let i = 0; i < count; i++) {
      indices[i * 4] = index;
      weights.setX(i, 1);
    }
    // To the bone, and from there to where the skin has it in its bind pose.
    geometry.applyMatrix4(
      skin.bindMatrix
        .clone()
        .invert()
        .multiply(boneInverse.clone().invert())
        .multiply(bone.matrixWorld.clone().invert())
        .multiply(part.matrixWorld),
    );
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', weights);
}

/** Whether `bone` is the closest bone above the node. */
function isInside(node: THREE.Object3D, bone: THREE.Bone): boolean {
  let { parent } = node;
  while (parent && !(parent instanceof THREE.Bone)) {
    ({ parent } = parent);
  }
  return parent === bone;
}

function atlasOf(texture: THREE.Texture, atlases: Atlases): ImageData | null {
  const { image } = texture;
  let atlas = atlases.get(image);
  if (atlas === undefined) {
    atlas = null;
    if (image instanceof ImageBitmap || image instanceof HTMLImageElement) {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context?.drawImage(image, 0, 0);
      atlas = context?.getImageData(0, 0, image.width, image.height) ?? null;
    }
    atlases.set(image, atlas);
  }
  return atlas;
}

function readTexel(target: THREE.Color, atlas: ImageData, u: number, v: number): THREE.Color {
  const { data, width, height } = atlas;
  // The textures repeat. glTF has their origin at the top, like the image.
  const x = Math.min(width - 1, Math.floor((u - Math.floor(u)) * width));
  const y = Math.min(height - 1, Math.floor((v - Math.floor(v)) * height));
  const offset = (y * width + x) * 4;
  return target.setRGB(
    (data[offset] ?? 0) / 255,
    (data[offset + 1] ?? 0) / 255,
    (data[offset + 2] ?? 0) / 255,
    THREE.SRGBColorSpace,
  );
}

/** The files store some attributes as normalized integers. */
function toFloats(
  source: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  itemSize: number,
): THREE.BufferAttribute {
  const values = new Float32Array(source.count * itemSize);
  for (let i = 0; i < values.length; i++) {
    values[i] = source.getComponent(Math.floor(i / itemSize), i % itemSize);
  }
  return new THREE.BufferAttribute(values, itemSize);
}
