import * as THREE from 'three';
import type { Layout } from '../core/createLayout';
import type { GroundPoint } from '../core/GroundPoint';
import { plateauReach } from '../core/reliefShapes';
import type { Terrain } from '../core/Terrain';
import { CLIFF_ROCKS } from '../data/arena';
import type { PropId } from '../data/arena';
import { MAX_WALK_SLOPE } from '../data/player';
import { SpatialHash } from '../systems/SpatialHash';
import type { PropPlacement } from './PropInstances';

/** Added to the seed, so that the rocks do not follow the pattern of the props. */
const SEED = 500;
/** Of the ground that is checked for its slope. */
const SLOPE_RADIUS = 0.8; // Units.
/** From one point to the next on the way up or down a cliff. */
const STEP = 0.35; // Units.
const MAX_STEPS = 24;

type Rock = GroundPoint;

/**
 * Rocks inside of the cliffs, which break up their smooth faces. They reach out so little that the
 * player, who cannot walk up there, hardly ever touches one.
 */
export function placeCliffRocks(terrain: Terrain, layout: Layout): Map<PropId, PropPlacement[]> {
  // Seeds the generator; the calls without an argument continue its sequence.
  THREE.MathUtils.seededRandom(layout.seed + SEED);
  const { models, triesPerPlateau, spacing, minHeight, protrusion } = CLIFF_ROCKS;
  const { heightShare, stretch: width } = CLIFF_ROCKS;
  const placements = new Map<PropId, PropPlacement[]>(models.map((id) => [id, []]));
  const rocks = new SpatialHash<Rock>();
  const near: Rock[] = [];
  for (const plateau of layout.plateaus) {
    for (let i = 0; i < triesPerPlateau; i++) {
      const angle = random(0, Math.PI * 2);
      const distance = random(plateau.radius * 0.6, plateauReach(plateau));
      const x = plateau.x + Math.sin(angle) * distance;
      const z = plateau.z + Math.cos(angle) * distance;
      const isTaken = rocks
        .query(x, z, spacing, near)
        .some((rock) => Math.hypot(rock.x - x, rock.z - z) < spacing);
      if (isTaken || terrain.getSteepnessAt(x, z, SLOPE_RADIUS) < MAX_WALK_SLOPE) {
        continue;
      }
      const slope = terrain.getSlopeAt(x, z, SLOPE_RADIUS);
      const steepness = Math.hypot(slope.x, slope.z);
      const up = { x: slope.x / steepness, z: slope.z / steepness };
      const foot = followCliff(terrain, { x, z }, { x: -up.x, z: -up.z });
      const top = followCliff(terrain, { x, z }, up);
      const footLevel = terrain.getHeightAt(foot.x, foot.z);
      const height = terrain.getHeightAt(top.x, top.z) - footLevel;
      if (height < minHeight) {
        continue;
      }
      const place = { x, z };
      rocks.place(place, x, z, 0);
      const scale = height * random(heightShare.min, heightShare.max);
      const stretch = random(width.min, width.max);
      const inward = (scale * stretch) / 2 - protrusion;
      const id = models[Math.floor(random(0, models.length))];
      placements.get(id ?? 'cliffRidge')?.push({
        x: foot.x + up.x * inward,
        y: footLevel - 0.1 * scale,
        z: foot.z + up.z * inward,
        yaw: random(0, Math.PI * 2),
        scale,
        stretch,
        tint: random(0, 1) < 0.5 ? 0xffffff : 0xdcd6cc,
      });
    }
  }
  return placements;
}

/** Where the cliff ends in this direction. */
function followCliff(terrain: Terrain, { x, z }: GroundPoint, way: GroundPoint): GroundPoint {
  let point = { x, z };
  for (let i = 0; i < MAX_STEPS; i++) {
    const next = { x: point.x + way.x * STEP, z: point.z + way.z * STEP };
    if (terrain.getSteepnessAt(next.x, next.z, SLOPE_RADIUS / 2) < MAX_WALK_SLOPE * 0.7) {
      return next;
    }
    point = next;
  }
  return point;
}

/** Continues the sequence that `placeCliffRocks` has seeded. */
function random(min: number, max: number): number {
  return min + THREE.MathUtils.seededRandom() * (max - min);
}
