import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { Slope } from '../core/Terrain';
import { MODELS } from '../data/models';
import type { ModelId } from '../data/models';

/** Width of the primitive shape relative to its height. */
const FALLBACK_WIDTH = 0.6;
/** Largest random change of the brightness, so that copies of a model do not look the same. */
const BRIGHTNESS_VARIATION = 0.14;

export type PropPlacement = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
  /** Factor on the horizontal part of the scale. Defaults to 1. */
  readonly stretch?: number;
  /** Of the ground that the shape leans along. Stands upright without it. */
  readonly slope?: Slope;
  /** Multiplied with the colors of the shape. Defaults to white. */
  readonly tint?: number;
};

/** Faces steeper than this, as the vertical part of their normal, are not on top of a shape. */
const TOP_NORMAL = 0.7;

/** The shape of a motionless model, or a primitive one if the model is missing. */
export class PropShape {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardMaterial;
  private readonly ownsGeometry: boolean;

  /** `color` is the one of the primitive shape, `topColor` the one of level faces. */
  constructor(assets: AssetLoader, model: ModelId, color: number, topColor?: number) {
    const geometry = assets.getStillGeometry(model);
    // The geometries of the models belong to the AssetLoader.
    this.ownsGeometry = !geometry || topColor !== undefined;
    this.geometry = geometry ?? createFallback(MODELS[model].size);
    if (geometry && topColor !== undefined) {
      this.geometry = paintTop(geometry.clone(), topColor);
    }
    this.material = geometry
      ? new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: assets.getRoughness(model),
        })
      : new THREE.MeshStandardMaterial({ color });
  }

  dispose(): void {
    if (this.ownsGeometry) {
      this.geometry.dispose();
    }
    this.material.dispose();
  }
}

/** All copies of a shape, with a single draw call. The caller disposes the shape itself. */
export function createPropInstances(
  { geometry, material }: PropShape,
  placements: readonly PropPlacement[],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  const dummy = new THREE.Object3D();
  const normal = new THREE.Vector3();
  const lean = new THREE.Quaternion();
  const color = new THREE.Color();
  placements.forEach((placement, index) => {
    const { x, y, z, yaw, scale, stretch = 1, slope, tint = 0xffffff } = placement;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    if (slope) {
      normal.set(-slope.x, 1, -slope.z).normalize();
      dummy.quaternion.premultiply(lean.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, normal));
    }
    dummy.scale.set(scale * stretch, scale, scale * stretch);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    // Derived from the random angle, which is as good as another random number.
    const brightness = 1 + Math.sin(yaw * 7) * BRIGHTNESS_VARIATION;
    mesh.setColorAt(index, color.set(tint).multiplyScalar(brightness));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function paintTop(geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const color = new THREE.Color(hex);
  const normal = geometry.getAttribute('normal');
  const colors = geometry.getAttribute('color');
  for (let i = 0; i < normal.count; i++) {
    if (normal.getY(i) > TOP_NORMAL) {
      colors.setXYZ(i, color.r, color.g, color.b);
    }
  }
  return geometry;
}

function createFallback(height: number): THREE.BufferGeometry {
  const width = height * FALLBACK_WIDTH;
  return new THREE.BoxGeometry(width, height, width).translate(0, height / 2, 0);
}
