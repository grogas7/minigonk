import type * as THREE from 'three';
import { Outline } from '../core/Outline';
import type { GroundPoint } from '../core/Outline';
import { levelAt } from '../core/Terrain';
import type { Rect, Surface, Terrain } from '../core/Terrain';
import { ARENA_SIZE, PROP_GAP, RAMP_SLOPE } from '../data/arena';
import type { PlatformDefinition } from '../data/arena';
import { ENEMY_PROJECTILE_RADIUS, ENEMY_RAMP_HEIGHT } from '../data/enemies';
import { FOOT_RADIUS, STEP_HEIGHT } from '../data/player';
import type { Obstacle } from '../entities/ArenaProps';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { EnemyProjectileSystem } from './EnemyProjectileSystem';
import { SpatialHash } from './SpatialHash';

const MAX_DT = 1 / 30;

/** A side of the arena: north is -Z and east is +X. */
type Side = { readonly x: number; readonly z: number };

/** Clockwise from north. */
const SIDES: readonly Side[] = [
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
];

/** Something that sticks out of one side of a platform. */
type Annex = {
  readonly rect: Rect;
  readonly side: Side;
  /** Its part of the outline, which has to touch the platform. */
  readonly outlineRect: Rect;
};

/** What an enemy has to walk around: a platform with everything that belongs to it. */
type EnemyBlocker = {
  readonly platform: PlatformDefinition;
  readonly rect: Rect;
  readonly annexes: readonly Annex[];
  /** Around all of it, or enemies would be caught in the corner between two parts. */
  readonly outline: Outline;
  /** Only for enemies wider than the first and up to the second limit. */
  readonly minWidth: number;
  readonly maxWidth: number;
};

/**
 * Keeps the player and the enemies inside the arena and outside of the props, platforms and
 * ramps, and the enemies on the ground. Enemy projectiles end at the edge and at the hills.
 */
export class BoundarySystem {
  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly enemyHash: SpatialHash<Enemy>;
  private readonly obstacles = new SpatialHash<Obstacle>();
  private readonly enemyProjectiles: EnemyProjectileSystem;
  private readonly terrain: Terrain;
  private readonly surfaces: readonly Surface[];
  private readonly enemyBlockers = new SpatialHash<EnemyBlocker>();
  // Reused by every search.
  private readonly nearObstacles: Obstacle[] = [];
  private readonly nearBlockers: EnemyBlocker[] = [];
  /** Of the latest `pushOut`: its direction, and how deep the position was inside. */
  private readonly push = { x: 0, z: 0, depth: 0 };

  constructor(
    player: Player,
    enemies: readonly Enemy[],
    enemyHash: SpatialHash<Enemy>,
    obstacles: readonly Obstacle[],
    enemyProjectiles: EnemyProjectileSystem,
    terrain: Terrain,
  ) {
    this.player = player;
    this.enemies = enemies;
    this.enemyHash = enemyHash;
    this.enemyProjectiles = enemyProjectiles;
    this.terrain = terrain;
    this.surfaces = terrain.surfaces;
    for (const obstacle of obstacles) {
      this.obstacles.place(obstacle, obstacle.x, obstacle.z, obstacle.radius);
    }
    for (const blocker of createEnemyBlockers(terrain.surfaces)) {
      const { minX, maxX, minZ, maxZ } = boundsOf(blocker);
      this.enemyBlockers.place(
        blocker,
        (minX + maxX) / 2,
        (minZ + maxZ) / 2,
        (maxX - minX) / 2,
        (maxZ - minZ) / 2,
      );
    }
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    this.keepOutOfPlatforms(this.player);
    this.confine(this.player.position, this.player.radius, null);
    for (const enemy of this.enemies) {
      this.walkAroundPlatforms(enemy, clampedDt);
      this.confine(enemy.position, enemy.radius, enemy.goal);
      this.putOnGround(enemy);
      this.enemyHash.place(enemy, enemy.position.x, enemy.position.z, enemy.radius);
    }
    this.stopProjectiles();
  }

  /** The player cannot go into a platform, only on top of it. */
  private keepOutOfPlatforms({ position, feet }: Player): void {
    for (const surface of this.surfaces) {
      if (levelAt(surface, position.x, position.z) > feet + STEP_HEIGHT) {
        this.pushOut(position, FOOT_RADIUS, surface);
      }
    }
  }

  /** Enemies never climb: they walk around the platforms and their ramps. */
  private walkAroundPlatforms(enemy: Enemy, dt: number): void {
    const { position, radius } = enemy;
    const width = 2 * radius;
    for (const blocker of this.enemyBlockers.query(
      position.x,
      position.z,
      radius,
      this.nearBlockers,
    )) {
      if (width <= blocker.minWidth || width > blocker.maxWidth) {
        continue;
      }
      this.walkAround(enemy, blocker, blocker.rect, null, dt);
      for (const { rect, side } of blocker.annexes) {
        this.walkAround(enemy, blocker, rect, side, dt);
      }
    }
  }

