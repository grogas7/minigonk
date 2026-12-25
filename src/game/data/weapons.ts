import {
  AURA_IMPACT,
  AURA_TRAIL,
  BANANARANG_IMPACT,
  BLIZZARD_IMPACT,
  BONE_IMPACT,
  DRAGON_IMPACT,
  FIREBALL_TRAIL,
  FIRESTAFF_IMPACT,
  FIRESTAFF_SHAKE,
  FLASK_IMPACT,
  FROST_IMPACT,
  FROST_TRAIL,
  LASER_IMPACT,
  LIGHTNING_IMPACT,
  MAGIC_IMPACT,
  MAGIC_TRAIL,
  MINE_IMPACT,
  MINE_SHAKE,
  PLASMA_IMPACT,
  REVOLVER_IMPACT,
  SHOTGUN_IMPACT,
  SHURIKEN_IMPACT,
  TORNADO_IMPACT,
} from './effects';
import type { CameraShake, ImpactEffect, ParticleBurst } from './effects';
import type { Poison } from './enemies';
import type { IconId } from './icons';
import type { ItemRarity } from './items';
import type { AttackId, ModelId } from './models';
import type { SoundId } from './settings';

/** Purely visual: hits use `projectileRadius`. */
export type ProjectileShape =
  | 'arrow'
  | 'banana'
  | 'beam'
  | 'bone'
  | 'bullet'
  | 'fireball'
  | 'flask'
  | 'ice'
  | 'shuriken';

/** Slows an enemy down after a hit. Bosses only feel half of it. */
export type SlowEffect = {
  readonly factor: number; // On the speed.
  readonly duration: number; // Seconds.
};

type WeaponBase = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: IconId;
  /** The rarer, the less often it is offered. */
  readonly rarity: ItemRarity;
  readonly damage: number; // Per hit.
  /** Shots or pulses per second. For a whirl, how often it can hit the same enemy. */
  readonly fireRate: number;
  readonly range: number; // Units.
  readonly color: number;
  /** Held in the player's hand. */
  readonly model: ModelId;
  /** What the player does with it for every shot, and for every pulse that hits someone. */
  readonly attack: AttackId;
  /** Seen and heard wherever the weapon hits something. */
  readonly impact: ImpactEffect;
  readonly impactSound: SoundId;
  /** Left behind by projectiles in flight, and all the time at the rim of an aura. */
  readonly trail?: ParticleBurst;
  /** What a hit does besides its damage. */
  readonly slow?: SlowEffect;
  readonly poison?: Poison;
};

/** An area around the point of impact. */
export type ExplosionDefinition = {
  readonly radius: number; // Units.
  /** Factor on the weapon's damage, for everyone in the area. */
  readonly damageMultiplier: number;
  readonly shake: CameraShake;
};

/**
 * The flight of a boomerang: it slows down until it stops at the end of its range, and comes back
 * to wherever the player is by then. It can hit everyone once on each way.
 */
export type ReturnFlight = {
  /**
   * How far it turns away from the straight way back at first. Less than a quarter turn, and so
   * little that it still hits those again who stand in line.
   */
  readonly swing: number; // Radians.
  readonly catchSound: SoundId;
};

/** Flies on from everyone it hits to somebody nearby, whom it has not hit yet. */
export type BounceDefinition = {
  readonly count: number;
  readonly range: number; // Units.
};

/** A puddle that stays where a projectile has landed. */
export type ZoneDefinition = {
  readonly radius: number; // Units.
  readonly duration: number; // Seconds.
  readonly interval: number; // Seconds from one hit to the next.
  /** Factor on the weapon's damage for each of them. */
  readonly damageMultiplier: number;
};

/** Fires at the nearest enemy in range. */
export type ProjectileWeapon = WeaponBase & {
  readonly kind: 'projectile';
  readonly projectileSpeed: number; // Units per second, when it is fired.
  readonly projectileShape: ProjectileShape;
  /** Of the hit area. Defaults to `PROJECTILE_RADIUS`. */
  readonly projectileRadius?: number; // Units.
  /** Rotation around the vertical axis. Defaults to 0. */
  readonly spin?: number; // Radians per unit of flight at full speed.
  /** Projectiles per shot. Defaults to 1. */
  readonly pellets?: number;
  /** Angle in radians between the outermost pellets. */
  readonly spread?: number;
  /** Enemies a projectile passes through; it stops at the next one. Defaults to 0. */
  readonly piercing?: number;
  /** Ends the flight at the first enemy, and replaces the damage of the projectile itself. */
  readonly explosion?: ExplosionDefinition;
  /** Without it, the flight just ends at the end of the range. */
  readonly returnFlight?: ReturnFlight;
  readonly bounce?: BounceDefinition;
  /** It flies in an arc over everyone, lands where the target was, and leaves this behind. */
  readonly zone?: ZoneDefinition;
  readonly fireSound: SoundId;
};

