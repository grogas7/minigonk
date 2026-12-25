import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { Terrain } from '../core/Terrain';
import { ZONE_LOOK } from '../data/effects';
import type { WeaponDefinition, ZoneDefinition } from '../data/weapons';
import type { GameEvents } from '../entities/GameEvents';
import { GroundDiscs } from '../entities/GroundDiscs';
import type { CombatSystem } from './CombatSystem';

const MAX_DT = 1 / 30;
/** The oldest one makes way for every further one. */
const MAX_ZONES = 32;
const FADE_DURATION = 0.5; // Seconds.
const BUBBLE_INTERVAL = 0.12; // Seconds.

type Zone = {
  readonly weapon: WeaponDefinition;
  readonly definition: ZoneDefinition;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly damage: number;
  timeLeft: number;
  /** Seconds until the next hit. */
  hitCooldown: number;
  bubbleCooldown: number;
};

/** The puddles that the player's weapons leave behind, which hit everyone in them. */
export class ZoneSystem {
  private readonly terrain: Terrain;
  private readonly combat: CombatSystem;
  private readonly events: EventBus<GameEvents>;
  private readonly discs: GroundDiscs;
  private readonly zones: Zone[] = [];
  private readonly bubblePosition = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    terrain: Terrain,
    combat: CombatSystem,
    events: EventBus<GameEvents>,
  ) {
    this.terrain = terrain;
    this.combat = combat;
    this.events = events;
    this.discs = new GroundDiscs(terrain, MAX_ZONES);
    scene.add(this.discs.mesh);
    events.on('stage:entered', () => {
      this.zones.length = 0;
    });
  }

  /** `scale` is a factor on its size, and `damage` the one of the weapon. */
  add(
    weapon: WeaponDefinition,
    definition: ZoneDefinition,
    { x, z }: Readonly<THREE.Vector3>,
    damage: number,
    scale: number,
  ): void {
    if (this.zones.length >= MAX_ZONES) {
      this.zones.shift();
    }
    this.zones.push({
      weapon,
      definition,
      x,
      z,
      radius: definition.radius * scale,
      damage: damage * definition.damageMultiplier,
      timeLeft: definition.duration,
      hitCooldown: definition.interval,
      bubbleCooldown: 0,
    });
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    this.discs.clear();
    for (const zone of [...this.zones]) {
      this.updateZone(zone, step);
      const fade = Math.min(1, zone.timeLeft / FADE_DURATION);
      if (fade > 0) {
        this.discs.add(zone, zone.radius, {
          color: zone.weapon.color,
          rimOpacity: ZONE_LOOK.rimOpacity * fade,
          fillOpacity: ZONE_LOOK.fillOpacity * fade,
        });
      }
    }
    this.discs.commit();
    // Backwards, because those that are gone are removed during the loop.
    for (let i = this.zones.length - 1; i >= 0; i--) {
      if ((this.zones[i]?.timeLeft ?? 0) <= 0) {
        this.zones.splice(i, 1);
      }
    }
  }

  dispose(): void {
    this.discs.dispose();
  }

  private updateZone(zone: Zone, dt: number): void {
    const { weapon, radius, damage, definition } = zone;
    zone.timeLeft -= dt;
    zone.hitCooldown -= dt;
    if (zone.hitCooldown <= 0) {
      zone.hitCooldown += definition.interval;
      this.combat.strikeAround(zone, radius, { weapon, damage, isMinor: true });
    }
    zone.bubbleCooldown -= dt;
    if (zone.bubbleCooldown <= 0) {
      // Assigned, or slow frames would bank particles for later.
      zone.bubbleCooldown = BUBBLE_INTERVAL;
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * radius;
      const x = zone.x + Math.sin(angle) * distance;
      const z = zone.z + Math.cos(angle) * distance;
      this.bubblePosition.set(x, this.terrain.getHeightAt(x, z), z);
      this.events.emit('zone:bubbled', { weapon, position: this.bubblePosition });
    }
  }
}
