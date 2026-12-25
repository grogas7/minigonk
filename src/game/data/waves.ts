import { BOSS, RUNNER, SHOOTER, SLIME, TANK } from './enemies';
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
/** A boss that is due while another one is alive waits for its death. */
export const BOSS_INTERVAL = 60; // Seconds.

/** Shares of the enemy types among regular spawns; each mix adds up to 1. */
type EnemyMix = {
  readonly startTime: number; // Seconds.
  readonly slime: number;
  readonly runner: number;
  readonly tank: number;
  readonly shooter: number;
};

const FIRST_MIX: EnemyMix = { startTime: 0, slime: 1, runner: 0, tank: 0, shooter: 0 };

/** Timed separately from the waves, because the two change at different moments. */
const LATER_MIXES: readonly EnemyMix[] = [
  { startTime: 90, slime: 0.7, runner: 0.3, tank: 0, shooter: 0 },
  // The shooters take their share evenly from the other types.
  { startTime: 120, slime: 0.595, runner: 0.255, tank: 0, shooter: 0.15 },
  { startTime: 180, slime: 0.425, runner: 0.255, tank: 0.17, shooter: 0.15 },
  { startTime: 240, slime: 0.4, runner: 0.24, tank: 0.16, shooter: 0.2 },
  { startTime: 360, slime: 0.32, runner: 0.24, tank: 0.24, shooter: 0.2 },
  // The last mix stays for the rest of the run, so that every type keeps appearing.
  { startTime: 420, slime: 0.24, runner: 0.24, tank: 0.32, shooter: 0.2 },
];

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
  spawnIntervalStep: -0.03,
  minSpawnInterval: 0.15,
  maxEnemies: 90,
  maxEnemiesStep: 20,
  // Keeps the frame rate playable in very long runs.
  maxEnemiesLimit: 500,
  xpBonus: 2,
  xpBonusStep: 1,
};

/** Keeps regular enemies a threat to the player's compounding upgrades. */
const ENEMY_HP_GROWTH = { startTime: 300, perMinute: 0.15 };

/** Bosses up to this one have the base HP; each later one has more than the last. */
const LAST_BASE_HP_BOSS = 5;
const BOSS_HP_GROWTH = 1.5;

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
export function enemyAt(time: number, roll: number): EnemyDefinition {
  let mix = FIRST_MIX;
  for (const candidate of LATER_MIXES) {
    if (time >= candidate.startTime) {
      mix = candidate;
    }
  }

  if (roll < mix.tank) {
    return TANK;
  }
  if (roll < mix.tank + mix.runner) {
    return RUNNER;
  }
  return roll < mix.tank + mix.runner + mix.shooter ? SHOOTER : SLIME;
}

/** Factor on the HP of a regular enemy spawned at `time`. Bosses grow on their own. */
export function enemyHpMultiplierAt(time: number): number {
  const minutes = Math.max(0, time - ENEMY_HP_GROWTH.startTime) / 60;
  return 1 + minutes * ENEMY_HP_GROWTH.perMinute;
}

/** The boss with the given number, counted from 1. */
export function bossAt(number: number): EnemyDefinition {
  const growthSteps = Math.max(0, number - LAST_BASE_HP_BOSS);
  return { ...BOSS, hp: Math.round(BOSS.hp * BOSS_HP_GROWTH ** growthSteps) };
}
