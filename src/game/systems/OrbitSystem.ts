import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
import type { Terrain } from '../core/Terrain';
import type { ModelId } from '../data/models';
import type { OrbitWeapon } from '../data/weapons';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { CombatSystem } from './CombatSystem';
import type { SpatialHash } from './SpatialHash';

const MAX_DT = 1 / 30;
/** Of a whirl around itself. */
const SPIN_SPEED = 13; // Radians per second.
/** The model is as wide as a hit area with this radius. */
const MODEL_RADIUS = 0.85; // Units.
/** They follow the ground, but stay at most this far below the feet of the player. */
const MAX_DROP = 1; // Units.

/** Whirls that circle the player and hit everyone they touch. */
export class OrbitSystem {
  private readonly scene: THREE.Scene;
  private readonly assets: AssetLoader;
  private readonly player: Player;
  private readonly enemyHash: SpatialHash<Enemy>;
  private readonly combat: CombatSystem;
  private readonly events: EventBus<GameEvents>;
  private readonly terrain: Terrain;
  /** Seconds until each enemy can be hit again. */
  private readonly cooldowns = new Map<Enemy, number>();
  /** Kept for later when there are fewer of them. */
  private readonly whirls: THREE.Object3D[] = [];
  private whirlModel: ModelId | null = null;
  private angle = 0;
  private spin = 0;
  private readonly position = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  /** Reused by every search. */
  private readonly neighbors: Enemy[] = [];

  constructor(
    scene: THREE.Scene,
    assets: AssetLoader,
    player: Player,
    enemyHash: SpatialHash<Enemy>,
    combat: CombatSystem,
    events: EventBus<GameEvents>,
    terrain: Terrain,
  ) {
    this.scene = scene;
    this.assets = assets;
    this.player = player;
    this.enemyHash = enemyHash;
    this.combat = combat;
    this.events = events;
    this.terrain = terrain;
    // A pooled enemy can come back at any time.
    events.on('enemy:died', (enemy) => this.cooldowns.delete(enemy));
    events.on('stage:entered', () => this.cooldowns.clear());
  }

  update(dt: number): void {
    const { weapons, stats, isDead } = this.player;
    const weapon = weapons.find((candidate) => candidate.kind === 'orbit');
    const count = weapon && !isDead ? stats.projectileCountOf(weapon) : 0;
    this.whirls.forEach((whirl, index) => {
      whirl.visible = index < count;
    });
    if (!weapon || count === 0) {
      return;
    }
    if (weapon.whirl !== this.whirlModel) {
      this.whirlModel = weapon.whirl;
      this.dispose();
    }
    const step = Math.min(dt, MAX_DT);
    this.angle += weapon.orbitSpeed * step;
    this.spin += SPIN_SPEED * step;
    this.advanceCooldowns(step);
    for (let i = 0; i < count; i++) {
      this.moveWhirl(weapon, i, this.angle + (i / count) * Math.PI * 2);
    }
  }

  /** The models belong to the AssetLoader. */
  dispose(): void {
    for (const whirl of this.whirls) {
      whirl.removeFromParent();
    }
    this.whirls.length = 0;
  }

  private advanceCooldowns(dt: number): void {
    for (const [enemy, timeLeft] of this.cooldowns) {
      if (timeLeft > dt) {
        this.cooldowns.set(enemy, timeLeft - dt);
      } else {
        this.cooldowns.delete(enemy);
      }
    }
  }

  private moveWhirl(weapon: OrbitWeapon, index: number, angle: number): void {
    const { position: center, stats, groundLevel } = this.player;
    const distance = stats.rangeOf(weapon);
    const radius = weapon.radius * stats.areaSize;
    const x = center.x + Math.sin(angle) * distance;
    const z = center.z + Math.cos(angle) * distance;
    // Beside a cliff, they stay up there with the player instead of falling down.
    const ground = this.terrain.getHeightAt(x, z);
    this.position.set(x, Math.max(ground, groundLevel - MAX_DROP), z);
    this.direction.set(Math.cos(angle), 0, -Math.sin(angle));

    const whirl = this.whirlAt(index, weapon.whirl);
    if (whirl) {
      whirl.position.copy(this.position);
      whirl.rotation.y = this.spin + index;
      whirl.scale.setScalar(radius / MODEL_RADIUS);
    }

    for (const enemy of this.enemyHash.query(x, z, radius, this.neighbors)) {
      const gap = Math.hypot(enemy.position.x - x, enemy.position.z - z) - enemy.radius;
      if (gap < radius && !this.cooldowns.has(enemy)) {
        this.cooldowns.set(enemy, 1 / stats.fireRateOf(weapon));
        this.events.emit('weapon:impact', { weapon, position: enemy.position });
        this.combat.strike(enemy, {
          weapon,
          damage: stats.damageOf(weapon),
          direction: this.direction,
        });
      }
    }
  }

  private whirlAt(index: number, model: ModelId): THREE.Object3D | null {
    const existing = this.whirls[index];
    if (existing) {
      return existing;
    }
    const whirl = this.assets.get(model);
    if (whirl) {
      this.whirls.push(whirl);
      this.scene.add(whirl);
    }
    return whirl;
  }
}
