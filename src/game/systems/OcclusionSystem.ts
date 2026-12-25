import type * as THREE from 'three';
import type { Arena } from '../entities/Arena';
import type { Player } from '../entities/Player';

/**
 * Cuts cliffs, landmarks and tall props between the camera and the player open. Moving the camera
 * closer instead would hide the enemies around the player.
 */
export class OcclusionSystem {
  private readonly camera: THREE.Object3D;
  private readonly player: Player;
  private readonly arena: Arena;

  constructor(camera: THREE.Object3D, player: Player, arena: Arena) {
    this.camera = camera;
    this.player = player;
    this.arena = arena;
  }

  update(): void {
    this.arena.cutaway.update(this.player.position, this.camera.position);
  }
}
