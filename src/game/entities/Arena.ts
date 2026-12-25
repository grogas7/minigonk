import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { Layout } from '../core/createLayout';
import type { GroundPoint } from '../core/GroundPoint';
import { Terrain } from '../core/Terrain';
import { ARENA_SIZE } from '../data/arena';
import { ArenaCliffs } from './ArenaCliffs';
import { ArenaGround } from './ArenaGround';
import { ArenaLandmarks } from './ArenaLandmarks';
import { ArenaLights } from './ArenaLights';
import { ArenaProps } from './ArenaProps';
import type { Obstacle } from './ArenaProps';
import { ArenaSky } from './ArenaSky';
import { Cutaway } from './Cutaway';

/** How the search for a free spot goes on: in rings around the place where it should be. */
const SEARCH = { step: 1.5, maxDistance: 45, directions: 14 }; // Units.
/** Of a free spot, in units up per unit forward. */
const MAX_SPOT_SLOPE = 0.55;
/** Random places compared before a search gives up. */
const RANDOM_TRIES = 500;

/** Everything that is built anew for every stage. */
type Parts = {
  readonly layout: Layout;
  readonly sky: ArenaSky;
  readonly ground: ArenaGround;
  readonly cliffs: ArenaCliffs;
  readonly landmarks: ArenaLandmarks;
  readonly props: ArenaProps;
  readonly obstacles: readonly Obstacle[];
};

/**
 * The static level: ground, cliffs, landmarks, props, sky, fog and lighting. Changes
 * with every stage, so keep nothing that was read from it.
 */
export class Arena {
  readonly root = new THREE.Group();
  readonly terrain: Terrain;
  readonly lights: ArenaLights;
  /** Opens the view through the cliffs, landmarks and tall props. */
  readonly cutaway = new Cutaway();

  private readonly scene: THREE.Scene;
  private readonly assets: AssetLoader;
  private parts: Parts;

  constructor(scene: THREE.Scene, assets: AssetLoader, layout: Layout) {
    this.scene = scene;
    this.assets = assets;
    this.terrain = new Terrain(layout);
    this.lights = new ArenaLights(layout.mood);
    this.root.add(this.lights.root);
    this.parts = this.build(layout);
    scene.add(this.root);
  }

  get layout(): Layout {
    return this.parts.layout;
  }

  get sky(): ArenaSky {
    return this.parts.sky;
  }

  get props(): ArenaProps {
    return this.parts.props;
  }

  /** The props and landmarks that block the way. */
  get obstacles(): readonly Obstacle[] {
    return this.parts.obstacles;
  }

  /**
   * The closest place on the ground with nothing in the way within `radius`, for which `isAllowed`
   * holds. The place itself if there is none.
   */
  findFreeSpot(
    { x, z }: GroundPoint,
    radius: number,
    isAllowed: (spot: GroundPoint) => boolean = () => true,
  ): GroundPoint {
    const { step, maxDistance, directions } = SEARCH;
    for (let distance = 0; distance <= maxDistance; distance += step) {
      for (let i = 0; i < (distance === 0 ? 1 : directions); i++) {
        const angle = (i / directions) * Math.PI * 2 + distance;
        const spot = { x: x + Math.sin(angle) * distance, z: z + Math.cos(angle) * distance };
        if (this.isFree(spot, radius) && isAllowed(spot)) {
          return spot;
        }
      }
    }
    return { x, z };
  }

  /** Anywhere in the arena, or null if there seems to be no such place. */
  pickRandomSpot(
    radius: number,
    maxSlope: number,
    isAllowed: (spot: GroundPoint) => boolean,
  ): GroundPoint | null {
    for (let i = 0; i < RANDOM_TRIES; i++) {
      const spot = {
        x: (Math.random() - 0.5) * ARENA_SIZE,
        z: (Math.random() - 0.5) * ARENA_SIZE,
      };
      if (isAllowed(spot) && this.isFree(spot, radius, maxSlope)) {
        return spot;
      }
    }
    return null;
  }

  /** Replaces everything by another stage. Takes a moment. */
  enter(layout: Layout): void {
    // First, or the old sky would take the new one with it.
    this.release();
    this.terrain.reshape(layout);
    this.lights.setMood(layout.mood);
    this.parts = this.build(layout);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.release();
    this.lights.dispose();
  }

  private isFree({ x, z }: GroundPoint, radius: number, maxSlope = MAX_SPOT_SLOPE): boolean {
    return (
      Math.max(Math.abs(x), Math.abs(z)) <= ARENA_SIZE / 2 - radius &&
      this.terrain.getSteepnessAt(x, z, radius) <= maxSlope &&
      this.obstacles.every(
        (obstacle) => Math.hypot(x - obstacle.x, z - obstacle.z) >= radius + obstacle.radius,
      )
    );
  }

  private build(layout: Layout): Parts {
    const { scene, assets, terrain, cutaway } = this;
    const sky = new ArenaSky(scene, layout.mood);
    const ground = new ArenaGround(assets, terrain, layout);
    const cliffs = new ArenaCliffs(assets, terrain, layout, cutaway);
    const landmarks = new ArenaLandmarks(assets, terrain, layout, cutaway);
    const props = new ArenaProps(assets, terrain, layout, cutaway);
    this.root.add(
      sky.root,
      ground.mesh,
      cliffs.root,
      landmarks.root,
      props.root,
    );
    const obstacles = [...landmarks.obstacles, ...props.obstacles];
    return { layout, sky, ground, cliffs, landmarks, props, obstacles };
  }

  private release(): void {
    const { sky, ground, cliffs, landmarks, props } = this.parts;
    ground.mesh.removeFromParent();
    for (const { root } of [sky, cliffs, landmarks, props]) {
      root.removeFromParent();
    }
    for (const part of [sky, ground, cliffs, landmarks, props]) {
      part.dispose();
    }
  }
}