  /** `annexSide` is where this part sticks out of the platform, or null for the platform. */
  private walkAround(
    enemy: Enemy,
    { platform, outline }: EnemyBlocker,
    rect: Rect,
    annexSide: Side | null,
    dt: number,
  ): void {
    const { position, radius, goal } = enemy;
    if (!this.pushOut(position, radius, rect)) {
      return;
    }
    const { push } = this;
    const goalX = goal.x - position.x;
    const goalZ = goal.z - position.z;
    const goalDistance = Math.hypot(goalX, goalZ);
    const outward = goalX * push.x + goalZ * push.z;
    if (outward >= 0 || goalDistance === 0) {
      return;
    }
    if (
      annexSide &&
      enemy.orbitedPlatform === platform &&
      push.x * annexSide.x + push.z * annexSide.z === 0
    ) {
      // The way around it leads far off the circle, so the enemy turns back instead.
      enemy.orbitDirection *= -1;
      return;
    }
    // Spends the whole step on the shorter way around. Keeping the part of it toward the
    // goal could cancel that out, and leave the enemy standing at the side.
    const sideways = (goalZ * push.x - goalX * push.z) / goalDistance;
    const way = outline.shorterWay(position, goal, radius);
    // So close by, the goal is in sight.
    const direction = Math.sign(Math.abs(way) > radius ? way : sideways);
    const slide = enemy.speed * dt * (direction - sideways);
    position.x -= push.z * slide;
    position.z += push.x * slide;
  }

  private putOnGround(enemy: Enemy): void {
    const { position, radius } = enemy;
    enemy.groundLevel = this.terrain.getHeightAt(position.x, position.z);
    position.y = enemy.groundLevel + radius;
  }

  /** Moves a circle out of a rectangle by the shortest way. Returns whether it had to. */
  private pushOut(position: THREE.Vector3, radius: number, rect: Rect): boolean {
    const { push } = this;
    const dx = position.x - Math.min(rect.maxX, Math.max(rect.minX, position.x));
    const dz = position.z - Math.min(rect.maxZ, Math.max(rect.minZ, position.z));
    const distance = Math.hypot(dx, dz);
    if (distance >= radius) {
      return false;
    }
    if (distance > 0) {
      push.x = dx / distance;
      push.z = dz / distance;
      push.depth = radius - distance;
    } else {
      // The center is inside, so there is no direction yet: take the closest side.
      const west = position.x - rect.minX;
      const east = rect.maxX - position.x;
      const north = position.z - rect.minZ;
      const south = rect.maxZ - position.z;
      const nearest = Math.min(west, east, north, south);
      push.x = nearest === west ? -1 : nearest === east ? 1 : 0;
      push.z = push.x !== 0 ? 0 : nearest === north ? -1 : 1;
      push.depth = radius + nearest;
    }
    position.x += push.x * push.depth;
    position.z += push.z * push.depth;
    return true;
  }

  private stopProjectiles(): void {
    const { projectiles } = this.enemyProjectiles;
    const limit = ARENA_SIZE / 2 - ENEMY_PROJECTILE_RADIUS;
    // Backwards, because despawning removes entries during the loop.
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const projectile = projectiles[i];
      if (!projectile) {
        continue;
      }
      const { x, y, z } = projectile.position;
      if (
        Math.abs(x) >= limit ||
        Math.abs(z) >= limit ||
        y <= this.terrain.getHeightAt(x, z)
      ) {
        this.enemyProjectiles.despawn(projectile);
      }
    }
  }

  /**
   * `goal` is where someone without a will of their own is heading: they walk around a prop
   * in the way, while the player only slides along it.
   */
  private confine(
    position: THREE.Vector3,
    radius: number,
    goal: Readonly<THREE.Vector3> | null,
  ): void {
    for (const obstacle of this.obstacles.query(
      position.x,
      position.z,
      radius,
      this.nearObstacles,
    )) {
      const dx = position.x - obstacle.x;
      const dz = position.z - obstacle.z;
      const reach = radius + obstacle.radius;
      const distanceSq = dx * dx + dz * dz;
      if (distanceSq >= reach * reach) {
        continue;
      }
      const distance = Math.sqrt(distanceSq);
      // There is no way out to prefer from the exact center.
      const directionX = distance > 0 ? dx / distance : 1;
      const directionZ = distance > 0 ? dz / distance : 0;
      position.x = obstacle.x + directionX * reach;
      position.z = obstacle.z + directionZ * reach;
      if (goal) {
        // The blocked part of the step is spent sideways, on the side closer to the goal.
        // Without it, enemies right behind a prop would push against it forever.
        const cross =
          directionX * (goal.z - obstacle.z) - directionZ * (goal.x - obstacle.x);
        const slide = (cross >= 0 ? 1 : -1) * (reach - distance);
        position.x -= directionZ * slide;
        position.z += directionX * slide;
      }
    }
    // Last, because nothing may push anyone into the cliffs.
    const limit = ARENA_SIZE / 2 - radius;
    position.x = Math.min(limit, Math.max(-limit, position.x));
    position.z = Math.min(limit, Math.max(-limit, position.z));
  }
}