/** Hits everyone within its range with every pulse, without aiming. */
export type AuraWeapon = WeaponBase & { readonly kind: 'aura' };

/** Lies where the player has dropped it, until somebody comes too close. */
export type MineWeapon = WeaponBase & {
  readonly kind: 'mine';
  /** Dropped at a time. */
  readonly count: number;
  readonly explosion: ExplosionDefinition;
  readonly fireSound: SoundId;
};

/** Strikes the nearest enemy in range at once, and jumps from there to others. */
export type ChainWeapon = WeaponBase & {
  readonly kind: 'chain';
  readonly jumps: number;
  readonly jumpRange: number; // Units.
  /** Factor on the damage with every jump. */
  readonly falloff: number;
};

/** Whirls that circle the player at the distance of its range. */
export type OrbitWeapon = WeaponBase & {
  readonly kind: 'orbit';
  readonly count: number;
  readonly radius: number; // Units, of the hit area of each.
  readonly orbitSpeed: number; // Radians per second.
  readonly whirl: ModelId;
};

export type WeaponDefinition =
  | ProjectileWeapon
  | AuraWeapon
  | MineWeapon
  | ChainWeapon
  | OrbitWeapon;

/** Between the additional projectiles of a weapon that fires only one by itself. */
export const EXTRA_PROJECTILE_ANGLE = 0.14; // Radians.
/** Factor on the damage of a critical hit, before any items. */
export const CRIT_DAMAGE = 2;
export const PROJECTILE_RADIUS = 0.15;
/**
 * Projectiles of both sides hit bodies less than this above or below them. Generous, because
 * a height is hard to judge from the camera.
 */
export const PROJECTILE_HIT_HEIGHT = 1; // Units.
export const ARROW_LENGTH = 0.45;
export const ARROW_RADIUS = 0.105;
export const BEAM_LENGTH = 1.4;
export const BEAM_RADIUS = 0.05;
export const BULLET_LENGTH = 0.42;
export const BULLET_RADIUS = 0.08;
export const FIREBALL_RADIUS = 0.26;
export const ICE_LENGTH = 0.95;
export const ICE_RADIUS = 0.17;
/** From the middle to the tips of the blades. */
export const SHURIKEN_RADIUS = 0.48;
export const BANANA_LENGTH = 1.15;
export const BONE_LENGTH = 0.95;
export const FLASK_HEIGHT = 0.75;
/** From the middle of the player, for projectiles that come back. */
export const CATCH_DISTANCE = 0.9; // Units.
/** Of the arc of a thrown flask, as a share of the distance it covers. */
export const LOB_HEIGHT = 0.32;

/** Between the mines that are dropped at the same time. */
export const MINE_SPACING = 1.1; // Units.
/** Until a mine reacts to anybody. */
export const MINE_ARM_TIME = 0.5; // Seconds.
/** From the middle of a mine to the edge of whoever sets it off. */
export const MINE_TRIGGER_DISTANCE = 0.8; // Units.
export const MINE_LIFETIME = 14; // Seconds.
/** The oldest one goes off for every further one. */
export const MAX_MINES = 40;
/** No mines are dropped while nobody is this close. */
const MINE_DROP_DISTANCE = 18; // Units.

/** While the player has less than this share of their HP left, `lowHpDamage` counts. */
export const LOW_HP_SHARE = 0.3;
/** A hit comes from behind if it flies at most this far off the direction the enemy faces. */
export const BACKSTAB_ANGLE = 1.2; // Radians.
/** What the hits of any weapon can do with the right items. */
export const ITEM_CHILL: SlowEffect = { factor: 0.65, duration: 1.5 };
export const ITEM_POISON: Poison = { damagePerSecond: 4, duration: 3 };
/** Share of the damage of a hit that the blasts caused by it deal to everyone around. */
export const EXTRA_BLAST = { radius: 1.8, damageShare: 0.6 }; // Units.

