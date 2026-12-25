import type { EventBus } from '../core/EventBus';
import { BOSS_ENRAGE } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';

const MAX_DT = 1 / 30;

/** Makes bosses stronger step by step once they have been alive for too long. */
export class EnrageSystem {
  private readonly events: EventBus<GameEvents>;
  /** Seconds since each living boss has appeared. */
  private readonly ages = new Map<Enemy, number>();

  constructor(events: EventBus<GameEvents>) {
    this.events = events;
    events.on('boss:spawned', (boss) => this.ages.set(boss, 0));
    events.on('enemy:died', (enemy) => this.ages.delete(enemy));
    events.on('stage:entered', () => this.ages.clear());
  }

  update(dt: number): void {
    const { delay, interval } = BOSS_ENRAGE;
    for (const [boss, previousAge] of this.ages) {
      const age = previousAge + Math.min(dt, MAX_DT);
      this.ages.set(boss, age);
      if (age >= delay + boss.enrageLevel * interval) {
        boss.enrageLevel++;
        this.events.emit('boss:enraged', boss);
      }
    }
  }
}
