import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
import type { GroundPoint } from '../core/GroundPoint';
import type { Terrain } from '../core/Terrain';
import {
  BOLT_HEIGHT,
  BOULDER_FALL,
  HAZARD_LOOK,
  HAZARD_REACH,
  MAX_HAZARDS,
} from '../data/hazards';
import type { HazardDefinition } from '../data/hazards';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import { GroundDiscs } from '../entities/GroundDiscs';
import { LightningArcs } from '../entities/LightningArcs';
import type { Player } from '../entities/Player';
import { ToonInstances } from '../entities/ToonInstances';
import type { CombatSystem } from './CombatSystem';

const MAX_DT = 1 / 30;
/** Of a boulder, relative to the circle that it falls into. */
const BOULDER_SIZE = 0.62;
/** Several bolts at once look like a thick one. */
const BOLTS = 3;
const NO_TINT = new THREE.Color(0xffffff);

export type Blow = {
  readonly damage: number;
  /** From the warning until it lands. */
  readonly delay: number; // Seconds.
  /** To the enemies within the circle. Defaults to 0. */
  readonly enemyDamage?: number;
  /** With its death, the blow does not come anymore. */
  readonly source?: Enemy;
};

type Hazard = Blow & {
  readonly definition: HazardDefinition;
  /** On the ground. */
  readonly position: THREE.Vector3;
  readonly spin: number;
  timeLeft: number; // Seconds.
};

/**
 * Blows that hit a place on the ground after a warning: those of the bosses, and the enemies that
 * blow up when they die.
 */
export class HazardSystem {
  private readonly player: Player;
  private readonly combat: CombatSystem;
  private readonly events: EventBus<GameEvents>;
  private readonly terrain: Terrain;
  private readonly hazards: Hazard[] = [];
  private readonly discs: GroundDiscs;
  private readonly boulders: ToonInstances;
  private readonly bolts = new LightningArcs();
  /** Reused for every circle. */
  private readonly look = { ...HAZARD_LOOK, fill: 0 };
  private readonly matrix = new THREE.Matrix4();
  private readonly rotation = new THREE.Euler();
  private readonly scale = new THREE.Vector3();
  private readonly sky = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    assets: AssetLoader,
    player: Player,
    combat: CombatSystem,
    events: EventBus<GameEvents>,
    terrain: Terrain,
  ) {
    this.player = player;
    this.combat = combat;
    this.events = events;
    this.terrain = terrain;
    this.discs = new GroundDiscs(terrain, MAX_HAZARDS);
    this.boulders = new ToonInstances(assets, 'boulder', MAX_HAZARDS);
    scene.add(this.discs.mesh, this.boulders.root, this.bolts.mesh);
    events.on('enemy:died', this.release);
    events.on('enemy:spent', this.blowUp);
    for (const type of ['stage:entered', 'player:died', 'run:won'] as const) {
      events.on(type, this.clear);
    }
  }

  /** Warns of a blow. */
  add(definition: HazardDefinition, { x, z }: GroundPoint, blow: Blow): void {
    if (this.hazards.length < MAX_HAZARDS) {
      this.hazards.push({
        ...blow,
        definition,
        position: new THREE.Vector3(x, this.terrain.getHeightAt(x, z), z),
        spin: Math.random() * Math.PI * 2,
        timeLeft: blow.delay,
      });
    }
  }

  /** Shows a circle in this frame that nothing comes of by itself, for what moves. */
  mark(place: GroundPoint, radius: number, fill: number): void {
    this.look.fill = fill;
    this.discs.add(place, radius, this.look);
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    // Backwards, because those that have landed are removed during the loop.
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hazard = this.hazards[i];
      if (!hazard) {
        continue;
      }
      hazard.timeLeft -= step;
      if (hazard.timeLeft <= 0) {
        this.hazards.splice(i, 1);
        this.land(hazard);
      }
    }
    this.draw();
    this.bolts.update(step);
  }

  dispose(): void {
    this.discs.dispose();
    this.boulders.dispose();
    this.bolts.dispose();
  }

  private readonly clear = (): void => {
    this.hazards.length = 0;
    this.draw();
    this.bolts.clear();
  };

  /** The blows of a dead boss do not come anymore, but some enemies only strike in death. */
  private readonly release = (enemy: Enemy): void => {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      if (this.hazards[i]?.source === enemy) {
        this.hazards.splice(i, 1);
      }
    }
    const { definition, position, damageMultiplier } = enemy;
    if (definition.deathBlast) {
      const { hazard, delay, damage, enemyDamage } = definition.deathBlast;
      this.add(hazard, position, { damage: damage * damageMultiplier, delay, enemyDamage });
    }
  };

  /** At the player, whom it has already hit. */
  private readonly blowUp = ({ definition: { deathBlast }, position }: Enemy): void => {
    if (deathBlast) {
      this.show(deathBlast.hazard, position);
    }
  };

  private land({ definition, position, damage, enemyDamage = 0 }: Hazard): void {
    this.show(definition, position);
    if (definition.falls === 'lightning') {
      for (let i = 0; i < BOLTS; i++) {
        this.sky.copy(position);
        this.sky.x += THREE.MathUtils.randFloatSpread(3);
        this.sky.y += BOLT_HEIGHT;
        this.sky.z += THREE.MathUtils.randFloatSpread(3);
        this.bolts.add(this.sky, position, definition.color);
      }
    }
    if (enemyDamage > 0) {
      this.combat.forEachWithin(position, definition.radius, (enemy) => {
        enemy.lastWeapon = null;
        enemy.takeDamage(enemyDamage);
      });
    }
    if (this.reachesPlayer(definition, position)) {
      this.player.takeDamage(damage);
    }
  }

  private show(
    { effect, color, sound, shake }: HazardDefinition,
    position: Readonly<THREE.Vector3>,
  ): void {
    this.events.emit('blast:caused', { effect, color, sound, position });
    if (shake) {
      this.events.emit('camera:shake', shake);
    }
  }

  private reachesPlayer(
    { radius, isShock = false }: HazardDefinition,
    { x, y, z }: Readonly<THREE.Vector3>,
  ): boolean {
    const { position, groundLevel, isGrounded } = this.player;
    const distance = Math.hypot(position.x - x, position.z - z);
    // A blow goes up and down the hills, but not a cliff.
    const reach = HAZARD_REACH.height + distance * HAZARD_REACH.slope;
    return distance < radius && Math.abs(groundLevel - y) < reach && (isGrounded || !isShock);
  }

  private draw(): void {
    this.boulders.clear();
    for (const { definition, position, spin, delay, timeLeft } of this.hazards) {
      const { radius, falls } = definition;
      this.look.fill = 1 - timeLeft / delay;
      this.discs.add(position, radius, this.look);
      if (falls === 'boulder' && timeLeft < BOULDER_FALL.duration) {
        const size = radius * BOULDER_SIZE * 2;
        this.matrix
          .makeRotationFromEuler(this.rotation.set(spin + timeLeft * 5, spin, 0))
          .scale(this.scale.setScalar(size))
          .setPosition(position.x, position.y + timeLeft * BOULDER_FALL.speed, position.z);
        this.boulders.add(this.matrix, NO_TINT);
      }
    }
    this.boulders.commit();
    this.discs.commit();
    // For whoever marks something before the next update.
    this.discs.clear();
  }
}
