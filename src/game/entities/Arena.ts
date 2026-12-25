import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AssetLoader } from '../core/AssetLoader';
import {
  ARENA_GROUND,
  ARENA_SIZE,
  FOG_FAR,
  FOG_NEAR,
  GRID_COLOR,
  GRID_OPACITY,
  GRID_SPACING,
  GROUNDS,
  HORIZON_COLOR,
  SKY_COLOR,
  WALL_COLOR,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from '../data/arena';
import { ArenaPlatforms } from './ArenaPlatforms';
import { ArenaProps } from './ArenaProps';
import type { Obstacle } from './ArenaProps';
import { Terrain } from './Terrain';

/** Reaches past the end of the fog on all sides, so that its edge is never visible. */
const GROUND_SIZE = ARENA_SIZE + 4 * FOG_FAR;
const GRID_HEIGHT = 0.01;
const SKY_ROWS = 256;

/** The static level: ground, walls, platforms, props, sky, fog and lighting. */
export class Arena {
  readonly root = new THREE.Group();
  readonly terrain = new Terrain();
  readonly platforms: ArenaPlatforms;

  private readonly scene: THREE.Scene;
  private readonly props: ArenaProps;
  private readonly ground: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly walls = new THREE.Mesh(
    createWallGeometry(),
    new THREE.MeshStandardMaterial({ color: WALL_COLOR }),
  );
  private readonly grid = new THREE.GridHelper(
    ARENA_SIZE,
    ARENA_SIZE / GRID_SPACING,
    GRID_COLOR,
    GRID_COLOR,
  );
  private readonly sky = createSkyTexture();

  constructor(scene: THREE.Scene, assets: AssetLoader) {
    this.scene = scene;
    scene.background = this.sky;
    scene.fog = new THREE.Fog(HORIZON_COLOR, FOG_NEAR, FOG_FAR);

    this.ground = createGround(assets);
    // Lifted slightly to avoid z-fighting with the ground.
    this.grid.position.y = GRID_HEIGHT;
    this.grid.material.transparent = true;
    this.grid.material.opacity = GRID_OPACITY;
    this.platforms = new ArenaPlatforms(assets, this.terrain);
    this.props = new ArenaProps(assets, this.terrain);
    this.root.add(
      this.ground,
      this.grid,
      this.walls,
      this.platforms.root,
      this.props.root,
    );
    this.addLights();
    scene.add(this.root);
  }

  /** The props that block the way. */
  get obstacles(): readonly Obstacle[] {
    return this.props.obstacles;
  }

  /** The texture of the ground belongs to the AssetLoader and stays loaded. */
  dispose(): void {
    this.scene.background = null;
    this.scene.fog = null;
    this.root.removeFromParent();
    this.sky.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.walls.geometry.dispose();
    this.walls.material.dispose();
    this.grid.dispose();
    this.platforms.dispose();
    this.props.dispose();
  }

  private addLights(): void {
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(5, 10, 4);
    this.root.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.5), sun);
  }
}

function createGround(
  assets: AssetLoader,
): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> {
  const { tileSize, tint, fallbackColor } = GROUNDS[ARENA_GROUND];
  const geometry = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2);
  // Repeated by the coordinates instead of the texture, which is shared.
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      (uv.getX(i) * GROUND_SIZE) / tileSize,
      (uv.getY(i) * GROUND_SIZE) / tileSize,
    );
  }
  const map = assets.getGroundTexture(ARENA_GROUND);
  return new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial(map ? { map, color: tint } : { color: fallbackColor }),
  );
}

/**
 * Only the inner and the top faces. The camera often orbits outside the arena, and there
 * the missing outer faces let it look through the wall at the player.
 */
function createWallGeometry(): THREE.BufferGeometry {
  const half = ARENA_SIZE / 2;
  const sides = [0, 1, 2, 3].flatMap((quarter) => {
    const inner = new THREE.PlaneGeometry(ARENA_SIZE, WALL_HEIGHT).translate(
      0,
      WALL_HEIGHT / 2,
      -half,
    );
    // Reaches over one corner only, so that the four sides do not overlap.
    const top = new THREE.PlaneGeometry(ARENA_SIZE + WALL_THICKNESS, WALL_THICKNESS)
      .rotateX(-Math.PI / 2)
      .translate(WALL_THICKNESS / 2, WALL_HEIGHT, -half - WALL_THICKNESS / 2);
    return [inner, top].map((face) => face.rotateY((quarter * Math.PI) / 2));
  });
  const merged = mergeGeometries(sides);
  for (const side of sides) {
    side.dispose();
  }
  return merged;
}

/** A vertical gradient, projected around the scene. Below the horizon it has one color. */
function createSkyTexture(): THREE.DataTexture {
  const horizon = new THREE.Color(HORIZON_COLOR);
  const zenith = new THREE.Color(SKY_COLOR);
  const color = new THREE.Color();
  const data = new Uint8Array(SKY_ROWS * 4);
  for (let row = 0; row < SKY_ROWS; row++) {
    // The first row is straight down.
    const height = Math.max(0, (row / (SKY_ROWS - 1)) * 2 - 1);
    // The square root keeps the glow close to the horizon.
    const hex = color.lerpColors(horizon, zenith, Math.sqrt(height)).getHex();
    data.set([(hex >> 16) & 255, (hex >> 8) & 255, hex & 255, 255], row * 4);
  }
  const texture = new THREE.DataTexture(data, 1, SKY_ROWS);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