/**
 * A low platform next to a higher one is a step up to it. Enemies too wide for the gap between
 * the two would be caught in it, so they go around both as if they were joined.
 */
function createEnemyBlockers(surfaces: readonly Surface[]): EnemyBlocker[] {
  const tops = surfaces.filter(({ rampDirection }) => !rampDirection);
  const rampsOf = (top: Surface): Annex[] =>
    surfaces.flatMap((surface) => {
      const { platform, rampDirection } = surface;
      if (!rampDirection || platform !== top.platform) {
        return [];
      }
      const rect = withoutFoot(surface, rampDirection);
      return [{ rect, side: rampDirection, outlineRect: rect }];
    });
  const pairs = tops
    .filter(({ platform }) => platform.ramp)
    .flatMap((top) =>
      tops
        .filter(({ platform }) => !platform.ramp)
        .flatMap((step) =>
          SIDES.map((side) => ({ top, step, side, gap: gapBetween(top, step, side) })),
        ),
    )
    // Everything farther apart leaves enough room for all enemies.
    .filter(({ gap }) => gap >= 0 && gap < PROP_GAP);
  return [
    ...tops.map((top) => {
      const pair = pairs.find(({ top: high, step }) => high === top || step === top);
      return createEnemyBlocker(top, rampsOf(top), 0, pair?.gap ?? Infinity);
    }),
    ...pairs.map(({ top, step, side, gap }) => {
      const annex = { rect: step, side, outlineRect: extendTo(top, step, side) };
      return createEnemyBlocker(top, [...rampsOf(top), annex], gap, Infinity);
    }),
  ];
}

function createEnemyBlocker(
  top: Surface,
  annexes: readonly Annex[],
  minWidth: number,
  maxWidth: number,
): EnemyBlocker {
  const corners = SIDES.flatMap((side) => {
    // Clockwise along this side.
    const along = { x: -side.z, z: side.x };
    const annexCorners = annexes
      .filter((annex) => annex.side.x === side.x && annex.side.z === side.z)
      .flatMap(({ outlineRect }) => [
        cornerOf(outlineRect, -side.x - along.x, -side.z - along.z),
        cornerOf(outlineRect, side.x - along.x, side.z - along.z),
        cornerOf(outlineRect, side.x + along.x, side.z + along.z),
        cornerOf(outlineRect, along.x - side.x, along.z - side.z),
      ]);
    return [cornerOf(top, side.x - along.x, side.z - along.z), ...annexCorners];
  });
  return {
    platform: top.platform,
    rect: top,
    annexes,
    outline: new Outline(corners),
    minWidth,
    maxWidth,
  };
}

/** The rectangle around all parts of a blocker. */
function boundsOf({ rect, annexes }: EnemyBlocker): Rect {
  const rects = [rect, ...annexes.map((annex) => annex.rect)];
  return {
    minX: Math.min(...rects.map(({ minX }) => minX)),
    maxX: Math.max(...rects.map(({ maxX }) => maxX)),
    minZ: Math.min(...rects.map(({ minZ }) => minZ)),
    maxZ: Math.max(...rects.map(({ maxZ }) => maxZ)),
  };
}

/** The corner toward these signs. */
function cornerOf(rect: Rect, x: number, z: number): GroundPoint {
  return { x: x < 0 ? rect.minX : rect.maxX, z: z < 0 ? rect.minZ : rect.maxZ };
}

/** Enemies walk over the foot of a ramp. */
function withoutFoot({ minX, maxX, minZ, maxZ }: Rect, side: Side): Rect {
  const foot = ENEMY_RAMP_HEIGHT / RAMP_SLOPE;
  return {
    minX: side.x < 0 ? minX + foot : minX,
    maxX: side.x > 0 ? maxX - foot : maxX,
    minZ: side.z < 0 ? minZ + foot : minZ,
    maxZ: side.z > 0 ? maxZ - foot : maxZ,
  };
}

/** Between this side of a platform and another one. Negative if that one is not on this side. */
function gapBetween(top: Rect, other: Rect, { x, z }: Side): number {
  const isBeside =
    x !== 0
      ? other.minZ < top.maxZ && other.maxZ > top.minZ
      : other.minX < top.maxX && other.maxX > top.minX;
  if (!isBeside) {
    return -1;
  }
  if (x !== 0) {
    return x > 0 ? other.minX - top.maxX : top.minX - other.maxX;
  }
  return z > 0 ? other.minZ - top.maxZ : top.minZ - other.maxZ;
}

/** The other platform, extended to this side of the first one. */
function extendTo(top: Rect, other: Rect, side: Side): Rect {
  return {
    minX: side.x > 0 ? top.maxX : other.minX,
    maxX: side.x < 0 ? top.minX : other.maxX,
    minZ: side.z > 0 ? top.maxZ : other.minZ,
    maxZ: side.z < 0 ? top.minZ : other.maxZ,
  };
}
