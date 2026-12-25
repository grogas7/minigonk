import type { Vector3 } from 'three';
import type { CameraShake } from '../data/effects';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
import type { Enemy } from './Enemy';
import type { EnemyProjectile } from './EnemyProjectile';
import type { Player } from './Player';
import type { Projectile } from './Projectile';
import type { XpOrb } from './XpOrb';

/** Read-only view, so listeners such as the HUD cannot change the player. */
export type PlayerHealth = Readonly<Pick<Player, 'hp' | 'maxHp'>>;

export type PlayerProgress = Readonly<Pick<Player, 'level' | 'xp' | 'xpToNext'>>;

export type PlayerWeapon = Readonly<Pick<Player, 'weapon'>>;

/** The weapon is already the evolved one. */
export type PlayerEvolution = PlayerWeapon &
  Readonly<Pick<Player, 'position'>> & { readonly evolution: EvolutionDefinition };

export type GameStats = {
  readonly survivalTime: number; // Seconds, excluding time spent paused.
  readonly kills: number;
  readonly level: number;
  readonly coins: number;
};

export type ProjectileFired = Readonly<Pick<Projectile, 'position' | 'color'>>;

export type ProjectileHit = Readonly<Pick<Projectile, 'hitPoint' | 'color'>>;

export type DamageDealt = {
  /** Live position of the target; copy it to keep it. */
  readonly position: Readonly<Vector3>;
  readonly amount: number;
  readonly target: 'enemy' | 'player';
  readonly isCrit?: boolean;
  readonly isBoss?: boolean;
};

export type PickupCollected = Readonly<Pick<XpOrb, 'position' | 'xp'>>;

export type EnemyContact = {
  /** The top of the enemy. Reused, so copy it to keep it. */
  readonly position: Readonly<Vector3>;
  readonly color: number;
};

/** The live position of the dashing player; copy it to keep it. */
export type PlayerDash = Readonly<Pick<Player, 'position'>>;

export type GameEvents = {
  'boss:spawned': Enemy;
  /** Repeated with every step that makes the boss stronger. */
  'boss:enraged': Enemy;
  'camera:shake': CameraShake;
  'damage:dealt': DamageDealt;
  'elite:spawned': Enemy;
  'enemy:contacted': EnemyContact;
  'enemy:died': Enemy;
  'enemy:fired': EnemyProjectile;
  'pickup:collected': PickupCollected;
  'player:damaged': PlayerHealth;
  'player:dashed': PlayerDash;
  /** Repeated during a dash, for the trail. */
  'player:dashtrail': PlayerDash;
  'player:died': PlayerHealth;
  'player:xpgained': PlayerProgress;
  'player:levelup': PlayerProgress;
  'player:upgraded': PlayerHealth & PlayerWeapon;
  /** Follows from a level-up, whose choice it replaces. */
  'player:evolve': PlayerEvolution;
  'projectile:fired': ProjectileFired;
  /** Also of an enemy's projectile, on the player or at the edge of the arena. */
  'projectile:hit': ProjectileHit;
  'stats:changed': GameStats;
};