export const AURA: AuraWeapon = {
  id: 'aura',
  name: 'Aura',
  description: 'Yakındaki herkese durmadan vurur.',
  icon: 'aura',
  rarity: 'common',
  kind: 'aura',
  damage: 5,
  fireRate: 2.5, // A pulse every 0.4 seconds.
  range: 3,
  color: 0xffb52e,
  model: 'wand',
  attack: 'strike',
  impact: AURA_IMPACT,
  impactSound: 'aura_impact',
  trail: AURA_TRAIL,
};

export const FIRESTAFF: ProjectileWeapon = {
  id: 'firestaff',
  name: 'Firestaff',
  description: 'Çarptığı yerde patlayan ateş topları atar.',
  icon: 'firestaff',
  rarity: 'common',
  kind: 'projectile',
  damage: 10,
  fireRate: 1.2,
  range: 12,
  projectileSpeed: 13,
  color: 0xff5a14,
  model: 'staff',
  attack: 'cast',
  projectileShape: 'fireball',
  projectileRadius: FIREBALL_RADIUS,
  spin: 1.2,
  explosion: {
    radius: 2.5,
    damageMultiplier: 1.5,
    shake: FIRESTAFF_SHAKE,
  },
  impact: FIRESTAFF_IMPACT,
  trail: FIREBALL_TRAIL,
  fireSound: 'firestaff_fire',
  impactSound: 'firestaff_impact',
};

export const SHURIKEN: ProjectileWeapon = {
  id: 'shuriken',
  name: 'Shuriken',
  description: 'Çok hızlı fırlatılır, 2 düşmanı delip geçer.',
  icon: 'shuriken',
  rarity: 'common',
  kind: 'projectile',
  damage: 4,
  fireRate: 4,
  range: 7,
  projectileSpeed: 14,
  color: 0xb9a6ff,
  model: 'dagger',
  attack: 'throw',
  projectileShape: 'shuriken',
  projectileRadius: 0.35,
  spin: 2.2,
  piercing: 2,
  impact: SHURIKEN_IMPACT,
  fireSound: 'shuriken_fire',
  impactSound: 'shuriken_impact',
};

export const SHOTGUN: ProjectileWeapon = {
  id: 'shotgun',
  name: 'Shotgun',
  description: 'Kısa menzilde yayılan 6 saçma atar.',
  icon: 'crossbow',
  rarity: 'common',
  kind: 'projectile',
  damage: 5,
  fireRate: 1.5,
  range: 5,
  projectileSpeed: 12,
  color: 0xff6600,
  model: 'crossbow',
  attack: 'shoot',
  projectileShape: 'arrow',
  pellets: 6,
  spread: 0.35,
  impact: SHOTGUN_IMPACT,
  fireSound: 'shotgun_fire',
  impactSound: 'shotgun_impact',
};

export const LASER: ProjectileWeapon = {
  id: 'laser',
  name: 'Laser',
  description: 'Çok hızlı ateş eder, 2 düşmanı delip geçer.',
  icon: 'blaster',
  rarity: 'rare',
  kind: 'projectile',
  damage: 1.5,
  fireRate: 8,
  range: 9,
  projectileSpeed: 30,
  color: 0x00ffff,
  model: 'blaster',
  attack: 'shoot',
  projectileShape: 'beam',
  piercing: 2,
  impact: LASER_IMPACT,
  fireSound: 'laser_fire',
  impactSound: 'laser_impact',
};

export const BANANARANG: ProjectileWeapon = {
  id: 'bananarang',
  name: 'Bananarang',
  description: 'Muz herkesi delip geçer, dönerken bir daha vurur.',
  icon: 'banana',
  rarity: 'rare',
  kind: 'projectile',
  damage: 8,
  fireRate: 1.1,
  range: 8,
  projectileSpeed: 17,
  color: 0xffd21f,
  model: 'banana',
  attack: 'throw',
  projectileShape: 'banana',
  projectileRadius: 0.5,
  spin: 0.9,
  piercing: Infinity,
  returnFlight: { swing: 0.35, catchSound: 'bananarang_catch' },
  impact: BANANARANG_IMPACT,
  fireSound: 'bananarang_fire',
  impactSound: 'bananarang_impact',
};

export const REVOLVER: ProjectileWeapon = {
  id: 'revolver',
  name: 'Revolver',
  description: 'Tek hedefe hızlı ve sert ateş eder.',
  icon: 'revolver',
  rarity: 'common',
  kind: 'projectile',
  damage: 12,
  fireRate: 2.6,
  range: 11,
  projectileSpeed: 27,
  color: 0xffd98a,
  model: 'revolver',
  attack: 'shoot',
  projectileShape: 'bullet',
  impact: REVOLVER_IMPACT,
  fireSound: 'revolver_fire',
  impactSound: 'shotgun_impact',
};

