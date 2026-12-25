import type * as THREE from 'three';
import type { Arena } from '../entities/Arena';
import type { Player } from '../entities/Player';

/**
 * Spends the detail of the arena where the player looks: simpler props in the distance and none
 * behind the fog, and shadows only around the player.
 */
export class LodSystem {
  private readonly camera: THREE.Object3D;
  private readonly player: Player;
  private readonly arena: Arena;

  constructor(camera: THREE.Object3D, player: Player, arena: Arena) {
    this.camera = camera;
    this.player = player;
    this.arena = arena;
    // The first frames can be paused, but are drawn nevertheless.
    this.update();
  }

  update(): void {
    this.arena.props.updateDetail(this.camera.position);
    this.arena.lights.follow(this.player.position);
  }
}
