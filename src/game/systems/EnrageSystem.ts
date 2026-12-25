import type { EventBus } from '../core/EventBus';
import { BOSS_ENRAGE } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';

const MAX_DT = 1 / 30;

/** Makes a boss stronger step by step once it has been alive for too long. */
export class EnrageSystem {
  private readonly events: EventBus<GameEvents>;
  private boss: Enemy | null = null;
  /** Seconds since the boss spawned. */
  private bossAge = 0;

  constructor(events: EventBus<GameEvents>) {
    this.events = events;
    events.on('boss:spawned', (boss) => {
      this.boss = boss;
      this.bossAge = 0;
    });
    events.on('enemy:died', (enemy) => {
      if (enemy === this.boss) {
        this.boss = null;
      }
    });
  }

  update(dt: number): void {
    if (!this.boss) {
      return;
    }
    this.bossAge += Math.min(dt, MAX_DT);
    const { delay, interval } = BOSS_ENRAGE;
    if (this.bossAge >= delay + this.boss.enrageLevel * interval) {
      this.boss.enrageLevel++;
      this.events.emit('boss:enraged', this.boss);
    }
  }
}
