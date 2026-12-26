import { BOSS } from './bosses';
import type { BossDefinition } from './bosses';
import type { EnemyDefinition } from './enemies';

export type WaveDefinition = {
  /** Added to the XP of every regular enemy. */
  readonly xpBonus: number;
  readonly spawnInterval: number; // Seconds.
  /** Regular spawns wait while this many enemies are alive. Bosses ignore it. */
  readonly maxEnemies: number;
};

export const SPAWN_DISTANCE = 15; // Units from the player.
/**
 * Enemies farther from the player than this count as left behind. Far enough for the fog to hide
 * most of how they disappear.
 */
export const LEFT_BEHIND_DISTANCE = 60; // Units.
export const WAVE_DURATION = 60; // Seconds.
/** Between the mini bosses of a stage. One that is due while another is alive waits for its death. */
export const BOSS_INTERVAL = 60; // Seconds.
/** From the beginning of a stage until its boss comes, instead of the mini boss due then. */
export const STAGE_BOSS_TIME = 360; // Seconds.

/**
 * Shares of the enemy types among regular spawns, from a moment on. Timed separately from the
 * waves, because the two change at different moments.
 */
export type EnemyMix = {
  readonly startTime: number; // Seconds.
  /** They add up to 1. A pack counts as one. */
  readonly shares: readonly [EnemyShare, ...EnemyShare[]];
};
type EnemyShare = readonly [enemy: EnemyDefinition, share: number];
/** In the order of their times. */
export type EnemyMixes = readonly [EnemyMix, ...EnemyMix[]];

/** The hand-tuned opening. Once it is over, `waveAt` keeps raising the difficulty. */
const OPENING_WAVES: readonly WaveDefinition[] = [
  { xpBonus: 0, spawnInterval: 1, maxEnemies: 20 },
  { xpBonus: 0, spawnInterval: 0.7, maxEnemies: 35 },
  { xpBonus: 1, spawnInterval: 0.5, maxEnemies: 50 },
  { xpBonus: 1, spawnInterval: 0.4, maxEnemies: 70 },
  { xpBonus: 2, spawnInterval: 0.3, maxEnemies: 90 },
];

/** Values of the first endless wave and their change with every further wave. */
const ENDLESS = {
  spawnInterval: 0.3,
  spawnIntervalStep: -0.04,
  // Without so many of them, a strong player kills everyone on arrival.
  minSpawnInterval: 0.07,
  maxEnemies: 90,
  maxEnemiesStep: 20,
  // Keeps the frame rate playable in very long runs.
  maxEnemiesLimit: 500,
  xpBonus: 2,
  xpBonusStep: 0.5,
};

/** Keeps regular enemies a threat to the player's compounding upgrades. */
const ENEMY_HP_GROWTH = { startTime: 300, perMinute: 0.25 };

/** Bosses up to this one have the base HP; each later one has more than the last. */
const LAST_BASE_HP_BOSS = 5;
const BOSS_HP_GROWTH = 1.3;

/** The wave with the given index, counted from 0. There is no last wave. */
export function waveAt(index: number): WaveDefinition {
  const opening = OPENING_WAVES[index];
  if (opening) {
    return opening;
  }
  const step = index - OPENING_WAVES.length;
  return {
    xpBonus: ENDLESS.xpBonus + step * ENDLESS.xpBonusStep,
    spawnInterval: Math.max(
      ENDLESS.minSpawnInterval,
      ENDLESS.spawnInterval + step * ENDLESS.spawnIntervalStep,
    ),
    maxEnemies: Math.min(
      ENDLESS.maxEnemiesLimit,
      ENDLESS.maxEnemies + step * ENDLESS.maxEnemiesStep,
    ),
  };
}

/** The type of a regular enemy spawned at `time`. `roll` is a random number in [0, 1). */
export function enemyAt(mixes: EnemyMixes, time: number, roll: number): EnemyDefinition {
  let [mix] = mixes;
  for (const candidate of mixes) {
    if (time >= candidate.startTime) {
      mix = candidate;
    }
  }
  let rest = roll;
  for (const [enemy, share] of mix.shares) {
    rest -= share;
    if (rest < 0) {
      return enemy;
    }
  }
  // Only after rounding errors.
  return mix.shares[0][0];
}

/** Factor on the HP of a regular enemy spawned at `time`. Bosses grow on their own. */
export function enemyHpMultiplierAt(time: number): number {
  const minutes = Math.max(0, time - ENEMY_HP_GROWTH.startTime) / 60;
  return 1 + minutes * ENEMY_HP_GROWTH.perMinute;
}

/** The mini boss with the given number, counted from 1. Later stages begin with a higher one. */
export function bossAt(number: number): BossDefinition {
  const growthSteps = Math.max(0, number - LAST_BASE_HP_BOSS);
  return { ...BOSS, hp: Math.round(BOSS.hp * BOSS_HP_GROWTH ** growthSteps) };
}
