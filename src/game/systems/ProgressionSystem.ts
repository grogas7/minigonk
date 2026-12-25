import { pickSeveral } from '../core/pickRandom';
import {
  BANISH_COUNT,
  LAST_RESORT,
  rerollCost,
  UPGRADE_CHOICE_COUNT,
  UPGRADES,
} from '../data/upgrades';
import type { UpgradeDefinition } from '../data/upgrades';
import type { OfferStatus } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { StatsSystem } from './StatsSystem';

/**
 * Picks the upgrades that a level-up offers. The player can pay for others with the coins of the
 * run, and remove a few of them for the rest of it.
 */
export class ProgressionSystem implements OfferStatus {
  offers: readonly UpgradeDefinition[] = [];
  banishesLeft = BANISH_COUNT;

  private readonly player: Player;
  private readonly stats: StatsSystem;
  /** Ids of upgrades that are no longer offered. */
  private readonly banished = new Set<string>();
  private rerolls = 0;

  constructor(player: Player, stats: StatsSystem) {
    this.player = player;
    this.stats = stats;
  }

  get coins(): number {
    return this.stats.coins;
  }

  get rerollCost(): number {
    return rerollCost(this.rerolls);
  }

  get canReroll(): boolean {
    return this.coins >= this.rerollCost && this.findOthers().length > 0;
  }

  get canBanish(): boolean {
    // The last resort is all there is, so there would be nothing left to offer.
    return this.banishesLeft > 0 && !this.offers.includes(LAST_RESORT);
  }

  /** Replaces the offers by those for another level. */
  drawOffers(): void {
    this.offers = [];
    this.offers = pickSeveral(this.findOthers(), UPGRADE_CHOICE_COUNT);
    this.keepLastResort();
  }

  /** Pays for other offers. The same ones only come back once there are too few others. */
  reroll(): void {
    if (!this.canReroll || !this.stats.spendCoins(this.rerollCost)) {
      return;
    }
    this.rerolls++;
    const others = pickSeveral(this.findOthers(), UPGRADE_CHOICE_COUNT);
    const same = pickSeveral(this.offers, UPGRADE_CHOICE_COUNT - others.length);
    this.offers = [...others, ...same];
  }

  /** Removes an offer for the rest of the run. Another one takes its place, if there is any. */
  banish(upgrade: UpgradeDefinition): void {
    if (!this.canBanish || !this.offers.includes(upgrade)) {
      return;
    }
    this.banishesLeft--;
    this.banished.add(upgrade.id);
    const replacement = pickSeveral(this.findOthers(), 1);
    this.offers = this.offers.flatMap((offer) => (offer === upgrade ? replacement : [offer]));
    this.keepLastResort();
  }

  /** What could be offered instead of the current offers. */
  private findOthers(): UpgradeDefinition[] {
    return UPGRADES.filter(
      (upgrade) =>
        !this.banished.has(upgrade.id) &&
        !this.offers.includes(upgrade) &&
        this.player.canTakeUpgrade(upgrade),
    );
  }

  private keepLastResort(): void {
    if (this.offers.length === 0) {
      this.offers = [LAST_RESORT];
    }
  }
}
