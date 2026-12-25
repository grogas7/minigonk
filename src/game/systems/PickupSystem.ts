import type * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { Terrain } from '../core/Terrain';
import { XP_ORB_MAGNET_SPEED } from '../data/pickups';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import { XpOrb } from '../entities/XpOrb';

const MAX_DT = 1 / 30;

/** Owns the XP orbs on the ground and their pool. */
export class PickupSystem {
  private readonly scene: THREE.Scene;
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly terrain: Terrain;
  private readonly active: XpOrb[] = [];
  private readonly pool: XpOrb[] = [];

  constructor(
    scene: THREE.Scene,
    player: Player,
    events: EventBus<GameEvents>,
    terrain: Terrain,
  ) {
    this.scene = scene;
    this.player = player;
    this.events = events;
    this.terrain = terrain;
    events.on('enemy:died', this.dropXp);
    events.on('stage:entered', () => {
      for (const orb of [...this.active]) {
        this.despawn(orb);
      }
    });
  }

  update(dt: number): void {
    const maxStep = XP_ORB_MAGNET_SPEED * Math.min(dt, MAX_DT);
    const { magnetRange } = this.player.stats;
    const target = this.player.position;

    // Backwards, because despawning removes entries during the loop.
    for (let i = this.active.length - 1; i >= 0; i--) {
      const orb = this.active[i];
      if (!orb) {
        continue;
      }
      const dx = target.x - orb.position.x;
      const dz = target.z - orb.position.z;
      const distance = Math.hypot(dx, dz);

      if (distance < this.player.radius + orb.radius) {
        this.despawn(orb);
        this.events.emit('pickup:collected', orb);
        this.player.gainXp(orb.xp);
      } else if (distance < magnetRange) {
        // Capped so that an orb cannot overshoot the player.
        const step = Math.min(maxStep, distance) / distance;
        orb.position.x += dx * step;
        orb.position.z += dz * step;
        // Orbs at the foot of a cliff rise to a player on top of it.
        const y =
          orb.position.y + (this.player.groundLevel + orb.radius - orb.position.y) * step;
        // The straight way there can lead through a hill.
        const ground = this.terrain.getHeightAt(orb.position.x, orb.position.z);
        orb.position.y = Math.max(y, ground + orb.radius);
      }
    }
  }

  private readonly dropXp = (enemy: Enemy): void => {
    const orb = this.pool.pop() ?? new XpOrb();
    orb.reset(enemy.xp, enemy.position, enemy.groundLevel);
    this.active.push(orb);
    this.scene.add(orb.mesh);
  };

  private despawn(orb: XpOrb): void {
    if (!orb.alive) {
      return;
    }
    orb.alive = false;
    this.active.splice(this.active.indexOf(orb), 1);
    this.scene.remove(orb.mesh);
    this.pool.push(orb);
  }
}
