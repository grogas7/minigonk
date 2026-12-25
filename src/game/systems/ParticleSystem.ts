import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import {
  BOSS_DEATH_BURST,
  CHEST_BURST,
  CHEST_BURST_COLOR,
  DASH_TRAIL_BURST,
  DASH_TRAIL_COLOR,
  ENEMY_CONTACT_BURST,
  ENEMY_DEATH_BURST,
  EVOLUTION_BURST,
  MAX_PARTICLES,
  PARTICLE_LIFETIME,
  PROJECTILE_HIT_BURST,
} from '../data/effects';
import type { ParticleBurst } from '../data/effects';
import { BOSS } from '../data/enemies';
import type { GameEvents } from '../entities/GameEvents';

const MAX_DT = 1 / 30;
/** Slowest particles of a burst, as a share of its speed. */
const MIN_SPEED_SHARE = 0.4;

type Particle = {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly color: THREE.Color;
  size: number;
  timeLeft: number;
};

/** Short-lived cosmetic bursts, all drawn with a single instanced mesh. */
export class ParticleSystem {
  // Unit diameter, scaled to the size of each particle.
  private readonly geometry = new THREE.SphereGeometry(0.5, 6, 4);
  private readonly material = new THREE.MeshBasicMaterial();
  private readonly mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_PARTICLES);
  private readonly active: Particle[] = [];
  private readonly pool: Particle[] = [];
  private readonly matrix = new THREE.Matrix4();

  constructor(scene: THREE.Scene, events: EventBus<GameEvents>) {
    this.mesh.count = 0;
    // Creates the color buffer now; adding it later would recompile the shader mid-run.
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    events.on('enemy:died', ({ position, definition }) => {
      // Later bosses are scaled copies of the definition, but keep its id.
      const burst = definition.id === BOSS.id ? BOSS_DEATH_BURST : ENEMY_DEATH_BURST;
      this.emit(burst, position, definition.color);
    });
    events.on('enemy:contacted', ({ position, color }) => {
      this.emit(ENEMY_CONTACT_BURST, position, color);
    });
    events.on('player:evolve', ({ position, weapon }) => {
      this.emit(EVOLUTION_BURST, position, weapon.color);
    });
    events.on('player:dashtrail', ({ position }) => {
      this.emit(DASH_TRAIL_BURST, position, DASH_TRAIL_COLOR);
    });
    events.on('chest:opened', ({ position }) => {
      this.emit(CHEST_BURST, position, CHEST_BURST_COLOR);
    });
    events.on('skill:used', ({ skill, position }) => {
      this.emit(skill.burst, position, skill.color);
    });
    events.on('projectile:hit', ({ hitPoint, color }) => {
      this.emit(PROJECTILE_HIT_BURST, hitPoint, color);
    });
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, MAX_DT);
    // Backwards, because expired particles are removed during the loop.
    for (let i = this.active.length - 1; i >= 0; i--) {
      const particle = this.active[i];
      if (!particle) {
        continue;
      }
      particle.timeLeft -= clampedDt;
      if (particle.timeLeft <= 0) {
        this.removeAt(i);
      } else {
        particle.position.addScaledVector(particle.velocity, clampedDt);
      }
    }
    this.writeInstances();
  }

  dispose(): void {
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }

  private emit(burst: ParticleBurst, origin: Readonly<THREE.Vector3>, color: number): void {
    const { minCount, maxCount, size, speed } = burst;
    const wanted = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
    const count = Math.min(wanted, MAX_PARTICLES - this.active.length);
    for (let i = 0; i < count; i++) {
      const particle = this.pool.pop() ?? createParticle();
      particle.position.copy(origin);
      particle.velocity.randomDirection();
      // Upward only, so no particle disappears into the ground.
      particle.velocity.y = Math.abs(particle.velocity.y);
      particle.velocity.multiplyScalar(speed * THREE.MathUtils.randFloat(MIN_SPEED_SHARE, 1));
      particle.color.set(color);
      particle.size = size;
      particle.timeLeft = PARTICLE_LIFETIME;
      this.active.push(particle);
    }
  }

  /** The order does not matter, so the last particle fills the gap. */
  private removeAt(index: number): void {
    const removed = this.active[index];
    const last = this.active.pop();
    if (!removed || !last) {
      return;
    }
    if (last !== removed) {
      this.active[index] = last;
    }
    this.pool.push(removed);
  }

  private writeInstances(): void {
    this.mesh.count = this.active.length;
    if (this.active.length === 0) {
      return;
    }
    let i = 0;
    for (const { position, color, size, timeLeft } of this.active) {
      const scale = size * (timeLeft / PARTICLE_LIFETIME);
      this.matrix.makeScale(scale, scale, scale).setPosition(position);
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, color);
      i++;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }
}

function createParticle(): Particle {
  return {
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    color: new THREE.Color(),
    size: 0,
    timeLeft: 0,
  };
}
