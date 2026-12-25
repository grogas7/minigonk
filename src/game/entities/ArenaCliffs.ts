import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { Layout } from '../core/createLayout';
import type { Terrain } from '../core/Terrain';
import {
  ARENA_SIZE,
  CLIFF_COLOR,
  CLIFF_CUTAWAY,
  CLIFF_ROWS,
  CLIFF_SEED,
  CLIFF_WIDTH,
} from '../data/arena';
import type { CliffRow } from '../data/arena';
import type { ModelId } from '../data/models';
import type { Cutaway } from './Cutaway';
import { createPropInstances, PropShape } from './PropInstances';
import type { PropPlacement } from './PropInstances';

/** How deep the rocks stand in the ground, as a share of their height. */
const SINK = 0.06;
/** Random shift along the edge, as a share of the spacing. */
const JITTER = 0.25;

/**
 * The rocks around the arena, with one draw call per model. They only show the edge, which
 * BoundarySystem enforces: every rock is placed so that none of it reaches over the edge.
 */
export class ArenaCliffs {
  readonly root = new THREE.Group();

  private readonly shapes = new Map<ModelId, PropShape>();
  private readonly meshes: THREE.InstancedMesh[] = [];

  constructor(assets: AssetLoader, terrain: Terrain, { scenery }: Layout, cutaway: Cutaway) {
    const { tint, cover } = scenery.rock;
    THREE.MathUtils.seededRandom(CLIFF_SEED);
    const placements = new Map<ModelId, PropPlacement[]>();
    for (const row of CLIFF_ROWS) {
      for (const model of row.models) {
        if (!this.shapes.has(model)) {
          this.shapes.set(model, new PropShape(assets, model, { color: CLIFF_COLOR, tint, cover }));
          placements.set(model, []);
        }
      }
      for (let side = 0; side < 4; side++) {
        this.placeSide(row, side, terrain, placements);
      }
    }
    for (const [model, shape] of this.shapes) {
      cutaway.applyToCliff(shape.material, CLIFF_CUTAWAY);
      const mesh = createPropInstances(shape, placements.get(model) ?? []);
      this.meshes.push(mesh);
      this.root.add(mesh);
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.dispose();
    }
    for (const shape of this.shapes.values()) {
      shape.dispose();
    }
  }

  /** Lines up the rocks behind the north edge, and turns them to one of the four sides. */
  private placeSide(
    { models, spacing, minHeight, maxHeight, setback }: CliffRow,
    side: number,
    terrain: Terrain,
    placements: Map<ModelId, PropPlacement[]>,
  ): void {
    const turn = (side * Math.PI) / 2;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    // Beyond the corners, where the rows of two sides meet.
    const half = ARENA_SIZE / 2 + setback + maxHeight / 2;
    const count = Math.ceil((2 * half) / spacing);
    for (let i = 0; i <= count; i++) {
      const model = models[Math.floor(random(0, models.length))];
      const shape = model && this.shapes.get(model);
      if (!shape) {
        continue;
      }
      const scale = random(minHeight, maxHeight);
      const yaw = random(0, Math.PI * 2);
      const x = -half + i * spacing + random(-JITTER, JITTER) * spacing;
      const reach = southernReach(shape.geometry, yaw) * scale * CLIFF_WIDTH;
      const z = -ARENA_SIZE / 2 - setback - reach;
      const turnedX = x * cos + z * sin;
      const turnedZ = z * cos - x * sin;
      const base = widestReach(shape.geometry) * scale * CLIFF_WIDTH;
      placements.get(model)?.push({
        x: turnedX,
        y: terrain.getLowestHeightAround(turnedX, turnedZ, base) - scale * SINK,
        z: turnedZ,
        yaw: yaw + turn,
        scale,
        stretch: CLIFF_WIDTH,
      });
    }
  }
}

/** How far a shape reaches toward +Z from its origin once it is turned. */
function southernReach(geometry: THREE.BufferGeometry, yaw: number): number {
  const position = geometry.getAttribute('position');
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  let reach = 0;
  for (let i = 0; i < position.count; i++) {
    reach = Math.max(reach, position.getZ(i) * cos - position.getX(i) * sin);
  }
  return reach;
}

/** How far a shape reaches from its origin in any horizontal direction. */
function widestReach(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  let reach = 0;
  for (let i = 0; i < position.count; i++) {
    reach = Math.max(reach, Math.hypot(position.getX(i), position.getZ(i)));
  }
  return reach;
}

/** Continues the sequence that the constructor has seeded. */
function random(min: number, max: number): number {
  return min + THREE.MathUtils.seededRandom() * (max - min);
}
