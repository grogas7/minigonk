import type * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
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
  private readonly scene: THREE.Scene;
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly assets: AssetLoader;
  private readonly active: Enemy[] = [];
  /** By definition id, because an enemy keeps the model of its type. */
  private readonly pools = new Map<string, Enemy[]>();
  private elapsed = 0;
  private timeSinceSpawn = 0;
  private waveIndex = 0;
  private wave = waveAt(0);
  private boss: Enemy | null = null;
  private nextBossNumber = 1;

  constructor(
    scene: THREE.Scene,
    player: Player,
    events: EventBus<GameEvents>,
    assets: AssetLoader,
  ) {
    this.scene = scene;
    this.player = player;
    this.events = events;
    this.assets = assets;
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
    const { xpBonus, spawnInterval, maxEnemies } = this.wave;
    if (this.timeSinceSpawn < spawnInterval) {
      return;
    }
    if (this.active.length >= maxEnemies) {
      // Stay ready, without banking the wait as a burst of spawns.
      this.timeSinceSpawn = spawnInterval;
      return;
    }
    this.timeSinceSpawn -= spawnInterval;
    this.spawn(
      enemyAt(this.elapsed, Math.random()),
      xpBonus,
      enemyHpMultiplierAt(this.elapsed),
    );
  }

  /** Removes an enemy from the scene and the list, and keeps it for reuse. */
  despawn(enemy: Enemy): void {
    const index = this.active.indexOf(enemy);
    if (index === -1) {
      return;
    }
    this.active.splice(index, 1);
    if (enemy === this.boss) {
      this.boss = null;
    }
    this.scene.remove(enemy.mesh);
    this.poolOf(enemy.definition).push(enemy);
  }

  dispose(): void {
    for (const enemy of [...this.active, ...[...this.pools.values()].flat()]) {
      enemy.dispose();
    }
  }

  private poolOf({ id }: EnemyDefinition): Enemy[] {
    let pool = this.pools.get(id);
    if (!pool) {
      pool = [];
      this.pools.set(id, pool);
    }
    return pool;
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

  private spawn(definition: EnemyDefinition, xpBonus = 0, hpMultiplier = 1): Enemy {
    const enemy =
      this.poolOf(definition).pop() ?? new Enemy(definition, this.events, this.assets);
    enemy.reset(definition, xpBonus, hpMultiplier);

    const angle = Math.random() * Math.PI * 2;
    enemy.position.x = this.player.position.x + Math.cos(angle) * SPAWN_DISTANCE;
    enemy.position.z = this.player.position.z + Math.sin(angle) * SPAWN_DISTANCE;

    this.active.push(enemy);
    this.scene.add(enemy.mesh);
    return enemy;
  }
}
