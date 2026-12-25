import type * as THREE from 'three';
import { PLATFORMS } from '../data/arena';
import type { PlatformDefinition } from '../data/arena';
import type { ArenaPlatforms } from '../entities/ArenaPlatforms';
import type { Cutaway } from '../entities/Cutaway';
import type { Player } from '../entities/Player';
import { distanceToRect, levelAt } from '../entities/Terrain';
import type { Terrain } from '../entities/Terrain';

const MAX_DT = 0.1;
/** Points checked between the player and the camera, which is at most 30 units away. */
const SAMPLES = 40;

/**
 * Fades the platforms between the camera and the player, and cuts cliffs and tall props open.
 * Moving the camera closer instead would hide the enemies around the player.
 */
export class OcclusionSystem {
  private readonly camera: THREE.Object3D;
  private readonly player: Player;
  private readonly terrain: Terrain;
  private readonly platforms: ArenaPlatforms;
  private readonly cutaway: Cutaway;
  private readonly hiding = new Set<PlatformDefinition>();

  constructor(
    camera: THREE.Object3D,
    player: Player,
    terrain: Terrain,
    platforms: ArenaPlatforms,
    cutaway: Cutaway,
  ) {
    this.camera = camera;
    this.player = player;
    this.terrain = terrain;
    this.platforms = platforms;
    this.cutaway = cutaway;
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    this.cutaway.update(this.player.position, this.camera.position);
    this.hiding.clear();
    const from = this.player.position;
    const to = this.camera.position;
    for (let i = 1; i < SAMPLES; i++) {
      const share = i / SAMPLES;
      this.check(
        from.x + (to.x - from.x) * share,
        from.y + (to.y - from.y) * share,
        from.z + (to.z - from.z) * share,
      );
    }
    for (const platform of PLATFORMS) {
      this.platforms.fade(platform, this.hiding.has(platform), step);
    }
  }

  private check(x: number, y: number, z: number): void {
    for (const surface of this.terrain.surfaces) {
      if (distanceToRect(surface, x, z) === 0 && y < levelAt(surface, x, z)) {
        this.hiding.add(surface.platform);
      }
    }
  }
}
