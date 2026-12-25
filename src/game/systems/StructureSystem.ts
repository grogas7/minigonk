import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { StructurePlacement } from '../core/createLayout';
import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';
import { pickRandom } from '../core/pickRandom';
import { LANDMARK_SIZES } from '../data/arena';
import type { BuffDefinition } from '../data/buffs';
import { STRUCTURE_FILL_OPACITY, STRUCTURE_RING } from '../data/effects';
import type { EnemyDefinition } from '../data/enemies';
import { DISCOVERY_MARGIN, KEYS, STRUCTURES } from '../data/structures';
import type { KeyId, StructureContext, StructureDefinition } from '../data/structures';
import { FOUND_WEAPONS, weaponById } from '../data/weapons';
import type { Arena } from '../entities/Arena';
import type { GameEvents, Prompt, PromptStatus } from '../entities/GameEvents';
import { GroundDiscs } from '../entities/GroundDiscs';
import type { Player } from '../entities/Player';
import { StructureView } from '../entities/StructureView';
import type { BuffSystem } from './BuffSystem';
import type { ItemSystem } from './ItemSystem';
import type { SpawnSystem } from './SpawnSystem';
import type { StatsSystem } from './StatsSystem';
import type { WeatherSystem } from './WeatherSystem';

const MAX_DT = 1 / 30;
const MAX_DISCS = 16;
/** Label of the key that `Input.consumeInteract` stands for. */
const INTERACT_KEY = 'E';
/** Between a structure and those who come out of it. */
const SUMMON_DISTANCE = 4.5; // Units.
/** Free space that an enemy needs to appear. */
const SUMMON_CLEARANCE = 1.2; // Units.
/** How long the player reads why nothing has happened. */
const REFUSAL_DURATION = 2; // Seconds.

type Structure = {
  readonly definition: StructureDefinition;
  readonly position: THREE.Vector3;
  readonly view: StructureView;
  isDiscovered: boolean;
  /** Whether the player has already been told what is missing. */
  isLockedReported: boolean;
  usesLeft: number;
  cooldownLeft: number; // Seconds.
  /** Seconds that the player has spent inside since the last use. */
  timeInside: number;
  /** Seconds that the refusal is still shown. */
  refusalTimeLeft: number;
};

/** What the structures need to do something for the player. */
export type StructureServices = {
  readonly player: Player;
  readonly events: EventBus<GameEvents>;
  readonly input: Input;
  readonly buffs: BuffSystem;
  readonly items: ItemSystem;
  readonly spawns: SpawnSystem;
  readonly stats: StatsSystem;
  readonly weather: WeatherSystem;
};

/** The hidden places of the arena, and everything else in it that the player can use. */
export class StructureSystem implements StructureContext, PromptStatus {
  prompt: Prompt | null = null;

  private readonly scene: THREE.Scene;
  private readonly assets: AssetLoader;
  private readonly arena: Arena;
  private readonly services: StructureServices;
  private readonly discs: GroundDiscs;
  private structures: readonly Structure[] = [];
  /** The keys that the player carries. */
  private readonly keys = new Map<KeyId, number>();
  /** The structure whose effect is being applied. */
  private active: Structure | null = null;

  constructor(
    scene: THREE.Scene,
    assets: AssetLoader,
    arena: Arena,
    services: StructureServices,
  ) {
    this.scene = scene;
    this.assets = assets;
    this.arena = arena;
    this.services = services;
    this.discs = new GroundDiscs(arena.terrain, MAX_DISCS);
    scene.add(this.discs.mesh);
    this.enterStage();
    services.events.on('stage:entered', this.enterStage);
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    // Always consumed: a press somewhere else must not use anything later.
    const isPressed = this.services.input.consumeInteract();
    this.prompt = null;
    this.discs.clear();
    for (const structure of this.structures) {
      this.updateStructure(structure, step, isPressed);
    }
    this.discs.commit();
  }

  dispose(): void {
    this.discs.dispose();
    for (const { view } of this.structures) {
      view.dispose();
    }
  }

  gainBuff(buff: BuffDefinition): void {
    this.services.buffs.grant(buff);
  }

  heal(amount: number): boolean {
    const { player } = this.services;
    if (player.hp >= player.maxHp) {
      return false;
    }
    player.heal(amount);
    return true;
  }

  gainKey(key: KeyId): void {
    const count = (this.keys.get(key) ?? 0) + 1;
    this.keys.set(key, count);
    this.services.events.emit('key:gained', { key, count });
  }

  gainCoins(amount: number): void {
    this.services.stats.findCoins(amount);
  }

