import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import {
  BOSS_ATTACK_DURATION,
  BOSS_FIRST_PAUSE,
  BOSS_RECOVERY,
  CHARGE_STRIDE,
} from '../data/bosses';
import type { BossAttack, BossMoves } from '../data/bosses';
import { ENEMY_ATTACK_DURATION } from '../data/enemies';
import type { BossRank } from '../data/enemies';
import type { Arena } from '../entities/Arena';
import type { Enemy } from '../entities/Enemy';
import type { BossStatus, GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { EnemyProjectileSystem } from './EnemyProjectileSystem';
import type { HazardSystem } from './HazardSystem';
import type { SpawnSystem } from './SpawnSystem';
import type { WeatherSystem } from './WeatherSystem';

const MAX_DT = 1 / 30;
/** Attacks along the ground make no sense if the player is farther above or below than this. */
const MELEE_HEIGHT = 3; // Units.
/** Every so many strikes, one is aimed exactly at the player. */
const EXACT_STRIKES = 3;
/** Circles that show the way of a charge lie this far apart, relative to the boss. */
const LANE_SPACING = 0.8;
/** Between a boss and those it calls. */
const SUMMON_DISTANCE = 3.5; // Units.
const SUMMON_CLEARANCE = 1; // Units.
/** Whose name and HP the player sees, if several bosses are alive. */
const RANKS: readonly BossRank[] = ['stage', 'hidden', 'mini'];

type AttackOf<Kind extends BossAttack['kind']> = Extract<BossAttack, { readonly kind: Kind }>;

type Fight = {
  readonly moves: BossMoves;
  /** Of the attack that is next, within the list. */
  turn: number;
  attack: BossAttack | null;
  /** Seconds since the attack began, or until the next one. */
  time: number;
  /** Strikes or volleys so far. */
  steps: number;
  hasSwung: boolean;
  /** Of a charge. */
  readonly direction: THREE.Vector3;
  hasHit: boolean;
};

/** What the bosses need for their attacks. */
export type BossServices = {
  readonly player: Player;
  readonly events: EventBus<GameEvents>;
  readonly arena: Arena;
  readonly hazards: HazardSystem;
  readonly projectiles: EnemyProjectileSystem;
  readonly spawns: SpawnSystem;
  readonly weather: WeatherSystem;
};

/** Lets the bosses use their attacks in turns. Between them, they are like any other enemy. */
export class BossSystem implements BossStatus {
  private readonly services: BossServices;
  private readonly fights = new Map<Enemy, Fight>();
  private readonly target = new THREE.Vector3();
  private readonly lanePoint = new THREE.Vector3();

  constructor(services: BossServices) {
    this.services = services;
    const { events } = services;
    events.on('boss:spawned', this.join);
    events.on('enemy:died', (enemy) => this.fights.delete(enemy));
    events.on('stage:entered', () => this.fights.clear());
  }

  get boss(): Enemy | null {
    for (const rank of RANKS) {
      for (const boss of this.fights.keys()) {
        if (boss.definition.bossRank === rank) {
          return boss;
        }
      }
    }
    return null;
  }

  update(dt: number): void {
    if (this.services.player.isDead) {
      return;
    }
    const step = Math.min(dt, MAX_DT);
    for (const [boss, fight] of this.fights) {
      // Whatever slows them down also makes their attacks slower.
      const ownStep = step * boss.pace;
      if (fight.attack) {
        fight.time += ownStep;
        this.perform(boss, fight, fight.attack, ownStep);
      } else {
        fight.time -= ownStep;
        if (fight.time <= 0) {
          this.begin(boss, fight);
        }
      }
    }
  }

  private readonly join = (boss: Enemy): void => {
    const { moves } = boss.definition;
    if (moves) {
      this.fights.set(boss, {
        moves,
        turn: 0,
        attack: null,
        time: BOSS_FIRST_PAUSE,
        steps: 0,
        hasSwung: false,
        direction: new THREE.Vector3(),
        hasHit: false,
      });
    }
  };

  /** The next attack that makes sense from here. Without one, the boss goes on walking. */
  private begin(boss: Enemy, fight: Fight): void {
    const { attacks } = fight.moves;
    for (let i = 0; i < attacks.length; i++) {
      const index = (fight.turn + i) % attacks.length;
      const attack = attacks[index];
      if (!attack || !this.isUseful(boss, attack)) {
        continue;
      }
      fight.turn = (index + 1) % attacks.length;
      fight.attack = attack;
      fight.time = 0;
      fight.steps = 0;
      fight.hasSwung = false;
      fight.hasHit = false;
      boss.isBusy = true;
      boss.isMoving = false;
      this.aim(boss, fight);
      if (attack.kind === 'slam') {
        const { hazard, damage, windup } = attack;
        this.services.hazards.add(hazard, boss.position, {
          damage: damage * boss.damageMultiplier,
          // Its circle does not know that the boss is slower.
          delay: windup / boss.pace,
          source: boss,
        });
      }
      if (attack.storm !== undefined) {
        this.services.weather.startStorm(attack.storm);
      }
      this.services.events.emit('boss:attacked', { attack, position: boss.position });
      return;
    }
  }

  private isUseful({ position, groundLevel }: Enemy, { kind, range }: BossAttack): boolean {
    const { player } = this.services;
    const distance = Math.hypot(player.position.x - position.x, player.position.z - position.z);
    const isMelee = kind === 'slam' || kind === 'charge';
    const isOutOfReach = Math.abs(player.groundLevel - groundLevel) > MELEE_HEIGHT;
    return distance <= (range ?? Infinity) && !(isMelee && isOutOfReach);
  }

  private aim(boss: Enemy, { direction }: Fight): void {
    const { position } = this.services.player;
    direction.subVectors(position, boss.position).setY(0);
    if (direction.lengthSq() === 0) {
      direction.set(Math.sin(boss.yaw), 0, Math.cos(boss.yaw));
    }
    direction.normalize();
    boss.face(direction.x, direction.z);
  }

  private perform(boss: Enemy, fight: Fight, attack: BossAttack, step: number): void {
    const { windup } = attack;
    if (!fight.hasSwung && fight.time >= windup - BOSS_ATTACK_DURATION / 2) {
      fight.hasSwung = true;
      boss.startAttack(BOSS_ATTACK_DURATION);
    }
    switch (attack.kind) {
      case 'slam':
        this.endAfter(boss, fight, windup + BOSS_RECOVERY);
        break;
      case 'strikes':
      case 'volley':
        this.repeat(boss, fight, attack);
        break;
      case 'charge':
        this.charge(boss, fight, attack, step);
        break;
      case 'summon':
        if (fight.steps === 0 && fight.time >= windup) {
          fight.steps = 1;
          this.summon(boss, attack);
        }
        this.endAfter(boss, fight, windup + BOSS_RECOVERY);
    }
  }

  private endAfter(boss: Enemy, fight: Fight, time: number): void {
    if (fight.time >= time) {
      fight.attack = null;
      fight.time = fight.moves.pause;
      boss.isBusy = false;
      boss.isMoving = true;
      boss.stride = 1;
    }
  }

  /** Attacks that consist of several blows, each of which is aimed anew. */
  private repeat(boss: Enemy, fight: Fight, attack: AttackOf<'strikes' | 'volley'>): void {
    const { windup, interval } = attack;
    const count = attack.kind === 'strikes' ? attack.count : attack.bursts;
    if (fight.steps < count && fight.time >= windup + fight.steps * interval) {
      this.aim(boss, fight);
      // Only seen: the blow itself comes at once.
      boss.startAttack(ENEMY_ATTACK_DURATION);
      if (attack.kind === 'strikes') {
        this.strike(boss, fight, attack);
      } else {
        this.shoot(boss, fight, attack);
      }
      fight.steps++;
    }
    this.endAfter(boss, fight, windup + (count - 1) * interval + BOSS_RECOVERY);
  }

  private strike(boss: Enemy, { steps }: Fight, attack: AttackOf<'strikes'>): void {
    const { hazard, damage, warning, scatter } = attack;
    const { position } = this.services.player;
    const angle = Math.random() * Math.PI * 2;
    const distance = steps % EXACT_STRIKES === 0 ? 0 : THREE.MathUtils.randFloat(0.4, 1) * scatter;
    const place = {
      x: position.x + Math.sin(angle) * distance,
      z: position.z + Math.cos(angle) * distance,
    };
    this.services.hazards.add(hazard, place, {
      damage: damage * boss.damageMultiplier,
      delay: warning,
      source: boss,
    });
  }

  private shoot(boss: Enemy, { steps }: Fight, { shot, turn }: AttackOf<'volley'>): void {
    const { position, groundLevel, radius } = this.services.player;
    this.target.set(position.x, groundLevel + radius, position.z);
    this.services.projectiles.spawn(shot, boss, this.target, steps * turn);
  }

  private charge(boss: Enemy, fight: Fight, attack: AttackOf<'charge'>, step: number): void {
    const { hazards } = this.services;
    const { windup, speed, distance } = attack;
    const { direction } = fight;
    const { position, radius } = boss;
    const spacing = radius * 2 * LANE_SPACING;
    const progress = Math.min(1, fight.time / windup);
    if (progress < 1) {
      for (let way = 0; way <= distance; way += spacing) {
        this.lanePoint.copy(position).addScaledVector(direction, way);
        hazards.mark(this.lanePoint, radius, progress);
      }
      return;
    }
    // Once the lane is behind it, the boss still has to stop.
    if (fight.time < windup + distance / speed) {
      boss.isMoving = true;
      boss.stride = CHARGE_STRIDE;
      position.addScaledVector(direction, speed * step);
      // Keeps going around props that are in the way.
      boss.goal.copy(position).addScaledVector(direction, distance);
      this.runInto(boss, fight, attack);
    } else {
      boss.isMoving = false;
      boss.stride = 1;
    }
    this.endAfter(boss, fight, windup + distance / speed + BOSS_RECOVERY);
  }

  /** The first contact is the blow of the charge, instead of one like any other. */
  private runInto(boss: Enemy, fight: Fight, { damage }: AttackOf<'charge'>): void {
    const { player } = this.services;
    const distance = Math.hypot(
      player.position.x - boss.position.x,
      player.position.z - boss.position.z,
    );
    if (
      !fight.hasHit &&
      distance < boss.radius + player.radius &&
      player.feet - boss.groundLevel < boss.definition.size
    ) {
      fight.hasHit = true;
      boss.contactCooldown = boss.definition.contactDamageInterval;
      player.takeDamage(damage * boss.damageMultiplier);
    }
  }

  private summon({ position, radius }: Enemy, { enemy, count }: AttackOf<'summon'>): void {
    const { spawns, arena } = this.services;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const place = {
        x: position.x + Math.sin(angle) * (radius + SUMMON_DISTANCE),
        z: position.z + Math.cos(angle) * (radius + SUMMON_DISTANCE),
      };
      spawns.summon(enemy, arena.findFreeSpot(place, SUMMON_CLEARANCE));
    }
  }
}
