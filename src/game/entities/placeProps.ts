import * as THREE from 'three';
import type { Layout } from '../core/createLayout';
import type { Terrain } from '../core/Terrain';
import {
  ARENA_SIZE,
  LANDMARK_CLEARANCE,
  LANDMARK_SIZES,
  PROP_GAP,
  PROP_MAX_SLOPE,
  PROP_SPAWN_CLEARANCE,
  PROPS,
} from '../data/arena';
import type { LandmarkDefinition, PropDefinition, PropGroup, PropId } from '../data/arena';
import { PLAYER_START } from '../data/player';
import { SpatialHash } from '../systems/SpatialHash';
import type { PropPlacement } from './PropInstances';

/** Groups that find no place with enough space after this many tries are left out. */
const MAX_GROUP_TRIES = 600;
/** Spots compared for every further member of a group. */
const MEMBER_TRIES = 24;
/** How much farther than necessary neighbors in a group stand apart at most, as a factor. */
const MAX_LOOSENESS = 1.3;
/** Of the ground whose slope decides whether something grows on it. */
const SLOPE_RADIUS = 0.9; // Units.
/** Sunk into the ground, which is not quite even below the prop. */
const SINK = 0.05; // Units.

/** The members of a group share the object. */
type Group = { readonly kind: PropGroup };

/** A spot for a prop, before its height is known. */
type Spot = {
  readonly id: PropId;
  readonly group: Group;
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly footprint: number;
  /** Not simply the footprint, which is the size of the crown for a tree. */
  readonly baseRadius: number;
  /** Null if it does not block the way. */
  readonly collisionRadius: number | null;
};

/** All spots so far. */
class Spots {
  readonly all: Spot[] = [];
  private readonly hash = new SpatialHash<Spot>();
  /** Reused by every search. */
  private readonly nearby: Spot[] = [];
  /** No two props need more space between them than this. */
  private readonly maxSeparation: number;

  constructor(groups: readonly PropGroup[]) {
    this.maxSeparation = Math.max(PROP_GAP, ...groups.map(({ separation = 0 }) => separation));
  }

  add(spot: Spot): void {
    this.all.push(spot);
    this.hash.place(spot, spot.x, spot.z, radiusOf(spot));
  }

  /** Everyone who could be too close to this spot. Only valid until the next call. */
  near(spot: Spot): readonly Spot[] {
    return this.hash.query(spot.x, spot.z, radiusOf(spot) + this.maxSeparation, this.nearby);
  }
}

/** The ground with everything on it that keeps the props away. */
type Site = { readonly terrain: Terrain; readonly landmarks: readonly LandmarkDefinition[] };

/** Spreads the groups of props over the arena. The result is the same for every layout. */
export function placeProps(
  terrain: Terrain,
  { seed, scenery, landmarks, structures }: Layout,
): Map<PropId, PropPlacement[]> {
  // Seeds the generator; the calls without an argument continue its sequence.
  THREE.MathUtils.seededRandom(seed);
  const site: Site = { terrain, landmarks: [...landmarks, ...structures] };
  const spots = new Spots(scenery.propGroups);
  for (const kind of scenery.propGroups) {
    for (let i = 0; i < kind.count; i++) {
      for (let attempt = 0; attempt < MAX_GROUP_TRIES; attempt++) {
        const members = growGroup(kind, spots, site);
        if (members) {
          members.forEach((member) => spots.add(member));
          break;
        }
      }
    }
  }

  const placements = new Map<PropId, PropPlacement[]>();
  for (const { id, x, z, scale, baseRadius } of spots.all) {
    const list = placements.get(id) ?? [];
    placements.set(id, list);
    const slope = PROPS[id].isFlat ? terrain.getSlopeAt(x, z, baseRadius) : undefined;
    list.push({
      x,
      y: terrain.getLowestHeightAround(x, z, baseRadius, slope) - SINK,
      z,
      slope,
      yaw: random(0, Math.PI * 2),
      scale,
      tint: pick(PROPS[id].tints ?? []),
    });
  }
  return placements;
}

/** A group around a random spot, or null if there is not enough space for its smallest size. */
function growGroup(kind: PropGroup, others: Spots, site: Site): Spot[] | null {
  const group: Group = { kind };
  const half = ARENA_SIZE / 2;
  const { beside } = kind;
  const center = beside
    ? createSpotBeside(pick(others.all.filter(({ id }) => beside.includes(id))), group)
    : createSpot(group, random(-half, half), random(-half, half));
  if (!center || !isFree(center, others.near(center), site)) {
    return null;
  }
  const members = [center];
  const size = Math.floor(random(kind.minSize, kind.maxSize + 1));
  while (members.length < size) {
    const next = findNextSpot(center, members, others, site);
    if (!next) {
      break;
    }
    members.push(next);
  }
  return members.length >= kind.minSize ? members : null;
}

