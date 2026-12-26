import type { EventBus } from '../core/EventBus';
import type { GroundPoint } from '../core/GroundPoint';
import { ARENA_SIZE } from '../data/arena';
import type { StageDefinition } from '../data/biomes';
import {
  ELITE_CHANCE,
  ELITE_MULTIPLIERS,
  eliteOf,
  MAX_ELITES,
  PACK_SPACING,
  ROOTED_REACH,
} from '../data/enemies';
import type { EnemyDefinition } from '../data/enemies';
import {
  BOSS_INTERVAL,
  bossAt,
  enemyAt,
  enemyHpMultiplierAt,
  LEFT_BEHIND_DISTANCE,
  SPAWN_DISTANCE,
  STAGE_BOSS_TIME,
  WAVE_DURATION,
  waveAt,
} from '../data/waves';
import { Enemy } from '../entities/Enemy';
import type { EnemyStrength } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import { SpatialHash } from './SpatialHash';

const MAX_DT = 1 / 30;
/** Turns from one member of a pack to the next, which never line up that way. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Owns the living enemies and the pool they are recycled through. */
export class SpawnSystem {
  /** The living enemies by their place. Whoever moves an enemy also updates it here. */
  readonly enemyHash = new SpatialHash<Enemy>();

  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly active: Enemy[] = [];
  private readonly pool: Enemy[] = [];
  private stage: StageDefinition;
  /** Seconds since the beginning of the stage. */
  private elapsed = 0;
  private timeSinceSpawn = 0;
  private waveIndex = 0;
  private wave = waveAt(0);
  private miniBoss: Enemy | null = null;
  private nextBossNumber = 1;
  private stageBoss: Enemy | null = null;
  private hasStageBossCome = false;
  private isOver = false;

  constructor(player: Player, events: EventBus<GameEvents>, stage: StageDefinition) {
    this.player = player;
    this.events = events;
    this.stage = stage;
    events.on('enemy:died', (enemy) => this.despawn(enemy));
    events.on('stage:entered', this.enterStage);
  }

  /** Live list: it changes as enemies spawn and despawn. */
  get enemies(): readonly Enemy[] {
    return this.active;
  }

  /** Seconds until the boss of the stage comes; 0 from then on. */
  get bossTimeLeft(): number {
    return this.hasStageBossCome ? 0 : Math.max(0, STAGE_BOSS_TIME - this.elapsed);
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    for (const enemy of this.active) {
      enemy.update(clampedDt);
    }
    if (this.player.isDead || this.isOver) {
      return;
    }
    this.elapsed += clampedDt;
    this.advanceWave();
    this.spawnStageBoss();
    this.spawnMiniBoss();

    this.timeSinceSpawn += clampedDt;
    const { spawnInterval, maxEnemies } = this.wave;
    if (this.timeSinceSpawn < spawnInterval) {
      return;
    }
    const isFull = this.active.length >= maxEnemies;
    const straggler = isFull ? this.findStraggler() : null;
    if (isFull && !straggler) {
      // Stay ready, without banking the wait as a burst of spawns.
      this.timeSinceSpawn = spawnInterval;
      return;
    }
    this.timeSinceSpawn -= spawnInterval;
    if (straggler) {
      // Instead of a new one, or those left behind would keep the limit used up for good. At the
      // pace of the wave, or a whole crowd could appear around the player at once.
      this.placeNearPlayer(straggler);
    } else {
      this.spawnRegular();
    }
  }

  /** Removes an enemy from the list, and keeps it for reuse. */
  despawn(enemy: Enemy): void {
    const index = this.active.indexOf(enemy);
    if (index === -1) {
      return;
    }
    this.active.splice(index, 1);
    this.enemyHash.remove(enemy);
    if (enemy === this.miniBoss) {
      this.miniBoss = null;
    }
    if (enemy === this.stageBoss) {
      this.stageBoss = null;
    }
    this.pool.push(enemy);
  }

  /** Adds an enemy that no wave has brought, as strong as the others at the moment. */
  summon(definition: EnemyDefinition, place: GroundPoint): Enemy {
    const enemy = this.spawn(definition, this.strengthNow());
    this.placeAt(enemy, place.x, place.z);
    if (enemy.isBoss) {
      this.events.emit('boss:spawned', enemy);
    }
    return enemy;
  }

  /** At the end of a run that is won: everyone falls, without a kill, and nobody comes anymore. */
  close(): void {
    this.isOver = true;
    // Backwards, because despawning removes entries during the loop.
    for (let i = this.active.length - 1; i >= 0; i--) {
      const enemy = this.active[i];
      if (enemy) {
        this.events.emit('enemy:spent', enemy);
        this.despawn(enemy);
      }
    }
  }

  private readonly enterStage = (stage: StageDefinition): void => {
    this.stage = stage;
    this.pool.push(...this.active);
    this.active.length = 0;
    this.enemyHash.clear();
    this.elapsed = 0;
    this.timeSinceSpawn = 0;
    this.miniBoss = null;
    this.nextBossNumber = 1;
    this.stageBoss = null;
    this.hasStageBossCome = false;
    this.advanceWave();
  };

  /** Seconds that count for the difficulty. */
  private get waveTime(): number {
    return this.elapsed + this.stage.headStart;
  }

  private advanceWave(): void {
    const index = Math.floor(this.waveTime / WAVE_DURATION);
    // Looked up once per wave, because endless waves are created on demand.
    if (index !== this.waveIndex) {
      this.waveIndex = index;
      this.wave = waveAt(index);
    }
  }

