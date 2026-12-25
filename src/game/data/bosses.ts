import { MUSHLING, SLIME, ZOMBIE } from './enemies';
import type { EnemyDefinition, EnemyShot } from './enemies';
import {
  FALLING_BOULDER,
  GROUND_SLAM,
  LIGHTNING_BOLT,
  ROOTS,
  SMALL_SLAM,
  SOUL_FIRE,
} from './hazards';
import type { HazardDefinition } from './hazards';

type AttackTiming = {
  /** Only used while the player is this close. Defaults to any distance. */
  readonly range?: number; // Units.
  /** How long the boss stands still before it takes effect. */
  readonly windup: number; // Seconds.
  /** Also begins a sandstorm, in biomes that have them. */
  readonly storm?: number; // Seconds.
};

/** What a boss does besides walking into the player. All damage is that of a boss without rage. */
export type BossAttack = AttackTiming &
  (
    | {
        /** Hits everyone around the boss, at the end of the windup. */
        readonly kind: 'slam';
        readonly hazard: HazardDefinition;
        readonly damage: number;
      }
    | {
        /** One blow after the other, close to where the player is at that moment. */
        readonly kind: 'strikes';
        readonly hazard: HazardDefinition;
        readonly damage: number;
        readonly count: number;
        readonly interval: number; // Seconds.
        /** From the circle until the blow. */
        readonly warning: number; // Seconds.
        /** How far they miss at most. Every third one is aimed exactly. */
        readonly scatter: number; // Units.
      }
    | {
        readonly kind: 'volley';
        readonly shot: EnemyShot;
        readonly bursts: number;
        readonly interval: number; // Seconds.
        /** Added to the direction with every burst, so that the gaps move. */
        readonly turn: number; // Radians.
      }
    | {
        /** Runs in the direction where the player was at the beginning. */
        readonly kind: 'charge';
        readonly damage: number;
        readonly speed: number; // Units per second.
        readonly distance: number; // Units.
      }
    | {
        readonly kind: 'summon';
        readonly enemy: EnemyDefinition;
        readonly count: number;
      }
  );

/** They use their attacks in turns. */
export type BossMoves = {
  readonly attacks: readonly [BossAttack, BossAttack, ...BossAttack[]];
  /** From the end of one to the next. */
  readonly pause: number; // Seconds.
};

export type BossDefinition = EnemyDefinition & { readonly moves: BossMoves };

/** The swing of a boss, whose blow lands in the middle. */
export const BOSS_ATTACK_DURATION = 1; // Seconds.
/** From its appearance until its first attack. */
export const BOSS_FIRST_PAUSE = 2.5; // Seconds.
/** How long it stands still afterwards, which is a good moment to hit back. */
export const BOSS_RECOVERY = 0.45; // Seconds.
/** Of its legs while it charges, on top of the speed of its walk. */
export const CHARGE_STRIDE = 2.6;

/** Every minute of a stage. */
export const BOSS: BossDefinition = {
  id: 'boss',
  model: 'boss',
  name: 'Kemik Kıran',
  hp: 100,
  speed: 1.5,
  damage: 15,
  contactDamageInterval: 1,
  color: 0xcc2222,
  size: 2.4,
  xp: 20,
  coins: 20,
  bossRank: 'mini',
  moves: {
    pause: 3.2,
    attacks: [
      { kind: 'charge', range: 16, windup: 0.9, damage: 14, speed: 13, distance: 12 },
      { kind: 'slam', range: 5.5, windup: 1.1, hazard: SMALL_SLAM, damage: 14 },
    ],
  },
};

/** Slow, but its blows reach far. */
export const GOLEM: BossDefinition = {
  id: 'golem',
  model: 'golem',
  name: 'Dev Golem',
  hp: 1500,
  speed: 1.2,
  damage: 20,
  contactDamageInterval: 1,
  color: 0x9aa39a,
  size: 3.3,
  xp: 60,
  coins: 60,
  bossRank: 'stage',
  moves: {
    pause: 2.4,
    attacks: [
      { kind: 'slam', range: 11, windup: 1.4, hazard: GROUND_SLAM, damage: 24 },
      {
        kind: 'strikes',
        windup: 0.6,
        hazard: FALLING_BOULDER,
        damage: 18,
        count: 9,
        interval: 0.2,
        warning: 1.3,
        scatter: 6,
      },
    ],
  },
};

