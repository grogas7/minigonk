import * as THREE from 'three';
import { OUTLINE } from '../data/graphics';

/** The direction in which the outline grows; see `addOutlineNormals`. */
export const OUTLINE_NORMAL = 'outlineNormal';

/** Vertices closer together than this count as the same point. */
const POINT_PRECISION = 1e4; // Per unit.

const VERTEX = /* glsl */ `
  attribute vec3 ${OUTLINE_NORMAL};
  uniform float width;
  uniform float maxWidth;
  #include <common>
  #include <skinning_pars_vertex>
  #include <fog_pars_vertex>
  void main() {
    vec3 transformed = position;
    vec3 objectNormal = ${OUTLINE_NORMAL};
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    vec4 mvPosition = vec4(transformed, 1.0);
    vec4 direction = vec4(objectNormal, 0.0);
    #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
      direction = instanceMatrix * direction;
    #endif
    mvPosition = modelViewMatrix * mvPosition;
    direction = modelViewMatrix * direction;
    // The height of the picture at this distance, in units.
    float pictureHeight = -mvPosition.z * 2.0 / projectionMatrix[1][1];
    mvPosition.xyz += normalize(direction.xyz) * min(width * pictureHeight, maxWidth);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const FRAGMENT = /* glsl */ `
  uniform vec3 color;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    gl_FragColor = vec4(color, 1.0);
    #include <fog_fragment>
  }
`;

/**
 * For a second, slightly inflated copy of a mesh of which only the inside is drawn: it sticks out
 * around the original as a dark line. The geometry needs `addOutlineNormals`.
 */
export function createOutlineMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        color: { value: new THREE.Color(OUTLINE.color) },
        width: { value: OUTLINE.width },
        maxWidth: { value: OUTLINE.maxWidth },
      },
    ]),
    side: THREE.BackSide,
    fog: true,
  });
}

/**
 * Adds an outline to every mesh in `root` that has the normals for it. Skinned meshes need a
 * material of their own: switching one between both kinds would look up its shader every time.
 */
export function addOutlines(
  root: THREE.Object3D,
  material: THREE.ShaderMaterial,
  skinnedMaterial: THREE.ShaderMaterial,
): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Mesh && node.geometry.hasAttribute(OUTLINE_NORMAL)) {
      meshes.push(node);
    }
  });
  for (const mesh of meshes) {
    const outline =
      mesh instanceof THREE.SkinnedMesh
        ? createSkinnedOutline(mesh, skinnedMaterial)
        : new THREE.Mesh(mesh.geometry, material);
    outline.position.copy(mesh.position);
    outline.quaternion.copy(mesh.quaternion);
    outline.scale.copy(mesh.scale);
    mesh.parent?.add(outline);
  }
}

function createSkinnedOutline(
  mesh: THREE.SkinnedMesh,
  material: THREE.ShaderMaterial,
): THREE.SkinnedMesh {
  const outline = new THREE.SkinnedMesh(mesh.geometry, material);
  // The same skeleton, so that its bones are only computed and uploaded once.
  outline.bind(mesh.skeleton, mesh.bindMatrix);
  // It would otherwise skin all vertices to find its bounds.
  outline.boundingSphere = mesh.boundingSphere?.clone() ?? null;
  return outline;
}

/**
 * Gives all vertices at the same point a common normal. Along the usual normals, which differ on
 * both sides of a hard edge, the outline would tear open there.
 */
export function addOutlineNormals(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const { index } = geometry;
  const sums = new Map<string, THREE.Vector3>();
  const sumAt = (vertex: number): THREE.Vector3 => {
    const key = [position.getX(vertex), position.getY(vertex), position.getZ(vertex)]
      .map((value) => Math.round(value * POINT_PRECISION))
      .join();
    let sum = sums.get(key);
    if (!sum) {
      sum = new THREE.Vector3();
      sums.set(key, sum);
    }
    return sum;
  };

  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  const [a, b, c] = corners;
  const toNext = new THREE.Vector3();
  const toPrevious = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const vertexOf = (corner: number): number => index?.getX(corner) ?? corner;
  for (let first = 0; first < (index ?? position).count; first += 3) {
    corners.forEach((corner, i) => corner.fromBufferAttribute(position, vertexOf(first + i)));
    faceNormal.crossVectors(toNext.subVectors(b, a), toPrevious.subVectors(c, a)).normalize();
    corners.forEach((corner, i) => {
      toNext.subVectors(corners[(i + 1) % 3] ?? corner, corner);
      toPrevious.subVectors(corners[(i + 2) % 3] ?? corner, corner);
      // Weighted by the angle, or a side made of many triangles would count more than others.
      sumAt(vertexOf(first + i)).addScaledVector(faceNormal, toNext.angleTo(toPrevious) || 0);
    });
  }

  const result = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const sum = sumAt(i);
    // The sides of a thin sheet cancel each other out.
    const direction = sum.lengthSq() > 1e-6 ? sum.normalize() : a.fromBufferAttribute(normal, i);
    direction.toArray(result, i * 3);
  }
  geometry.setAttribute(OUTLINE_NORMAL, new THREE.BufferAttribute(result, 3));
}
