import type { EventBus } from '../core/EventBus';
import type { MetaProgress } from '../core/MetaProgress';
import type { PlayerStats } from '../core/PlayerStats';
import { STREAK_MILESTONES, STREAK_TIMEOUT } from '../data/streaks';
import type { GameEvents, GameStats } from '../entities/GameEvents';

// Matches the clamp in the other systems, so time in a background tab is not counted.
const MAX_DT = 1 / 30;

/**
 * Collects the statistics of the current run and banks its coins as they are earned. The player
 * can spend them during the run.
 */
export class StatsSystem implements GameStats {
  survivalTime = 0;
  kills = 0;
  level = 1;
  /** Coins earned in this run, including the player's bonus, without those already spent. */
  coins = 0;
  /** Kills in a row, each within `STREAK_TIMEOUT` of the one before. */
  streak = 0;

  private readonly events: EventBus<GameEvents>;
  private readonly playerStats: Readonly<PlayerStats>;
  private readonly meta: MetaProgress;
  /** An integer, so that it stays exact. */
  private coinHundredths = 0;
  private streakTimeLeft = 0;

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
      this.extendStreak();
    });
    events.on('player:levelup', ({ level }) => {
      this.level = level;
      events.emit('stats:changed', this);
    });
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    this.streakTimeLeft = Math.max(0, this.streakTimeLeft - step);
    if (this.streakTimeLeft === 0) {
      this.streak = 0;
    }

    const previousSecond = Math.floor(this.survivalTime);
    this.survivalTime += step;
    // Listeners show whole seconds, so they need no update every frame.
    if (Math.floor(this.survivalTime) !== previousSecond) {
      this.events.emit('stats:changed', this);
    }
  }

  /** Returns false, changing nothing, if the run has not earned enough. */
  spendCoins(amount: number): boolean {
    if (amount > this.coins) {
      return false;
    }
    this.coinHundredths -= amount * 100;
    this.coins -= amount;
    // They were banked when they were earned.
    this.meta.addCoins(-amount);
    this.events.emit('stats:changed', this);
    return true;
  }

  /** Coins that were found instead of earned by a kill. */
  findCoins(amount: number): void {
    this.earnCoins(amount);
    this.events.emit('stats:changed', this);
  }

  private extendStreak(): void {
    this.streak++;
    this.streakTimeLeft = STREAK_TIMEOUT;
    if (STREAK_MILESTONES.includes(this.streak)) {
      this.events.emit('streak:reached', { streak: this.streak });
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
