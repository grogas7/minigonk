import type { EventBus } from '../core/EventBus';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';

/** Gives the player a share of the HP that every hit takes from the enemies. */
export class LifestealSystem {
  private readonly player: Player;
  /** Since the last frame. */
  private hpTaken = 0;

  constructor(player: Player, events: EventBus<GameEvents>) {
    this.player = player;
    events.on('damage:dealt', ({ target, hpLost }) => {
      if (target === 'enemy') {
        this.hpTaken += hpLost;
      }
    });
  }

  /** Once per frame, because an aura hits a whole crowd at the same time. */
  update(): void {
    const { hp, maxHp, stats } = this.player;
    const amount = this.hpTaken * stats.lifesteal;
    this.hpTaken = 0;
    if (amount > 0 && hp < maxHp) {
      this.player.heal(amount);
    }
  }
}
