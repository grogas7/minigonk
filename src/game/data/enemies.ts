import type { ModelId } from './models';

export type EnemyDefinition = {
  readonly id: string;
  readonly model: ModelId;
  readonly name: string;
  readonly hp: number;
  readonly speed: number; // Units per second.
  readonly damage: number;
  /** Seconds between contact hits. 0 means the enemy is used up by its first hit. */
  readonly contactDamageInterval: number;
  /** Of its particles, and of the primitive shape shown when the model is missing. */
  readonly color: number;
  readonly size: number; // Diameter in units.
  readonly xp: number; // Dropped on death.
  readonly coins: number; // Earned per kill.
};

export const SLIME: EnemyDefinition = {
  id: 'slime',
  model: 'slime',
  name: 'Slime',
  hp: 12,
  speed: 2,
  damage: 5,
  contactDamageInterval: 0,
  color: 0x66aa44,
  size: 0.8,
  xp: 1,
  coins: 1,
};

export const RUNNER: EnemyDefinition = {
  id: 'runner',
  model: 'runner',
  name: 'Runner',
  hp: 5,
  speed: 4,
  damage: 3,
  contactDamageInterval: 0,
  color: 0xcc4477,
  size: 0.5,
  xp: 1,
  coins: 1,
};

export const TANK: EnemyDefinition = {
  id: 'tank',
  model: 'tank',
  name: 'Tank',
  hp: 40,
  speed: 1,
  damage: 10,
  contactDamageInterval: 0,
  color: 0xbbddee,
  size: 1.4,
  xp: 3,
  coins: 3,
};

export const BOSS: EnemyDefinition = {
  id: 'boss',
  model: 'boss',
  name: 'Boss',
  hp: 100,
  speed: 1.5,
  damage: 15,
  contactDamageInterval: 1,
  color: 0xcc2222,
  size: 2,
  xp: 20,
  coins: 20,
};

export const ENEMIES: readonly EnemyDefinition[] = [SLIME, RUNNER, TANK, BOSS];
