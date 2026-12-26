import type { EventBus } from '../core/EventBus';
import { LIFESTEAL_LIMIT } from '../data/player';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

/** Gives the player a share of the HP that every hit takes from the enemies, up to a limit. */
export class LifestealSystem {
  private readonly player: Player;
  /** Since the last frame. */
  private hpTaken = 0;
  /** HP of the enemies that still count. Refills up to what counts in a second. */
  private allowance = 0;

  constructor(player: Player, events: EventBus<GameEvents>) {
    this.player = player;
    events.on('damage:dealt', ({ target, hpLost }) => {
      if (target === 'enemy') {
        this.hpTaken += hpLost;
      }
    });
  }

  /** Once per frame, because an aura hits a whole crowd at the same time. */
  update(dt: number): void {
    const { hp, maxHp, stats } = this.player;
    const limit = maxHp * LIFESTEAL_LIMIT;
    this.allowance = Math.min(limit, this.allowance + limit * Math.min(dt, MAX_DT));
    const counted = Math.min(this.hpTaken, this.allowance);
    this.hpTaken = 0;
    const amount = counted * stats.lifesteal;
    // While nothing is missing, nothing is used up.
    if (amount > 0 && hp < maxHp) {
      this.allowance -= counted;
      this.player.heal(amount);
    }
  }
}
