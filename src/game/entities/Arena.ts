import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import { Terrain } from '../core/Terrain';
import { ArenaCliffs } from './ArenaCliffs';
import { ArenaGround } from './ArenaGround';
import { ArenaLights } from './ArenaLights';
import { ArenaPlatforms } from './ArenaPlatforms';
import { ArenaProps } from './ArenaProps';
import type { Obstacle } from './ArenaProps';
import { ArenaSky } from './ArenaSky';
import { Cutaway } from './Cutaway';

/** The static level: ground, cliffs, platforms, props, sky, fog and lighting. */
export class Arena {
  readonly root = new THREE.Group();
  readonly terrain = new Terrain();
  readonly platforms: ArenaPlatforms;
  /** Opens the view through the cliffs and tall props. */
  readonly cutaway = new Cutaway();

  private readonly props: ArenaProps;
  private readonly ground: ArenaGround;
  private readonly cliffs: ArenaCliffs;
  private readonly sky: ArenaSky;
  private readonly lights = new ArenaLights();

  constructor(scene: THREE.Scene, assets: AssetLoader) {
    this.sky = new ArenaSky(scene);
    this.ground = new ArenaGround(assets, this.terrain);
    this.cliffs = new ArenaCliffs(assets, this.terrain, this.cutaway);
    this.platforms = new ArenaPlatforms(assets, this.terrain);
    this.props = new ArenaProps(assets, this.terrain, this.cutaway);
    this.root.add(
      this.lights.root,
      this.sky.mountains,
      this.ground.mesh,
      this.cliffs.root,
      this.platforms.root,
      this.props.root,
    );
    scene.add(this.root);
  }

  /** The props that block the way. */
  get obstacles(): readonly Obstacle[] {
    return this.props.obstacles;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const part of [
      this.lights,
      this.sky,
      this.ground,
      this.cliffs,
      this.platforms,
      this.props,
    ]) {
      part.dispose();
    }
  }
}