export const BONE: ProjectileWeapon = {
  id: 'bone',
  name: 'Bone',
  description: 'Fırlattığın kemik 3 düşman daha arasında seker.',
  icon: 'bone',
  rarity: 'common',
  kind: 'projectile',
  damage: 10,
  fireRate: 1.35,
  range: 8,
  projectileSpeed: 15,
  color: 0xf1e8d2,
  model: 'bone',
  attack: 'throw',
  projectileShape: 'bone',
  projectileRadius: 0.35,
  spin: 1.3,
  bounce: { count: 3, range: 6 },
  impact: BONE_IMPACT,
  fireSound: 'bone_fire',
  impactSound: 'bone_impact',
};

export const LIGHTNING_STAFF: ChainWeapon = {
  id: 'lightning-staff',
  name: 'Lightning Staff',
  description: 'Yıldırım en yakın düşmana düşer ve 3 düşmana daha sıçrar.',
  icon: 'lightning-staff',
  rarity: 'rare',
  kind: 'chain',
  damage: 12,
  fireRate: 1.4,
  range: 9,
  jumps: 3,
  jumpRange: 5,
  falloff: 0.85,
  color: 0x9fd8ff,
  model: 'lightningStaff',
  attack: 'cast',
  impact: LIGHTNING_IMPACT,
  impactSound: 'lightning',
};

export const FROST_WAND: ProjectileWeapon = {
  id: 'frost-wand',
  name: 'Frost Wand',
  description: 'Buz parçası 2 düşmanı delip geçer, vurduklarını %45 yavaşlatır.',
  icon: 'frost-wand',
  rarity: 'rare',
  kind: 'projectile',
  damage: 9,
  fireRate: 1.9,
  range: 10,
  projectileSpeed: 16,
  color: 0x8fe0ff,
  model: 'frostWand',
  attack: 'cast',
  projectileShape: 'ice',
  projectileRadius: 0.3,
  piercing: 2,
  slow: { factor: 0.55, duration: 1.8 },
  impact: FROST_IMPACT,
  trail: FROST_TRAIL,
  fireSound: 'frost_fire',
  impactSound: 'frost_impact',
};

export const POISON_FLASK: ProjectileWeapon = {
  id: 'poison-flask',
  name: 'Poison Flask',
  description: 'Kırıldığı yerde 4 saniye kalan zehirli bir gölet bırakır.',
  icon: 'poison-flask',
  rarity: 'common',
  kind: 'projectile',
  damage: 6,
  fireRate: 0.5,
  range: 10,
  projectileSpeed: 11,
  color: 0x7be04a,
  model: 'flask',
  attack: 'throw',
  projectileShape: 'flask',
  spin: 0.5,
  zone: { radius: 2.3, duration: 4, interval: 0.5, damageMultiplier: 0.5 },
  poison: { damagePerSecond: 3, duration: 2 },
  impact: FLASK_IMPACT,
  fireSound: 'bone_fire',
  impactSound: 'flask_break',
};

export const MINE: MineWeapon = {
  id: 'mine',
  name: 'Mine',
  description: 'Bastığın yere mayın bırakırsın; yaklaşan patlar.',
  icon: 'mine',
  rarity: 'common',
  kind: 'mine',
  damage: 17,
  fireRate: 0.75,
  range: MINE_DROP_DISTANCE,
  count: 1,
  color: 0xff6a3a,
  model: 'mine',
  attack: 'throw',
  explosion: { radius: 2.3, damageMultiplier: 1, shake: MINE_SHAKE },
  impact: MINE_IMPACT,
  fireSound: 'mine_drop',
  impactSound: 'mine_blast',
};

/** Has to be found in the desert once, see `quests.ts`. */
export const TORNADO: OrbitWeapon = {
  id: 'tornado',
  name: 'Tornado',
  description: '2 hortum etrafında döner ve dokunduğu herkese vurur.',
  icon: 'tornado',
  rarity: 'epic',
  kind: 'orbit',
  damage: 8,
  fireRate: 4,
  range: 2.5,
  count: 2,
  radius: 0.9,
  orbitSpeed: 3.8,
  whirl: 'whirl',
  color: 0xe8cf9a,
  model: 'tornadoRod',
  attack: 'cast',
  impact: TORNADO_IMPACT,
  impactSound: 'tornado_hit',
};

