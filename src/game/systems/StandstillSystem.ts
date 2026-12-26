import type { EventBus } from '../core/EventBus';
import { LIGHTNING_BOLT } from '../data/hazards';
import { STANDSTILL } from '../data/standstill';
import type { GameEvents, StageStatus } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { HazardSystem } from './HazardSystem';

const MAX_DT = 1 / 30;

/** Drives out a player who stays in one place, with lightning that gets stronger. */
export class StandstillSystem {
  private readonly player: Player;
  private readonly hazards: HazardSystem;
  private readonly status: StageStatus;
  private readonly events: EventBus<GameEvents>;
  /** Where the player has been since the time began. */
  private readonly place = { x: 0, z: 0 };
  /** Seconds that the player has stayed there. Negative during the grace of a new stage. */
  private time = 0;
  private strikes = 0;

  constructor(
    player: Player,
    hazards: HazardSystem,
    status: StageStatus,
    events: EventBus<GameEvents>,
  ) {
    this.player = player;
    this.hazards = hazards;
    this.status = status;
    this.events = events;
    this.enterStage();
    events.on('stage:entered', this.enterStage);
  }

  update(dt: number): void {
    const { player, place } = this;
    if (player.isDead) {
      return;
    }
    this.time += Math.min(dt, MAX_DT);
    const { x, z } = player.position;
    if (Math.hypot(x - place.x, z - place.z) > STANDSTILL.radius) {
      place.x = x;
      place.z = z;
      this.time = Math.min(this.time, 0);
      this.strikes = 0;
    }
    if (this.time >= STANDSTILL.patience + this.strikes * STANDSTILL.interval) {
      this.strike();
    }
  }

  private readonly enterStage = (): void => {
    this.time = -STANDSTILL.grace;
    this.strikes = 0;
  };

  private strike(): void {
    if (this.strikes === 0) {
      this.events.emit('standstill:punished', undefined);
    }
    const { damage, damageStep, warning } = STANDSTILL;
    this.hazards.add(LIGHTNING_BOLT, this.player.position, {
      damage: damage * (1 + this.strikes * damageStep) * this.status.stage.enemyDamage,
      delay: warning,
    });
    this.strikes++;
  }
}