  summon(enemy: EnemyDefinition, count: number): void {
    const { player, spawns } = this.services;
    const center = this.active?.position ?? player.position;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const place = {
        x: center.x + Math.sin(angle) * SUMMON_DISTANCE,
        z: center.z + Math.cos(angle) * SUMMON_DISTANCE,
      };
      spawns.summon(enemy, this.arena.findFreeSpot(place, SUMMON_CLEARANCE));
    }
  }

  duplicateItem(): boolean {
    const { player, items } = this.services;
    const item = pickRandom([...player.stats.items.keys()]);
    if (!item) {
      return false;
    }
    items.collect(item);
    return true;
  }

  offerWeapon(id?: string): void {
    const { player, events } = this.services;
    const weapon =
      id === undefined
        ? pickRandom(
            FOUND_WEAPONS.filter(
              (candidate) => candidate.rarity !== 'common' && player.canUseWeapon(candidate),
            ),
          )
        : weaponById(id);
    if (weapon && !player.weapons.includes(weapon)) {
      events.emit('weapon:found', weapon);
    }
  }

  startStorm(duration: number): void {
    this.services.weather.startStorm(duration);
  }

  private readonly enterStage = (): void => {
    for (const { view } of this.structures) {
      view.dispose();
    }
    this.structures = this.arena.layout.structures.map((placement) => this.place(placement));
    this.keys.clear();
    this.prompt = null;
  };

  private place({ structure, yaw, ...middle }: StructurePlacement): Structure {
    const definition = STRUCTURES[structure];
    const { front = 0 } = definition;
    const x = middle.x + Math.sin(yaw) * front;
    const z = middle.z + Math.cos(yaw) * front;
    const position = new THREE.Vector3(x, this.arena.terrain.getHeightAt(x, z), z);
    const view = new StructureView(this.assets, definition, position, yaw);
    this.scene.add(view.root);
    return {
      definition,
      position,
      view,
      isDiscovered: !definition.isSecret,
      isLockedReported: false,
      usesLeft: definition.uses ?? 1,
      cooldownLeft: 0,
      timeInside: 0,
      refusalTimeLeft: 0,
    };
  }

  private updateStructure(structure: Structure, dt: number, isPressed: boolean): void {
    const { definition, position, view } = structure;
    const { player, events } = this.services;
    const distance = Math.hypot(position.x - player.position.x, position.z - player.position.z);
    const reach = LANDMARK_SIZES[definition.building].radius + DISCOVERY_MARGIN;
    if (!structure.isDiscovered && distance < reach) {
      structure.isDiscovered = true;
      events.emit('structure:discovered', definition);
    }

    structure.cooldownLeft = Math.max(0, structure.cooldownLeft - dt);
    const isReady = structure.usesLeft > 0 && structure.cooldownLeft === 0;
    const { uses = 1 } = definition;
    view.update(dt, isReady, uses === Infinity ? 1 : structure.usesLeft / uses);
    if (!isReady) {
      return;
    }
    const isInside = distance < definition.trigger.radius + player.radius && !player.isDead;
    if (isInside) {
      this.trigger(structure, dt, isPressed);
    } else {
      structure.isLockedReported = false;
    }
    this.drawRing(structure, distance);
  }

  /** The player is close enough. */
  private trigger(structure: Structure, dt: number, isPressed: boolean): void {
    const { trigger, name } = structure.definition;
    if (!this.hasKeysFor(structure)) {
      return;
    }
    switch (trigger.kind) {
      case 'touch':
        this.use(structure);
        break;
      case 'charge':
        structure.timeInside += dt;
        this.prompt = {
          text: `${name} şarj oluyor`,
          progress: Math.min(1, structure.timeInside / trigger.duration),
        };
        if (structure.timeInside >= trigger.duration) {
          this.use(structure);
        }
        break;
      case 'rest':
        structure.timeInside += dt;
        if (structure.timeInside >= trigger.interval) {
          structure.timeInside -= trigger.interval;
          this.use(structure);
        }
        break;
      case 'press':
        structure.refusalTimeLeft = Math.max(0, structure.refusalTimeLeft - dt);
        this.prompt =
          structure.refusalTimeLeft > 0
            ? { text: trigger.refusal }
            : { key: INTERACT_KEY, text: trigger.prompt };
        if (isPressed && !this.use(structure)) {
          structure.refusalTimeLeft = REFUSAL_DURATION;
          this.services.events.emit('structure:refused', structure.definition);
        }
    }
  }

  private hasKeysFor(structure: Structure): boolean {
    const { definition } = structure;
    const { lock } = definition;
    if (!lock) {
      return true;
    }
    if ((this.keys.get(lock) ?? 0) >= KEYS[lock].needed) {
      return true;
    }
    if (!structure.isLockedReported) {
      structure.isLockedReported = true;
      this.services.events.emit('structure:locked', definition);
    }
    return false;
  }

  /** Returns whether it has done anything for the player. */
  private use(structure: Structure): boolean {
    const { definition, position, view } = structure;
    this.active = structure;
    const wasHelpful = definition.activate(this);
    this.active = null;
    if (!wasHelpful) {
      return false;
    }
    structure.usesLeft--;
    structure.cooldownLeft = definition.cooldown ?? 0;
    if (definition.lock) {
      this.keys.delete(definition.lock);
    }
    view.use();
    this.services.events.emit('structure:used', { structure: definition, position });
    return true;
  }

  /** Shows how close the player has to come. */
  private drawRing({ definition, position, timeInside }: Structure, distance: number): void {
    const { trigger, color } = definition;
    const { opacity, visibleDistance } = STRUCTURE_RING;
    const nearness = 1 - (distance - trigger.radius) / visibleDistance;
    if (nearness <= 0) {
      return;
    }
    this.discs.add(position, trigger.radius, {
      color,
      rimOpacity: opacity * Math.min(1, nearness * 1.5),
      fillOpacity: trigger.kind === 'charge' ? STRUCTURE_FILL_OPACITY : 0,
      fill: trigger.kind === 'charge' ? timeInside / trigger.duration : 0,
    });
  }
}
