import type { EventBus } from '../core/EventBus';
import type { BuffDefinition } from '../data/buffs';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

/** Changes the player's stats for a while. */
export class BuffSystem {
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  /** Seconds that each of them still lasts. */
  private readonly timesLeft = new Map<BuffDefinition, number>();

  constructor(player: Player, events: EventBus<GameEvents>) {
    this.player = player;
    this.events = events;
  }

  /** The active ones, with the seconds that they still last. */
  get buffs(): ReadonlyMap<BuffDefinition, number> {
    return this.timesLeft;
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    for (const [buff, timeLeft] of this.timesLeft) {
      if (timeLeft > step) {
        this.timesLeft.set(buff, timeLeft - step);
      } else {
        this.timesLeft.delete(buff);
        this.player.setBuff(buff, false);
        this.events.emit('buff:ended', buff);
      }
    }
  }

  /** One that is active already only starts over. */
  grant(buff: BuffDefinition): void {
    if (!this.timesLeft.has(buff)) {
      this.player.setBuff(buff, true);
    }
    this.timesLeft.set(buff, buff.duration);
    this.events.emit('buff:gained', buff);
  }
}