/** Comes with some shots of those who can cast it, see `magicShotInterval`. Never offered. */
export const MAGIC_MISSILE: ProjectileWeapon = {
  id: 'magic-missile',
  name: 'Magic Missile',
  description: 'Çarptığı yerde patlayan büyü mermisi.',
  icon: 'star',
  rarity: 'rare',
  kind: 'projectile',
  damage: 12,
  fireRate: 1,
  range: 14,
  projectileSpeed: 15,
  color: 0xc27bff,
  model: 'staff',
  attack: 'cast',
  projectileShape: 'fireball',
  projectileRadius: FIREBALL_RADIUS,
  spin: 1.6,
  explosion: { radius: 1.7, damageMultiplier: 1, shake: MINE_SHAKE },
  impact: MAGIC_IMPACT,
  trail: MAGIC_TRAIL,
  fireSound: 'magic_fire',
  impactSound: 'magic_impact',
};

// Only available through `weaponEvolutions.ts`.

export const SUN_HALO: AuraWeapon = {
  ...AURA,
  id: 'sun-halo',
  name: 'Sun Halo',
  description: 'Güneş gibi yakar: daha geniş, daha sık ve daha sert vurur.',
  icon: 'sun-halo',
  rarity: 'epic',
  damage: 9,
  fireRate: 3.2,
  range: 4.2,
  color: 0xffe45c,
};

export const METEOR_STAFF: ProjectileWeapon = {
  ...FIRESTAFF,
  id: 'meteor-staff',
  name: 'Meteor Staff',
  description: 'Ateş topları dev bir alanda patlar.',
  icon: 'meteor-staff',
  rarity: 'epic',
  damage: 18,
  fireRate: 1.4,
  range: 13,
  color: 0xff3a14,
  explosion: { radius: 3.8, damageMultiplier: 1.5, shake: FIRESTAFF_SHAKE },
};

export const FUMA_SHURIKEN: ProjectileWeapon = {
  ...SHURIKEN,
  id: 'fuma-shuriken',
  name: 'Fuma Shuriken',
  description: 'Her atışta 3 bıçak, her bıçak 5 düşmanı delip geçer.',
  icon: 'fuma-shuriken',
  rarity: 'epic',
  damage: 6,
  fireRate: 4.5,
  range: 9,
  pellets: 3,
  spread: 0.4,
  piercing: 5,
  color: 0xff8ad8,
};

export const PLASMA_BEAM: ProjectileWeapon = {
  id: 'plasma-beam',
  name: 'Plasma Beam',
  description: 'Daha sert, daha hızlı ve daha uzağa ateş eder, 4 düşmanı delip geçer.',
  icon: 'plasma-blaster',
  rarity: 'epic',
  kind: 'projectile',
  damage: 3,
  fireRate: 12,
  range: 12,
  projectileSpeed: 30,
  color: 0xff00ff,
  model: 'blaster',
  attack: 'shoot',
  projectileShape: 'beam',
  piercing: 4,
  impact: PLASMA_IMPACT,
  fireSound: 'plasma_fire',
  impactSound: 'plasma_impact',
};

export const DRAGON_SHOTGUN: ProjectileWeapon = {
  id: 'dragon-shotgun',
  name: 'Dragon Shotgun',
  description: 'Daha geniş alana 8 güçlü saçma atar ve daha sık ateş eder.',
  icon: 'dragon-crossbow',
  rarity: 'epic',
  kind: 'projectile',
  damage: 8,
  fireRate: 2,
  range: 6,
  projectileSpeed: 12,
  color: 0xff2200,
  model: 'crossbow',
  attack: 'shoot',
  projectileShape: 'arrow',
  pellets: 8,
  spread: 0.5,
  impact: DRAGON_IMPACT,
  fireSound: 'dragon_fire',
  impactSound: 'dragon_impact',
};

export const GOLDEN_BANANARANG: ProjectileWeapon = {
  ...BANANARANG,
  id: 'golden-bananarang',
  name: 'Golden Bananarang',
  description: 'Her atışta 3 altın muz birden gider ve geri döner.',
  icon: 'golden-banana',
  rarity: 'epic',
  damage: 11,
  fireRate: 1.3,
  range: 10,
  pellets: 3,
  spread: 0.7,
};

export const DEAD_EYE: ProjectileWeapon = {
  ...REVOLVER,
  id: 'dead-eye',
  name: 'Dead Eye',
  description: 'Mermiler 2 düşmanı delip geçer ve çok daha sert vurur.',
  icon: 'dead-eye',
  rarity: 'epic',
  damage: 21,
  fireRate: 3.2,
  range: 14,
  piercing: 2,
  color: 0xff5a4a,
};