  private spawnStageBoss(): void {
    if (this.stageBoss) {
      // Without it there is no way out, so it must not be lost somewhere in the arena.
      this.bringBack(this.stageBoss);
      return;
    }
    if (this.hasStageBossCome || this.elapsed < STAGE_BOSS_TIME) {
      return;
    }
    this.hasStageBossCome = true;
    // It takes the turn of a mini boss.
    this.nextBossNumber++;
    this.stageBoss = this.spawnBoss(this.stage.boss, 1);
  }

  private spawnMiniBoss(): void {
    if (this.elapsed < this.nextBossNumber * BOSS_INTERVAL) {
      return;
    }
    if (this.miniBoss) {
      // The next one waits for its death.
      this.bringBack(this.miniBoss);
      return;
    }
    const { headStart, enemyHp } = this.stage;
    const number = this.nextBossNumber + Math.floor(headStart / BOSS_INTERVAL);
    this.miniBoss = this.spawnBoss(bossAt(number), enemyHp);
    this.nextBossNumber++;
  }

  private spawnBoss(definition: EnemyDefinition, hp: number): Enemy {
    const boss = this.spawn(definition, { xpBonus: 0, hp, damage: this.stage.enemyDamage });
    this.events.emit('boss:spawned', boss);
    return boss;
  }

  private bringBack(boss: Enemy): void {
    if (this.distanceToPlayer(boss) > LEFT_BEHIND_DISTANCE) {
      this.placeNearPlayer(boss);
    }
  }

  private spawnRegular(): void {
    const definition = this.pickRegular();
    if (!definition) {
      return;
    }
    const strength = this.strengthNow();
    if (Math.random() < ELITE_CHANCE && this.countElites() < MAX_ELITES) {
      const elite = this.spawn(eliteOf(definition), {
        ...strength,
        // The bonus grows too, or elites would be worth less and less compared to the others.
        xpBonus: strength.xpBonus * ELITE_MULTIPLIERS.xp,
      });
      this.events.emit('elite:spawned', elite);
      return;
    }
    const { position } = this.spawn(definition, strength);
    const { x, z } = position;
    for (let i = 1; i < (definition.packSize ?? 1); i++) {
      const distance = PACK_SPACING * Math.sqrt(i);
      this.placeAt(
        this.spawn(definition, strength),
        x + Math.sin(i * GOLDEN_ANGLE) * distance,
        z + Math.cos(i * GOLDEN_ANGLE) * distance,
      );
    }
  }

  /** Null if instead of a new enemy, one that had become useless came closer. */
  private pickRegular(): EnemyDefinition | null {
    const { enemyMixes } = this.stage.biome;
    const definition = enemyAt(enemyMixes, this.waveTime, Math.random());
    const { maxAlive = Infinity } = definition;
    let count = 0;
    let farthest: Enemy | null = null;
    let farthestDistance = ROOTED_REACH;
    for (const enemy of maxAlive < Infinity ? this.active : []) {
      if (enemy.definition !== definition) {
        continue;
      }
      count++;
      const distance = this.distanceToPlayer(enemy);
      if (distance > farthestDistance) {
        farthest = enemy;
        farthestDistance = distance;
      }
    }
    if (count < maxAlive) {
      return definition;
    }
    if (farthest) {
      this.placeNearPlayer(farthest);
      return null;
    }
    return enemyMixes[0].shares[0][0];
  }

  private strengthNow(): EnemyStrength {
    return {
      xpBonus: this.wave.xpBonus,
      hp: this.stage.enemyHp * enemyHpMultiplierAt(this.waveTime),
      damage: this.stage.enemyDamage,
    };
  }

  private countElites(): number {
    let count = 0;
    for (const enemy of this.active) {
      if (enemy.isElite) {
        count++;
      }
    }
    return count;
  }

  /** The regular enemy that is the farthest behind, or null if all of them are close enough. */
  private findStraggler(): Enemy | null {
    let farthest: Enemy | null = null;
    let farthestDistance = LEFT_BEHIND_DISTANCE;
    for (const enemy of this.active) {
      const distance = this.distanceToPlayer(enemy);
      if (distance > farthestDistance && !enemy.isBoss) {
        farthest = enemy;
        farthestDistance = distance;
      }
    }
    return farthest;
  }

  /** On the ground plane. */
  private distanceToPlayer({ position }: Enemy): number {
    const { x, z } = this.player.position;
    return Math.hypot(position.x - x, position.z - z);
  }

  private spawn(definition: EnemyDefinition, strength: EnemyStrength): Enemy {
    const enemy = this.pool.pop() ?? new Enemy(definition, this.events);
    enemy.reset(definition, strength);
    this.active.push(enemy);
    this.placeNearPlayer(enemy);
    return enemy;
  }

  /** In a random direction. */
  private placeNearPlayer(enemy: Enemy): void {
    const angle = Math.random() * Math.PI * 2;
    const limit = ARENA_SIZE / 2 - enemy.radius;
    this.placeAt(
      enemy,
      offsetInside(this.player.position.x, Math.cos(angle), limit),
      offsetInside(this.player.position.z, Math.sin(angle), limit),
    );
  }

  /** BoundarySystem moves it out of props and onto the ground. */
  private placeAt(enemy: Enemy, x: number, z: number): void {
    enemy.position.x = x;
    enemy.position.z = z;
    enemy.velocity.set(0, 0, 0);
    this.enemyHash.place(enemy, x, z, enemy.radius);
  }
}

/**
 * One coordinate of a spawn position. Mirrored if it would be outside the arena: moving it to
 * the edge instead could put the enemy right next to a player who stands there.
 */
function offsetInside(center: number, direction: number, limit: number): number {
  const position = center + direction * SPAWN_DISTANCE;
  return Math.abs(position) <= limit ? position : center - direction * SPAWN_DISTANCE;
}
