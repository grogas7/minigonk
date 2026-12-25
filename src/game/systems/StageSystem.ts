import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { StageDefinition, Stages } from '../data/biomes';
import { PORTAL_SPARK_INTERVAL } from '../data/effects';
import type { Arena } from '../entities/Arena';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents, StageStatus } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import { Portal } from '../entities/Portal';
import type { SpawnSystem } from './SpawnSystem';

const MAX_DT = 1 / 30;
/** Between the player and a portal that opens, so that nobody is drawn in by surprise. */
const PORTAL_DISTANCE = 6; // Units.
/** Free space that it needs. */
const PORTAL_RADIUS = 2.4; // Units.

/**
 * Leads through the stages of a run: a portal opens once the boss of a stage is dead, and the run
 * is won with the last one.
 */
export class StageSystem implements StageStatus {
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly arena: Arena;
  private readonly spawnSystem: SpawnSystem;
  private readonly later: StageDefinition[];
  private current: StageDefinition;
  private readonly portal = new Portal();
  private sparkCooldown = 0;
  private readonly sparkPosition = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    player: Player,
    events: EventBus<GameEvents>,
    arena: Arena,
    spawnSystem: SpawnSystem,
    [first, ...later]: Stages,
  ) {
    this.player = player;
    this.events = events;
    this.arena = arena;
    this.spawnSystem = spawnSystem;
    this.current = first;
    this.later = later;
    scene.add(this.portal.root);
    events.on('enemy:died', this.endStage);
  }

  get stage(): StageDefinition {
    return this.current;
  }

  get bossTimeLeft(): number {
    return this.spawnSystem.bossTimeLeft;
  }

  get isPortalOpen(): boolean {
    return this.portal.isOpen;
  }

  update(dt: number): void {
    if (!this.portal.isOpen) {
      return;
    }
    const step = Math.min(dt, MAX_DT);
    this.portal.update(step);
    this.sparkCooldown -= step;
    if (this.sparkCooldown <= 0) {
      // Assigned, or slow frames would bank particles for later.
      this.sparkCooldown = PORTAL_SPARK_INTERVAL;
      this.portal.pickRimPoint(this.sparkPosition);
      this.events.emit('portal:sparked', { position: this.sparkPosition });
    }
    const [next] = this.later;
    if (next && this.portal.isEnteredAt(this.player.position)) {
      this.portal.close();
      this.events.emit('portal:entered', next);
    }
  }

  /** Begins the next stage, once the arena has changed. */
  advance(): void {
    const next = this.later.shift();
    if (next) {
      this.current = next;
      this.events.emit('stage:entered', next);
    }
  }

  dispose(): void {
    this.portal.dispose();
  }

  private readonly endStage = ({ definition, position }: Enemy): void => {
    // A shot in flight can still kill the boss after the death of the player.
    if (definition.bossRank !== 'stage' || this.player.isDead) {
      return;
    }
    if (this.current.isLast) {
      this.events.emit('run:won', this.current);
      return;
    }
    const { x, z } = this.arena.findFreeSpot(position, PORTAL_RADIUS, (spot) => {
      const player = this.player.position;
      return Math.hypot(spot.x - player.x, spot.z - player.z) >= PORTAL_DISTANCE;
    });
    this.portal.open(x, z, this.player.position, this.arena.terrain);
    this.events.emit('portal:opened', { position: this.portal.position });
  };
}
