import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { SandstormDefinition } from '../data/biomes';
import type { Arena } from '../entities/Arena';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import { SandGusts } from '../entities/SandGusts';

const MAX_DT = 1 / 30;

/** Lets sandstorms come and go, in biomes that have them. */
export class WeatherSystem {
  private readonly player: Player;
  private readonly arena: Arena;
  private readonly events: EventBus<GameEvents>;
  private readonly storm: SandstormDefinition | undefined;
  private readonly gusts = new SandGusts();
  /** Seconds until the next one begins. */
  private pauseLeft = 0;
  /** Seconds that the current one goes on. */
  private stormLeft = 0;
  /** From 0 to 1. */
  private strength = 0;

  constructor(
    scene: THREE.Scene,
    player: Player,
    arena: Arena,
    events: EventBus<GameEvents>,
    storm: SandstormDefinition | undefined,
  ) {
    this.player = player;
    this.arena = arena;
    this.events = events;
    this.storm = storm;
    scene.add(this.gusts.mesh);
    this.calmDown();
    events.on('stage:entered', this.calmDown);
  }

  update(dt: number): void {
    const { storm } = this;
    if (!storm) {
      return;
    }
    const step = Math.min(dt, MAX_DT);
    this.stormLeft = Math.max(0, this.stormLeft - step);
    if (this.stormLeft === 0) {
      this.pauseLeft -= step;
      if (this.pauseLeft <= 0) {
        this.startStorm(storm.duration);
      }
    }
    // Fades out within its own time, so that it does not last longer than it should.
    const target = this.stormLeft > storm.fadeDuration ? 1 : 0;
    const change = step / storm.fadeDuration;
    const previous = this.strength;
    this.strength += THREE.MathUtils.clamp(target - this.strength, -change, change);
    if (this.strength > 0 || previous > 0) {
      this.arena.sky.setStorm(this.strength, storm.fogDensity, storm.color);
      this.gusts.update(step, this.player.position, this.strength, storm.color);
    }
  }

  /** Begins a storm now, or makes the current one last at least this long. */
  startStorm(duration: number): void {
    if (!this.storm) {
      return;
    }
    if (this.stormLeft === 0) {
      this.events.emit('storm:began', undefined);
    }
    this.stormLeft = Math.max(this.stormLeft, duration);
    this.planPause();
  }

  dispose(): void {
    this.gusts.dispose();
  }

  /** The sky of a new stage has no storm in it. */
  private readonly calmDown = (): void => {
    this.stormLeft = 0;
    this.strength = 0;
    this.gusts.mesh.visible = false;
    this.planPause();
  };

  private planPause(): void {
    if (this.storm) {
      this.pauseLeft = THREE.MathUtils.randFloat(this.storm.minPause, this.storm.maxPause);
    }
  }
}