export const DRAGON_BONE: ProjectileWeapon = {
  ...BONE,
  id: 'dragon-bone',
  name: 'Dragon Bone',
  description: 'Dev bir kemik 7 düşman arasında seker.',
  icon: 'dragon-bone',
  rarity: 'epic',
  damage: 16,
  fireRate: 1.6,
  range: 10,
  projectileRadius: 0.5,
  bounce: { count: 7, range: 8 },
  color: 0xff9a5c,
};

export const THUNDER_STAFF: ChainWeapon = {
  ...LIGHTNING_STAFF,
  id: 'thunder-staff',
  name: 'Thunder Staff',
  description: 'Yıldırım 8 düşmana daha sıçrar ve gücünü hiç kaybetmez.',
  icon: 'thunder-staff',
  rarity: 'epic',
  damage: 17,
  fireRate: 1.5,
  range: 11,
  jumps: 8,
  jumpRange: 6.5,
  falloff: 1,
  color: 0xffe45c,
};

export const BLIZZARD_WAND: ProjectileWeapon = {
  ...FROST_WAND,
  id: 'blizzard-wand',
  name: 'Blizzard Wand',
  description: 'Buz patlar ve çevredeki herkesi %65 yavaşlatır.',
  icon: 'blizzard-wand',
  rarity: 'epic',
  damage: 12,
  fireRate: 1.8,
  range: 12,
  explosion: { radius: 2.3, damageMultiplier: 1, shake: MINE_SHAKE },
  slow: { factor: 0.35, duration: 2.4 },
  impact: BLIZZARD_IMPACT,
  color: 0xc4f2ff,
};

export const PLAGUE_FLASK: ProjectileWeapon = {
  ...POISON_FLASK,
  id: 'plague-flask',
  name: 'Plague Flask',
  description: 'Göletler çok daha büyük, daha ölümcül ve 6 saniye kalır.',
  icon: 'plague-flask',
  rarity: 'epic',
  damage: 11,
  fireRate: 0.65,
  range: 11,
  zone: { radius: 3.4, duration: 6, interval: 0.5, damageMultiplier: 0.5 },
  poison: { damagePerSecond: 6, duration: 3 },
  color: 0xc56bff,
};

export const CLUSTER_MINE: MineWeapon = {
  ...MINE,
  id: 'cluster-mine',
  name: 'Cluster Mine',
  description: 'Her seferinde 3 mayın bırakırsın, patlamaları da büyür.',
  icon: 'cluster-mine',
  rarity: 'epic',
  damage: 24,
  fireRate: 0.9,
  count: 3,
  explosion: { radius: 2.9, damageMultiplier: 1, shake: MINE_SHAKE },
  color: 0xff3a5a,
};

export const HURRICANE: OrbitWeapon = {
  ...TORNADO,
  id: 'hurricane',
  name: 'Hurricane',
  description: '4 dev hortum daha geniş bir çemberde döner.',
  icon: 'hurricane',
  damage: 13,
  fireRate: 4.5,
  range: 3.2,
  count: 4,
  radius: 1.15,
  orbitSpeed: 4,
  whirl: 'stormWhirl',
  color: 0x9fd0e8,
};

/** Those that can be found during a run. Some of them have to be unlocked first. */
export const FOUND_WEAPONS: readonly WeaponDefinition[] = [
  SHOTGUN,
  LASER,
  BANANARANG,
  REVOLVER,
  BONE,
  LIGHTNING_STAFF,
  FROST_WAND,
  POISON_FLASK,
  MINE,
  TORNADO,
];

const WEAPONS: readonly WeaponDefinition[] = [
  AURA,
  FIRESTAFF,
  SHURIKEN,
  ...FOUND_WEAPONS,
  MAGIC_MISSILE,
  SUN_HALO,
  METEOR_STAFF,
  FUMA_SHURIKEN,
  PLASMA_BEAM,
  DRAGON_SHOTGUN,
  GOLDEN_BANANARANG,
  DEAD_EYE,
  DRAGON_BONE,
  THUNDER_STAFF,
  BLIZZARD_WAND,
  PLAGUE_FLASK,
  CLUSTER_MINE,
  HURRICANE,
];

export function weaponById(id: string): WeaponDefinition {
  const weapon = WEAPONS.find((candidate) => candidate.id === id);
  if (!weapon) {
    throw new Error(`Unknown weapon "${id}"`);
  }
  return weapon;
}
