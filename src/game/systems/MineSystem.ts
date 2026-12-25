import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
import type { Terrain } from '../core/Terrain';
import {
  MAX_MINES,
  MINE_ARM_TIME,
  MINE_LIFETIME,
  MINE_SPACING,
  MINE_TRIGGER_DISTANCE,
} from '../data/weapons';
import type { MineWeapon } from '../data/weapons';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import { ToonInstances } from '../entities/ToonInstances';
import type { CombatSystem } from './CombatSystem';
import type { SpatialHash } from './SpatialHash';

const MAX_DT = 1 / 30;
/** Blinks of an armed mine. */
const BLINK_SPEED = 9; // Radians per second.
/** Beyond white, which makes the whole mine light up. */
const BLINK_COLOR = new THREE.Color(1.7, 1.35, 1.2);
const PLAIN_COLOR = new THREE.Color(1, 1, 1);
/** Turns from one mine of a drop to the next. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

type Mine = {
  readonly weapon: MineWeapon;
  readonly position: THREE.Vector3;
  readonly yaw: number;
  readonly damage: number;
  /** Factor on its size, and on that of its explosion. */
  readonly scale: number;
  age: number; // Seconds.
};

/** The mines that the player has dropped. */
export class MineSystem {
  private readonly player: Player;
  private readonly enemyHash: SpatialHash<Enemy>;
  private readonly combat: CombatSystem;
  private readonly events: EventBus<GameEvents>;
  private readonly terrain: Terrain;
  private readonly instances: ToonInstances;
  private readonly mines: Mine[] = [];
  private readonly matrix = new THREE.Matrix4();
  private readonly scale = new THREE.Vector3();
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
    this.player = player;
    this.enemyHash = enemyHash;
    this.combat = combat;
    this.events = events;
    this.terrain = terrain;
    this.instances = new ToonInstances(assets, 'mine', MAX_MINES);
    scene.add(this.instances.root);
    events.on('stage:entered', () => {
      this.mines.length = 0;
    });
  }

  /** Around the feet of the player. */
  drop(weapon: MineWeapon): void {
    const { stats, position } = this.player;
    const count = stats.projectileCountOf(weapon);
    for (let i = 0; i < count; i++) {
      const [oldest] = this.mines;
      if (oldest && this.mines.length >= MAX_MINES) {
        this.blowUp(oldest);
      }
      const angle = this.player.heading + i * GOLDEN_ANGLE;
      const distance = MINE_SPACING * Math.sqrt(i);
      const x = position.x + Math.sin(angle) * distance;
      const z = position.z + Math.cos(angle) * distance;
      this.mines.push({
        weapon,
        position: new THREE.Vector3(x, this.terrain.getHeightAt(x, z), z),
        yaw: angle,
        damage: stats.damageOf(weapon),
        scale: stats.areaSize,
        age: 0,
      });
    }
    this.events.emit('mine:dropped', { weapon, position });
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    // Backwards, because exploding mines are removed during the loop.
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mine = this.mines[i];
      if (!mine) {
        continue;
      }
      mine.age += step;
      if (mine.age >= MINE_LIFETIME || (mine.age >= MINE_ARM_TIME && this.isTriggered(mine))) {
        this.blowUp(mine);
      }
    }
    this.draw();
  }

  dispose(): void {
    this.instances.dispose();
  }

  private isTriggered({ position }: Mine): boolean {
    const { x, z } = position;
    return this.enemyHash
      .query(x, z, MINE_TRIGGER_DISTANCE, this.neighbors)
      .some(
        (enemy) =>
          Math.hypot(enemy.position.x - x, enemy.position.z - z) <
          MINE_TRIGGER_DISTANCE + enemy.radius,
      );
  }

  private blowUp(mine: Mine): void {
    this.mines.splice(this.mines.indexOf(mine), 1);
    const { weapon, position, damage, scale } = mine;
    const { radius, damageMultiplier, shake } = weapon.explosion;
    this.events.emit('weapon:impact', { weapon, position, scale });
    this.events.emit('camera:shake', shake);
    this.combat.strikeAround(position, radius * scale, {
      weapon,
      damage: damage * damageMultiplier,
    });
  }

  private draw(): void {
    this.instances.clear();
    for (const { position, yaw, scale, age } of this.mines) {
      this.matrix
        .makeRotationY(yaw)
        .scale(this.scale.setScalar(scale))
        .setPosition(position);
      const isLit = age >= MINE_ARM_TIME && Math.sin(age * BLINK_SPEED) > 0.6;
      this.instances.add(this.matrix, isLit ? BLINK_COLOR : PLAIN_COLOR);
    }
    this.instances.commit();
  }
}
