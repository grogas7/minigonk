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

export type ShapeColors = {
  /** Of the primitive shape. */
  readonly color: number;
  /** Factors on the colors of the model, for red, green and blue. */
  readonly tint?: readonly [red: number, green: number, blue: number];
  /** Of the level faces, instead of those of the model. */
  readonly cover?: number;
};

/** The shape of a motionless model, or a primitive one if the model is missing. */
export class PropShape {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardMaterial;
  private readonly ownsGeometry: boolean;

  constructor(assets: AssetLoader, model: ModelId, colors: ShapeColors) {
    const geometry = assets.getStillGeometry(model);
    const isRepainted = colors.tint !== undefined || colors.cover !== undefined;
    // The geometries of the models belong to the AssetLoader.
    this.ownsGeometry = !geometry || isRepainted;
    this.geometry = geometry ?? createFallback(MODELS[model].size);
    if (geometry && isRepainted) {
      this.geometry = repaint(geometry.clone(), colors);
    }
    this.material = geometry
      ? new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: assets.getRoughness(model),
        })
      : new THREE.MeshStandardMaterial({ color: colors.color });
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

function repaint(
  geometry: THREE.BufferGeometry,
  { tint: [red, green, blue] = [1, 1, 1], cover }: ShapeColors,
): THREE.BufferGeometry {
  const coverColor = cover === undefined ? null : new THREE.Color(cover);
  const normal = geometry.getAttribute('normal');
  const colors = geometry.getAttribute('color');
  for (let i = 0; i < normal.count; i++) {
    if (coverColor && normal.getY(i) > TOP_NORMAL) {
      colors.setXYZ(i, coverColor.r, coverColor.g, coverColor.b);
    } else {
      colors.setXYZ(i, colors.getX(i) * red, colors.getY(i) * green, colors.getZ(i) * blue);
    }
  }
  return geometry;
}

function createFallback(height: number): THREE.BufferGeometry {
  const width = height * FALLBACK_WIDTH;
  return new THREE.BoxGeometry(width, height, width).translate(0, height / 2, 0);
}
