import type { Vector3 } from 'three';
import type { StageDefinition } from '../data/biomes';
import type { BossAttack } from '../data/bosses';
import type { BuffDefinition } from '../data/buffs';
import type { CameraShake, ImpactEffect } from '../data/effects';
import type { ItemDefinition } from '../data/items';
import type { QuestDefinition } from '../data/quests';
import type { SoundId } from '../data/settings';
import type { SkillDefinition } from '../data/skills';
import type { KeyId, StructureDefinition } from '../data/structures';
import type { SynergyDefinition } from '../data/synergies';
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
export type PlayerHealth = Readonly<Pick<Player, 'hp' | 'maxHp' | 'isPoisoned'>>;

export type PlayerProgress = Readonly<Pick<Player, 'level' | 'xp' | 'xpToNext'>>;

export type PlayerWeapons = Readonly<Pick<Player, 'weapons'>>;

export type PlayerItems = Readonly<Pick<Player, 'itemRoom'>>;

export type PlayerEvolution = Readonly<Pick<Player, 'position'>> & {
  readonly evolution: EvolutionDefinition;
  /** The evolved one. */
  readonly weapon: WeaponDefinition;
};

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

/** Critical hits and poison only happen to enemies. */
export type DamageKind = 'normal' | 'crit' | 'poison';

export type DamageDealt = {
  /** Live position of the target; copy it to keep it. */
  readonly position: Readonly<Vector3>;
  readonly amount: number;
  /** Less than the amount if the target had less left. */
  readonly hpLost: number;
  readonly target: 'enemy' | 'player';
  readonly kind: DamageKind;
  readonly isBoss?: boolean;
};

/** An explosion that does not come from a weapon itself. */
export type Blast = {
  /** Reused, so copy it to keep it. */
  readonly position: Readonly<Vector3>;
  readonly effect: ImpactEffect;
  readonly color: number;
  readonly sound: SoundId;
  /** Factor on the size of what is seen. Defaults to 1. */
  readonly scale?: number;
};

export type BossAttacked = {
  readonly attack: BossAttack;
  /** Live position of the boss; copy it to keep it. */
  readonly position: Readonly<Vector3>;
};

/** The living boss that matters most, or null. */
export type BossStatus = {
  readonly boss: Readonly<Pick<Enemy, 'definition' | 'hp' | 'maxHp'>> | null;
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
  /** Whether other offers can be paid for at all, which quests have to open first. */
  readonly isRerollUnlocked: boolean;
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

export type StructureUsed = {
  readonly structure: StructureDefinition;
  readonly position: Readonly<Vector3>;
};

export type KeysGained = {
  readonly key: KeyId;
  /** How many the player has now. */
  readonly count: number;
};

/** What the player could do right here. */
export type Prompt = {
  readonly text: string;
  /** Without one, it happens by itself. */
  readonly key?: string;
  /** From 0 to 1, for what takes a while. */
  readonly progress?: number;
};

export type PromptStatus = { readonly prompt: Prompt | null };

/** The active buffs, with the seconds that they still last. */
export type BuffStatus = { readonly buffs: ReadonlyMap<BuffDefinition, number> };

/** Reused, so copy it to keep it. */
export type PortalPlace = { readonly position: Readonly<Vector3> };

/** Where the run stands. */
export type StageStatus = {
  readonly stage: StageDefinition;
  readonly bossTimeLeft: number; // Seconds.
  readonly isPortalOpen: boolean;
};

/** The live position of the dashing player; copy it to keep it. */
export type PlayerDash = Readonly<Pick<Player, 'position'>>;

export type GameEvents = {
  'blast:caused': Blast;
  'boss:spawned': Enemy;
  /** Begins with this, long before it can hit anyone. */
  'boss:attacked': BossAttacked;
  /** Repeated with every step that makes the boss stronger. */
  'boss:enraged': Enemy;
  /** Also if the player has it already, which only starts its time anew. */
  'buff:gained': BuffDefinition;
  'buff:ended': BuffDefinition;
  'camera:shake': CameraShake;
  'chest:opened': ChestOpened;
  /** Repeated by every closed chest near the player. */
  'chest:glinted': ChestOpened;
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
  /** There is no room for it, so the player has to decide. */
  'item:found': ItemDefinition;
  /** The player has given it away for another one. */
  'item:lost': ItemDefinition;
  'key:gained': KeysGained;
  'mine:dropped': WeaponEffect;
  'pickup:collected': PickupCollected;
  'player:damaged': PlayerHealth;
  'player:dashed': PlayerDash;
  /** Repeated during a dash, for the trail. */
  'player:dashtrail': PlayerDash;
  'player:died': PlayerHealth;
  /** A hit has missed. */
  'player:dodged': Readonly<Pick<Player, 'position'>>;
  'player:healed': PlayerHealth;
  /** Repeated for as long as the poison takes HP. */
  'player:poisoned': PlayerHealth;
  /** The boss of a stage is dead, and the way to the next one is open. */
  'portal:opened': PortalPlace;
  /** Repeated while it is open, for its sparks. */
  'portal:sparked': PortalPlace;
  /** The player goes to this stage. */
  'portal:entered': StageDefinition;
  'player:xpgained': PlayerProgress;
  'player:levelup': PlayerProgress;
  /** By a chosen upgrade, an item, another weapon or a buff, or because one of them is gone. */
  'player:upgraded': PlayerHealth & PlayerWeapons & PlayerItems;
  /** Follows from a level-up, whose choice it replaces. */
  'player:evolve': PlayerEvolution;
  /** Back in the hand of the player, see `ReturnFlight`. */
  'projectile:caught': ProjectileFired;
  'projectile:fired': ProjectileFired;
  /** Its reward is already banked. */
  'quest:completed': QuestDefinition;
  /** The boss of the last stage is dead. */
  'run:won': StageDefinition;
  /**
   * The arena is already the one of this stage. Whoever keeps something that belongs to a place
   * has to drop it now.
   */
  'stage:entered': StageDefinition;
  /** The player has stayed in one place for too long, and lightning begins to strike there. */
  'standstill:punished': undefined;
  'storm:began': undefined;
  /** Only for those that are secret, and once per stage. */
  'structure:discovered': StructureDefinition;
  /** The player has come without the keys for it. */
  'structure:locked': StructureDefinition;
  /** The player has pressed the key, but lacks what it needs. */
  'structure:refused': StructureDefinition;
  'structure:used': StructureUsed;
  /** Replaces the skill that the player had before. */
  'skill:acquired': SkillDefinition;
  'skill:used': SkillUsed;
  'stats:changed': GameStats;
  'streak:reached': StreakReached;
  /** Both of its parts are there now. */
  'synergy:activated': SynergyDefinition;
  'synergy:ended': SynergyDefinition;
  /** The tome has already changed the stats. */
  'tome:learned': TomeLearned;
  /** The player has to decide whether to take it. */
  'weapon:found': WeaponDefinition;
  /** Once for every enemy that is hit, but only once for a whole explosion. */
  'weapon:impact': WeaponEffect;
  /** Repeated by projectiles in flight and by auras, if the weapon has a trail. */
  'weapon:trail': WeaponEffect;
  /** Repeated somewhere inside of every puddle. */
  'zone:bubbled': WeaponEffect;
};
