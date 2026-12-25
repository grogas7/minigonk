import type { Vector3 } from 'three';
import type { CameraShake } from '../data/effects';
import type { ItemDefinition } from '../data/items';
import type { SkillDefinition } from '../data/skills';
import type { TomeDefinition } from '../data/tomes';
import type { UpgradeDefinition } from '../data/upgrades';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
import type { WeaponDefinition } from '../data/weapons';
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

export type ProjectileFired = Readonly<Pick<Projectile, 'position' | 'weapon'>>;

export type EnemyProjectileHit = Readonly<Pick<EnemyProjectile, 'position' | 'color'>>;

/** Something that a weapon of the player does at a place. */
export type WeaponEffect = {
  readonly weapon: WeaponDefinition;
  /** Reused, so copy it to keep it. */
  readonly position: Readonly<Vector3>;
  /** Factor on the size of what is seen. Defaults to 1. */
  readonly scale?: number;
};

export type DamageDealt = {
  /** Live position of the target; copy it to keep it. */
  readonly position: Readonly<Vector3>;
  readonly amount: number;
  /** Less than the amount if the target had less left. */
  readonly hpLost: number;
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

export type ChestOpened = { readonly position: Readonly<Vector3> };

export type ItemCollected = {
  readonly item: ItemDefinition;
  /** How often it was found during the run, including this time. */
  readonly count: number;
};

export type TomeLearned = {
  readonly tome: TomeDefinition;
  /** Including this time. */
  readonly level: number;
};

export type StreakReached = {
  /** One of `STREAK_MILESTONES`. */
  readonly streak: number;
};

/** What a level-up offers, and what the player can do about it. */
export type OfferStatus = {
  readonly offers: readonly UpgradeDefinition[];
  /** Of this run, to pay for other offers. */
  readonly coins: number;
  readonly rerollCost: number;
  /** Whether the player can afford it, and anything else could be offered. */
  readonly canReroll: boolean;
  /** How many offers can still be removed from this run. */
  readonly banishesLeft: number;
  readonly canBanish: boolean;
};

/** The skill at hand, if any. */
export type SkillStatus = {
  readonly skill: SkillDefinition | null;
  /** Seconds until it can be used again; ready at 0. */
  readonly cooldownLeft: number;
};

export type SkillUsed = {
  readonly skill: SkillDefinition;
  /** Live position of the player; copy it to keep it. */
  readonly position: Readonly<Vector3>;
};

/** The live position of the dashing player; copy it to keep it. */
export type PlayerDash = Readonly<Pick<Player, 'position'>>;

export type GameEvents = {
  'boss:spawned': Enemy;
  /** Repeated with every step that makes the boss stronger. */
  'boss:enraged': Enemy;
  'camera:shake': CameraShake;
  'chest:opened': ChestOpened;
  'damage:dealt': DamageDealt;
  'elite:spawned': Enemy;
  'enemy:contacted': EnemyContact;
  'enemy:died': Enemy;
  'enemy:fired': EnemyProjectile;
  /** Used up by its hit on the player. Not a death: there is no kill and no XP. */
  'enemy:spent': Enemy;
  /** On the player, on a hill or at the edge of the arena. */
  'enemy:projectilehit': EnemyProjectileHit;
  /** The item has already changed the stats. */
  'item:collected': ItemCollected;
  'pickup:collected': PickupCollected;
  'player:damaged': PlayerHealth;
  'player:dashed': PlayerDash;
  /** Repeated during a dash, for the trail. */
  'player:dashtrail': PlayerDash;
  'player:died': PlayerHealth;
  'player:healed': PlayerHealth;
  'player:xpgained': PlayerProgress;
  'player:levelup': PlayerProgress;
  /** By a chosen upgrade or an item. */
  'player:upgraded': PlayerHealth & PlayerWeapon;
  /** Follows from a level-up, whose choice it replaces. */
  'player:evolve': PlayerEvolution;
  /** Back in the hand of the player, see `ReturnFlight`. */
  'projectile:caught': ProjectileFired;
  'projectile:fired': ProjectileFired;
  /** Replaces the skill that the player had before. */
  'skill:acquired': SkillDefinition;
  'skill:used': SkillUsed;
  'stats:changed': GameStats;
  'streak:reached': StreakReached;
  /** The tome has already changed the stats. */
  'tome:learned': TomeLearned;
  /** Once for every enemy that is hit, but only once for a whole explosion. */
  'weapon:impact': WeaponEffect;
  /** Repeated by projectiles in flight and by auras, if the weapon has a trail. */
  'weapon:trail': WeaponEffect;
};
