import { META_UPGRADES } from '../data/metaUpgrades';

const STORAGE_KEY = 'megabonk.meta';

/** Progress that persists between runs, stored in the browser. */
export class MetaProgress {
  /** Coins available to spend. */
  totalCoins = 0;
  private permanentUpgrades: Record<string, number> = {};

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
  }

  save(): void {
    const { totalCoins, permanentUpgrades } = this;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ totalCoins, permanentUpgrades }));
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

  getUpgradeLevel(id: string): number {
    return this.permanentUpgrades[id] ?? 0;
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
