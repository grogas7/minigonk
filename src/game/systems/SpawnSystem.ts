import type { EventBus } from '../core/EventBus';
import { ARENA_SIZE } from '../data/arena';
import { ELITE_CHANCE, ELITE_MULTIPLIERS, eliteOf, MAX_ELITES } from '../data/enemies';
import type { EnemyDefinition } from '../data/enemies';
import {
  BOSS_INTERVAL,
  bossAt,
  enemyAt,
  enemyHpMultiplierAt,
  SPAWN_DISTANCE,
  WAVE_DURATION,
  waveAt,
} from '../data/waves';
import { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

/** Owns the living enemies and the pool they are recycled through. */
export class SpawnSystem {
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly active: Enemy[] = [];
  private readonly pool: Enemy[] = [];
  private elapsed = 0;
  private timeSinceSpawn = 0;
  private waveIndex = 0;
  private wave = waveAt(0);
  private boss: Enemy | null = null;
  private nextBossNumber = 1;

  constructor(player: Player, events: EventBus<GameEvents>) {
    this.player = player;
    this.events = events;
    events.on('enemy:died', (enemy) => this.despawn(enemy));
  }

  /** Live list: it changes as enemies spawn and despawn. */
  get enemies(): readonly Enemy[] {
    return this.active;
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    for (const enemy of this.active) {
      enemy.update(clampedDt);
    }
    this.elapsed += clampedDt;
    this.advanceWave();
    this.spawnDueBoss();

    this.timeSinceSpawn += clampedDt;
    const { spawnInterval, maxEnemies } = this.wave;
    if (this.timeSinceSpawn < spawnInterval) {
      return;
    }
    if (this.active.length >= maxEnemies) {
      // Stay ready, without banking the wait as a burst of spawns.
      this.timeSinceSpawn = spawnInterval;
      return;
    }
    this.timeSinceSpawn -= spawnInterval;
    this.spawnRegular();
  }

  /** Removes an enemy from the list, and keeps it for reuse. */
  despawn(enemy: Enemy): void {
    const index = this.active.indexOf(enemy);
    if (index === -1) {
      return;
    }
    this.active.splice(index, 1);
    if (enemy === this.boss) {
      this.boss = null;
    }
    this.pool.push(enemy);
  }

  private advanceWave(): void {
    const index = Math.floor(this.elapsed / WAVE_DURATION);
    // Looked up once per wave, because endless waves are created on demand.
    if (index !== this.waveIndex) {
      this.waveIndex = index;
      this.wave = waveAt(index);
    }
  }

  private spawnDueBoss(): void {
    if (this.boss || this.elapsed < this.nextBossNumber * BOSS_INTERVAL) {
      return;
    }
    this.boss = this.spawn(bossAt(this.nextBossNumber));
    this.nextBossNumber++;
    this.events.emit('boss:spawned', this.boss);
  }

  private spawnRegular(): void {
    const definition = enemyAt(this.elapsed, Math.random());
    const { xpBonus } = this.wave;
    const hpMultiplier = enemyHpMultiplierAt(this.elapsed);
    if (Math.random() >= ELITE_CHANCE || this.countElites() >= MAX_ELITES) {
      this.spawn(definition, xpBonus, hpMultiplier);
      return;
    }
    // The bonus grows too, or elites would be worth less and less compared to the others.
    const elite = this.spawn(
      eliteOf(definition),
      xpBonus * ELITE_MULTIPLIERS.xp,
      hpMultiplier,
    );
    this.events.emit('elite:spawned', elite);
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

  private spawn(definition: EnemyDefinition, xpBonus = 0, hpMultiplier = 1): Enemy {
    const enemy = this.pool.pop() ?? new Enemy(definition, this.events);
    enemy.reset(definition, xpBonus, hpMultiplier);

    const angle = Math.random() * Math.PI * 2;
    const limit = ARENA_SIZE / 2 - enemy.radius;
    enemy.position.x = offsetInside(this.player.position.x, Math.cos(angle), limit);
    enemy.position.z = offsetInside(this.player.position.z, Math.sin(angle), limit);

    this.active.push(enemy);
    return enemy;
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
