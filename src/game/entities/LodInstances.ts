import * as THREE from 'three';
import { PROP_LOD } from '../data/graphics';
import { createPropInstances } from './PropInstances';
import type { PropPlacement, PropShape } from './PropInstances';

const FULL_DISTANCE_SQ = PROP_LOD.fullDistance ** 2;
const SIMPLE_DISTANCE_SQ = PROP_LOD.simpleDistance ** 2;
const HIDDEN_DISTANCE_SQ = PROP_LOD.hiddenDistance ** 2;

/**
 * All copies of a shape, of which only those near the camera are drawn: the closest ones in
 * full, and the others with a simpler shape. Each of the two has a single draw call.
 */
export class LodInstances {
  readonly root = new THREE.Group();

  private readonly placements: readonly PropPlacement[];
  /** Has the transforms and colors of all copies, and is never drawn itself. */
  private readonly source: THREE.InstancedMesh;
  private readonly full: VisibleInstances;
  private readonly simple: VisibleInstances;
  /** Where each copy is drawn at the moment, or null if it is hidden. */
  private readonly current: (VisibleInstances | null)[];

  /** The caller disposes the shape and the simple geometry, which share the material. */
  constructor(
    shape: PropShape,
    simpleGeometry: THREE.BufferGeometry,
    placements: readonly PropPlacement[],
  ) {
    this.placements = placements;
    this.source = createPropInstances(shape, placements);
    this.full = new VisibleInstances(shape.geometry, this.source);
    this.simple = new VisibleInstances(simpleGeometry, this.source);
    this.current = placements.map(() => null);
    this.root.add(this.full.mesh, this.simple.mesh);
  }

  update(camera: Readonly<THREE.Vector3>): void {
    const { placements, current, full, simple } = this;
    for (let i = 0; i < placements.length; i++) {
      const placement = placements[i];
      if (!placement) {
        continue;
      }
      const dx = placement.x - camera.x;
      const dy = placement.y - camera.y;
      const dz = placement.z - camera.z;
      const distanceSq = dx * dx + dy * dy + dz * dz;
      const before = current[i] ?? null;
      let next: VisibleInstances | null;
      if (distanceSq >= HIDDEN_DISTANCE_SQ) {
        next = null;
      } else if (distanceSq >= SIMPLE_DISTANCE_SQ) {
        next = simple;
      } else if (distanceSq <= FULL_DISTANCE_SQ) {
        next = full;
      } else {
        // In between, everything stays as it is, or it would switch back and forth.
        next = before ?? simple;
      }
      if (next !== before) {
        before?.remove(i);
        next?.add(i);
        current[i] = next;
      }
    }
    full.commit();
    simple.commit();
  }

  dispose(): void {
    this.source.dispose();
    this.full.mesh.dispose();
    this.simple.mesh.dispose();
  }
}

/** An instanced mesh that shows a changing part of the instances of another one. */
class VisibleInstances {
  readonly mesh: THREE.InstancedMesh;

  private readonly source: THREE.InstancedMesh;
  private readonly colors: THREE.InstancedBufferAttribute;
  /** The instances shown, in the order in which the mesh has them. */
  private readonly shown: number[] = [];
  /** Where each instance is in `shown`. Only valid for those that are. */
  private readonly slots: Uint32Array;
  private hasChanged = false;

  constructor(geometry: THREE.BufferGeometry, source: THREE.InstancedMesh) {
    const capacity = source.count;
    this.source = source;
    this.slots = new Uint32Array(capacity);
    this.colors = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.colors.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.InstancedMesh(geometry, source.material, capacity);
    this.mesh.instanceColor = this.colors;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    // They surround the camera, and their bounds would have to be recomputed.
    this.mesh.frustumCulled = false;
  }

  add(instance: number): void {
    const slot = this.shown.length;
    this.shown.push(instance);
    this.fill(slot, instance);
  }

  /** The last one takes the free place, so that nothing else has to move. */
  remove(instance: number): void {
    const last = this.shown.pop();
    this.hasChanged = true;
    if (last !== undefined && last !== instance) {
      const slot = this.slots[instance] ?? 0;
      this.shown[slot] = last;
      this.fill(slot, last);
    }
  }

  /** Hands the changes to the renderer. */
  commit(): void {
    if (!this.hasChanged) {
      return;
    }
    this.hasChanged = false;
    const { mesh, colors, shown } = this;
    mesh.count = shown.length;
    for (const attribute of [mesh.instanceMatrix, colors]) {
      // Most of the buffer is unused.
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, shown.length * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  private fill(slot: number, instance: number): void {
    const { source, mesh, colors, slots } = this;
    slots[instance] = slot;
    mesh.instanceMatrix.copyAt(slot, source.instanceMatrix, instance);
    if (source.instanceColor) {
      colors.copyAt(slot, source.instanceColor, instance);
    }
    this.hasChanged = true;
  }
}
