import { BIOMES, TIERS } from '../data/biomes';
import type { BiomeId } from '../data/biomes';
import { META_UPGRADES } from '../data/metaUpgrades';
import { MILESTONES, QUESTS } from '../data/quests';
import type { MilestoneId, QuestDefinition, Unlock } from '../data/quests';

const STORAGE_KEY = 'megabonk.meta';

/** Progress that persists between runs, stored in the browser. */
export class MetaProgress {
  /** Coins available to spend. */
  totalCoins = 0;
  private permanentUpgrades: Record<string, number> = {};
  /** The highest tier won in every biome. */
  private completedTiers: Record<string, number> = {};
  /** By the ids of the quests, up to their goals. */
  private questProgress: Record<string, number> = {};

  constructor() {
    this.load();
  }

  load(): void {
    const saved = readStorage();
    this.totalCoins = toCount(saved['totalCoins']);

    const levels = toRecord(saved['permanentUpgrades']);
    this.permanentUpgrades = {};
    for (const { id, maxLevel } of META_UPGRADES) {
      this.permanentUpgrades[id] = Math.min(toCount(levels[id]), maxLevel);
    }

    const tiers = toRecord(saved['completedTiers']);
    this.completedTiers = {};
    for (const { id } of BIOMES) {
      this.completedTiers[id] = Math.min(toCount(tiers[id]), TIERS.length);
    }

    const progress = toRecord(saved['questProgress']);
    this.questProgress = {};
    for (const { id, goal } of QUESTS) {
      this.questProgress[id] = Math.min(toCount(progress[id]), goal);
    }
  }

  save(): void {
    const { totalCoins, permanentUpgrades, completedTiers, questProgress } = this;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ totalCoins, permanentUpgrades, completedTiers, questProgress }),
      );
    } catch (error) {
      // Storage can be full or blocked; the game stays playable without it.
      console.warn('Could not save the meta progress', error);
    }
  }

  /** A negative amount takes back coins that were banked before. */
  addCoins(amount: number): void {
    this.totalCoins += amount;
    this.save();
  }

  /** Of all permanent upgrades, by their ids. */
  get upgradeLevels(): Readonly<Record<string, number>> {
    return this.permanentUpgrades;
  }

  getUpgradeLevel(id: string): number {
    return this.permanentUpgrades[id] ?? 0;
  }

  /** The highest tier won in a biome, or 0. The one after it is open. */
  getCompletedTier(biome: BiomeId): number {
    return this.completedTiers[biome] ?? 0;
  }

  /** Returns whether the tier is won for the first time. */
  completeTier(biome: BiomeId, tier: number): boolean {
    if (tier <= this.getCompletedTier(biome)) {
      return false;
    }
    this.completedTiers[biome] = tier;
    this.save();
    return true;
  }

  getQuestProgress({ id }: QuestDefinition): number {
    return this.questProgress[id] ?? 0;
  }

  isCompleted(quest: QuestDefinition): boolean {
    return this.getQuestProgress(quest) >= quest.goal;
  }

  get completedQuestCount(): number {
    return QUESTS.filter((quest) => this.isCompleted(quest)).length;
  }

  /**
   * Returns whether that has completed the quest, whose reward is banked then. Progress never goes
   * back, and is only saved with the next `save`.
   */
  setQuestProgress(quest: QuestDefinition, progress: number): boolean {
    const previous = this.getQuestProgress(quest);
    if (progress <= previous) {
      return false;
    }
    this.questProgress[quest.id] = Math.min(quest.goal, Math.floor(progress));
    if (!this.isCompleted(quest) || previous >= quest.goal) {
      return false;
    }
    this.addCoins(quest.coins);
    return true;
  }

  /** Whatever no quest unlocks is open from the start. */
  isUnlocked(kind: Unlock['kind'], id?: string): boolean {
    const quest = QUESTS.find(
      ({ unlocks }) =>
        unlocks?.kind === kind && (unlocks.kind === 'item-slot' || unlocks.id === id),
    );
    return !quest || this.isCompleted(quest);
  }

  hasMilestone(id: MilestoneId): boolean {
    const milestone = MILESTONES.find((candidate) => candidate.id === id);
    return milestone !== undefined && this.completedQuestCount >= milestone.questCount;
  }

  /** Returns false, changing nothing, if the upgrade is maxed out or unaffordable. */
  purchaseUpgrade(id: string, cost: number): boolean {
    const upgrade = META_UPGRADES.find((candidate) => candidate.id === id);
    const level = this.getUpgradeLevel(id);
    if (!upgrade || level >= upgrade.maxLevel || cost > this.totalCoins) {
      return false;
    }
    this.totalCoins -= cost;
    this.permanentUpgrades[id] = level + 1;
    this.save();
    return true;
  }
}

function readStorage(): Record<string, unknown> {
  try {
    return toRecord(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'));
  } catch (error) {
    console.warn('Could not load the meta progress', error);
    return {};
  }
}

// Saved data can be outdated or edited by hand, so nothing about it is assumed.
function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? { ...value } : {};
}

function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