/** Out of several random spots next to other members, the one closest to the center. */
function findNextSpot(
  center: Spot,
  members: readonly Spot[],
  others: Spots,
  site: Site,
): Spot | null {
  let best: Spot | null = null;
  let bestDistance = Infinity;
  for (let i = 0; i < MEMBER_TRIES; i++) {
    const neighbor = pick(members);
    const candidate = createSpot(center.group, 0, 0);
    if (!neighbor || !candidate) {
      continue;
    }
    const distance = spacingBetween(candidate, neighbor) * random(1, MAX_LOOSENESS);
    const angle = random(0, Math.PI * 2);
    const x = neighbor.x + Math.cos(angle) * distance;
    const z = neighbor.z + Math.sin(angle) * distance;
    const spot = { ...candidate, x, z };
    const centerDistance = Math.hypot(x - center.x, z - center.z);
    if (
      centerDistance < bestDistance &&
      isFree(spot, members, site) &&
      isFree(spot, others.near(spot), site)
    ) {
      best = spot;
      bestDistance = centerDistance;
    }
  }
  return best;
}

/** At the foot of another prop, in a random direction. */
function createSpotBeside(host: Spot | undefined, group: Group): Spot | null {
  const spot = createSpot(group, 0, 0);
  if (!host || !spot) {
    return null;
  }
  const distance = spacingBetween(spot, host) * random(1, MAX_LOOSENESS);
  const angle = random(0, Math.PI * 2);
  return {
    ...spot,
    x: host.x + Math.cos(angle) * distance,
    z: host.z + Math.sin(angle) * distance,
  };
}

function createSpot(group: Group, x: number, z: number): Spot | null {
  const id = pick(group.kind.props);
  if (id === undefined) {
    return null;
  }
  const definition: PropDefinition = PROPS[id];
  const { footprint, collisionRadius, baseRadius = collisionRadius ?? footprint } = definition;
  const scale = random(definition.minScale, definition.maxScale);
  return {
    id,
    group,
    x,
    z,
    scale,
    footprint: footprint * scale,
    baseRadius: baseRadius * scale,
    collisionRadius: collisionRadius === undefined ? null : collisionRadius * scale,
  };
}

function isFree(spot: Spot, others: readonly Spot[], { terrain, landmarks }: Site): boolean {
  const { x, z, footprint, collisionRadius, group } = spot;
  const { minGround = -Infinity, maxGround = Infinity, isGroundCover = false } = group.kind;
  const { maxSlope = PROP_MAX_SLOPE } = group.kind;
  const gap = collisionRadius === null ? 0 : PROP_GAP;
  if (Math.max(Math.abs(x), Math.abs(z)) > ARENA_SIZE / 2 - footprint - gap) {
    return false;
  }
  const ground = terrain.getHeightAt(x, z);
  if (ground < minGround || ground > maxGround) {
    return false;
  }
  if (terrain.getSteepnessAt(x, z, SLOPE_RADIUS) > maxSlope) {
    return false;
  }
  if (!isGroundCover && isInClearing(x, z, footprint, landmarks)) {
    return false;
  }
  return others.every((other) => {
    const dx = x - other.x;
    const dz = z - other.z;
    return dx * dx + dz * dz >= spacingBetween(spot, other) ** 2;
  });
}

/** Whether something this wide would reach into the space around the start or a landmark. */
function isInClearing(
  x: number,
  z: number,
  footprint: number,
  landmarks: readonly LandmarkDefinition[],
): boolean {
  return (
    Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) < PROP_SPAWN_CLEARANCE + footprint ||
    landmarks.some(
      (landmark) =>
        Math.hypot(x - landmark.x, z - landmark.z) <
        LANDMARK_SIZES[landmark.kind].radius + LANDMARK_CLEARANCE + footprint,
    )
  );
}

/** The smallest distance between the middles of two props. */
function spacingBetween(a: Spot, b: Spot): number {
  const separation = a.group === b.group ? 0 : separationBetween(a.group.kind, b.group.kind);
  // Between props that block the way there must be room to walk; all others may touch.
  return a.collisionRadius !== null && b.collisionRadius !== null
    ? a.collisionRadius + b.collisionRadius + Math.max(PROP_GAP, separation)
    : a.baseRadius + b.baseRadius + separation;
}

/** Of the largest circle that `spacingBetween` keeps free. */
function radiusOf({ baseRadius, collisionRadius }: Spot): number {
  return Math.max(baseRadius, collisionRadius ?? 0);
}

/** Only for similar groups, which would look like a single larger one side by side. */
function separationBetween(a: PropGroup, b: PropGroup): number {
  const separation = Math.max(a.separation ?? 0, b.separation ?? 0);
  return separation > 0 && a.props.some((id) => b.props.includes(id)) ? separation : 0;
}

function pick<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(random(0, list.length))];
}

/** Continues the sequence that `placeProps` has seeded. */
function random(min: number, max: number): number {
  return min + THREE.MathUtils.seededRandom() * (max - min);
}
