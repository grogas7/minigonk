import { REPAIR_INTERVAL } from '../data/player';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

/** Gives the player some HP back at even intervals, with the items for it. */
export class RepairSystem {
  private readonly player: Player;
  /** Seconds until the next time. */
  private timeLeft = REPAIR_INTERVAL;

  constructor(player: Player) {
    this.player = player;
  }

  update(dt: number): void {
    const { stats, hp, maxHp } = this.player;
    if (stats.repair === 0) {
      return;
    }
    this.timeLeft -= Math.min(dt, MAX_DT);
    if (this.timeLeft <= 0) {
      this.timeLeft += REPAIR_INTERVAL;
      if (hp < maxHp) {
        this.player.heal(stats.repair);
      }
    }
  }
}
