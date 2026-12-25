import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OUTLINE_NORMAL } from './inkOutline';
import { ToonMaterial } from './ToonMaterial';

/** Brightness of glowing materials, which only have their color per vertex here. */
const GLOW_GAIN = 3;

/**
 * Freezes a model into a single geometry without bones, with its colors per vertex, so that
 * a crowd can be drawn as instances. Shows the first frame of `clip`, or the bind pose
 * without one. Changes the pose of `root`, so pass a copy. Textures are lost.
 */
export function bakePose(
  root: THREE.Object3D,
  clip: THREE.AnimationClip | undefined,
): THREE.BufferGeometry | null {
  if (clip) {
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(clip).play();
    mixer.update(0);
  }
  root.updateMatrixWorld(true);

  const parts: THREE.BufferGeometry[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      parts.push(bakeMesh(node));
    }
  });
  const merged = parts.length > 0 ? mergeGeometries(parts) : null;
  for (const part of parts) {
    part.dispose();
  }
  return merged;
}

function bakeMesh(mesh: THREE.Mesh): THREE.BufferGeometry {
  const source = mesh.geometry;
  const sourcePositions = source.getAttribute('position');
  const sourceNormals = source.getAttribute('normal');
  const sourceColors = source.getAttribute('color');
  const sourceOutline = source.hasAttribute(OUTLINE_NORMAL)
    ? source.getAttribute(OUTLINE_NORMAL)
    : null;
  const [material] = [mesh.material].flat();
  const tint = colorOf(material);

  const { count } = sourcePositions;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const outlineNormals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const position = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();
  const pose = (point: THREE.Vector3, index: number): THREE.Vector3 => {
    if (mesh instanceof THREE.SkinnedMesh) {
      mesh.applyBoneTransform(index, point);
    }
    return point.applyMatrix4(mesh.matrixWorld);
  };
  for (let i = 0; i < count; i++) {
    pose(position.fromBufferAttribute(sourcePositions, i), i);
    for (const [target, attribute] of [
      [normals, sourceNormals],
      [outlineNormals, sourceOutline],
    ] as const) {
      if (attribute) {
        // Moved along as a second point, because the bones can only transform points.
        normal.fromBufferAttribute(sourcePositions, i);
        normal.x += attribute.getX(i);
        normal.y += attribute.getY(i);
        normal.z += attribute.getZ(i);
        pose(normal, i).sub(position).normalize().toArray(target, i * 3);
      }
    }
    color.copy(tint);
    if (material?.vertexColors && sourceColors) {
      color.r *= sourceColors.getX(i);
      color.g *= sourceColors.getY(i);
      color.b *= sourceColors.getZ(i);
    }
    position.toArray(positions, i * 3);
    color.toArray(colors, i * 3);
  }

  const baked = new THREE.BufferGeometry();
  baked.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  baked.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  baked.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (sourceOutline) {
    baked.setAttribute(OUTLINE_NORMAL, new THREE.BufferAttribute(outlineNormals, 3));
  }
  // Always indexed, because geometries can only be merged if all or none are.
  baked.setIndex(source.index ? source.index.clone() : Array.from({ length: count }, (_, i) => i));
  return baked;
}

function colorOf(material: THREE.Material | undefined): THREE.Color {
  if (material instanceof THREE.MeshStandardMaterial) {
    const { color, emissive } = material;
    const isGlowing = emissive.r + emissive.g + emissive.b > 0;
    return isGlowing ? emissive.clone().multiplyScalar(GLOW_GAIN) : color;
  }
  return material instanceof ToonMaterial ? material.color : new THREE.Color(0xffffff);
}