/** Throws bones from afar, and storms ahead with his sword. */
export const SKELETON_KING: BossDefinition = {
  id: 'skeleton-king',
  model: 'skeletonKing',
  name: 'Kral İskelet',
  hp: 1800,
  speed: 2.1,
  damage: 18,
  contactDamageInterval: 1,
  color: 0xe8c25a,
  size: 2.9,
  xp: 60,
  coins: 60,
  bossRank: 'stage',
  moves: {
    pause: 2.2,
    attacks: [
      {
        kind: 'volley',
        windup: 0.8,
        shot: { projectileDamage: 7, projectileSpeed: 9, count: 9, spread: 1.5 },
        bursts: 3,
        interval: 0.5,
        turn: 0.08,
      },
      { kind: 'charge', range: 18, windup: 0.85, damage: 22, speed: 15, distance: 15 },
      { kind: 'summon', windup: 1, enemy: SLIME, count: 6 },
    ],
  },
};

/** Floats out of reach, and has the weather on her side. */
export const STORM_WITCH: BossDefinition = {
  id: 'storm-witch',
  model: 'stormWitch',
  name: 'Fırtına Cadısı',
  hp: 1200,
  speed: 2.6,
  damage: 14,
  contactDamageInterval: 1,
  color: 0x8fd0ff,
  size: 2.3,
  xp: 60,
  coins: 60,
  bossRank: 'stage',
  flightHeight: 0.5,
  ranged: {
    attackRange: 9,
    attackCooldown: 2.4,
    projectileDamage: 6,
    projectileSpeed: 8,
    count: 3,
    spread: 0.5,
  },
  moves: {
    pause: 3,
    attacks: [
      {
        kind: 'strikes',
        windup: 0.6,
        hazard: LIGHTNING_BOLT,
        damage: 16,
        count: 10,
        interval: 0.24,
        warning: 0.95,
        scatter: 4,
      },
      {
        kind: 'volley',
        windup: 1.1,
        storm: 6,
        shot: { projectileDamage: 6, projectileSpeed: 6.5, count: 10, spread: Math.PI * 2 },
        bursts: 6,
        interval: 0.55,
        turn: 0.27,
      },
    ],
  },
};

/** What was inside of the suspicious bush. */
export const BUSH_BEAST: BossDefinition = {
  id: 'bush-beast',
  model: 'bushBeast',
  name: 'Çalı Canavarı',
  hp: 420,
  speed: 2.4,
  damage: 16,
  contactDamageInterval: 1,
  color: 0x5fa33c,
  size: 2.7,
  xp: 50,
  coins: 60,
  bossRank: 'hidden',
  moves: {
    pause: 2.4,
    attacks: [
      {
        kind: 'strikes',
        windup: 0.5,
        hazard: ROOTS,
        damage: 13,
        count: 6,
        interval: 0.3,
        warning: 1,
        scatter: 2.5,
      },
      {
        kind: 'volley',
        windup: 0.7,
        shot: { projectileDamage: 5, projectileSpeed: 7, count: 14, spread: Math.PI * 2 },
        bursts: 2,
        interval: 0.6,
        turn: 0.22,
      },
      { kind: 'summon', windup: 0.9, enemy: MUSHLING, count: 4 },
    ],
  },
};

/** Guards the crypt. */
export const GRAVE_LORD: BossDefinition = {
  id: 'grave-lord',
  model: 'graveLord',
  name: 'Mezar Lordu',
  hp: 620,
  speed: 2.2,
  damage: 20,
  contactDamageInterval: 1,
  color: 0x6a7cff,
  size: 2.8,
  xp: 80,
  coins: 90,
  bossRank: 'hidden',
  moves: {
    pause: 2.2,
    attacks: [
      {
        kind: 'strikes',
        windup: 0.6,
        hazard: SOUL_FIRE,
        damage: 15,
        count: 8,
        interval: 0.22,
        warning: 1.05,
        scatter: 4,
      },
      { kind: 'slam', range: 6, windup: 1.1, hazard: SMALL_SLAM, damage: 18 },
      { kind: 'summon', windup: 1, enemy: ZOMBIE, count: 5 },
    ],
  },
};
