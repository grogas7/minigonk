import type { EventBus } from '../core/EventBus';
import type { MetaProgress } from '../core/MetaProgress';
import type { PlayerStats } from '../core/PlayerStats';
import type { GameEvents, GameStats } from '../entities/GameEvents';

// Matches the clamp in the other systems, so time in a background tab is not counted.
const MAX_DT = 1 / 30;

/** Collects the statistics of the current run and banks its coins as they are earned. */
export class StatsSystem implements GameStats {
  survivalTime = 0;
  kills = 0;
  level = 1;
  /** Coins earned in this run, including the player's bonus. */
  coins = 0;

  private readonly events: EventBus<GameEvents>;
  private readonly playerStats: Readonly<PlayerStats>;
  private readonly meta: MetaProgress;
  /** An integer, so that it stays exact. */
  private coinHundredths = 0;

  constructor(
    events: EventBus<GameEvents>,
    playerStats: Readonly<PlayerStats>,
    meta: MetaProgress,
  ) {
    this.events = events;
    this.playerStats = playerStats;
    this.meta = meta;
    events.on('enemy:died', ({ definition }) => {
      this.kills++;
      this.earnCoins(definition.coins);
      events.emit('stats:changed', this);
    });
    events.on('player:levelup', ({ level }) => {
      this.level = level;
      events.emit('stats:changed', this);
    });
  }

  update(dt: number): void {
    const previousSecond = Math.floor(this.survivalTime);
    this.survivalTime += Math.min(dt, MAX_DT);
    // Listeners show whole seconds, so they need no update every frame.
    if (Math.floor(this.survivalTime) !== previousSecond) {
      this.events.emit('stats:changed', this);
    }
  }

  /** Banks right away, so that leaving in the middle of a run loses nothing. */
  private earnCoins(amount: number): void {
    // Collected as fractions, so that the bonus is not lost to rounding on each kill. A bonus
    // found during the run only counts from then on.
    this.coinHundredths += amount * (100 + this.playerStats.coinBonusPercent);
    const total = Math.floor(this.coinHundredths / 100);
    this.meta.addCoins(total - this.coins);
    this.coins = total;
  }
}
