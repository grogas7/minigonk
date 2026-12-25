import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import {
  BOSS_DEATH_BURST,
  CHEST_BURST,
  CHEST_BURST_COLOR,
  CHEST_GLINT,
  DASH_TRAIL_BURST,
  DASH_TRAIL_COLOR,
  ENEMY_CONTACT_BURST,
  ENEMY_DEATH_BURST,
  ENEMY_PROJECTILE_HIT_BURST,
  EVOLUTION_BURST,
  MAX_PARTICLES,
  PARTICLE_LIFETIME,
  PORTAL_BURST,
  PORTAL_COLOR,
  PORTAL_SPARKS,
  STRUCTURE_BURST,
  ZONE_BURST,
} from '../data/effects';
import type { ParticleBurst } from '../data/effects';
import type { GameEvents } from '../entities/GameEvents';

const MAX_DT = 1 / 30;
/** Slowest particles of a burst, as a share of its speed. */
const MIN_SPEED_SHARE = 0.4;
/** The axis along which particles are stretched. */
const FORWARD = new THREE.Vector3(0, 0, 1);

type Particle = {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly color: THREE.Color;
  size: number;
  stretch: number;
  gravity: number;
  lifetime: number;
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
  private readonly direction = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();

  constructor(scene: THREE.Scene, events: EventBus<GameEvents>) {
    this.mesh.count = 0;
    // Creates the color buffer now; adding it later would recompile the shader mid-run.
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    events.on('enemy:died', ({ position, definition, isBoss }) => {
      this.emit(isBoss ? BOSS_DEATH_BURST : ENEMY_DEATH_BURST, position, definition.color);
    });
    events.on('structure:used', ({ structure: { trigger, color }, position }) => {
      // Not for what repeats all the time.
      if (trigger.kind !== 'rest') {
        this.emit(STRUCTURE_BURST, position, color);
      }
    });
    events.on('portal:opened', ({ position }) => {
      this.emit(PORTAL_BURST, position, PORTAL_COLOR);
    });
    events.on('portal:sparked', ({ position }) => {
      this.emit(PORTAL_SPARKS, position, PORTAL_COLOR);
    });
    events.on('stage:entered', this.clear);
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
    events.on('chest:glinted', ({ position }) => {
      this.emit(CHEST_GLINT, position, CHEST_BURST_COLOR);
    });
    events.on('skill:used', ({ skill, position }) => {
      this.emit(skill.burst, position, skill.color);
    });
    events.on('enemy:projectilehit', ({ position, color }) => {
      this.emit(ENEMY_PROJECTILE_HIT_BURST, position, color);
    });
    events.on('weapon:impact', ({ weapon, position, scale }) => {
      for (const burst of weapon.impact.bursts) {
        this.emit(burst, position, weapon.color, scale);
      }
    });
    events.on('blast:caused', ({ effect, position, color, scale }) => {
      for (const burst of effect.bursts) {
        this.emit(burst, position, color, scale);
      }
    });
    events.on('zone:bubbled', ({ weapon, position }) => {
      this.emit(ZONE_BURST, position, weapon.color);
    });
    events.on('weapon:trail', ({ weapon, position, scale }) => {
      if (weapon.trail) {
        this.emit(weapon.trail, position, weapon.color, scale);
      }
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
        particle.velocity.y -= particle.gravity * clampedDt;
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

  private readonly clear = (): void => {
    this.pool.push(...this.active);
    this.active.length = 0;
    this.mesh.count = 0;
  };

  private emit(
    burst: ParticleBurst,
    origin: Readonly<THREE.Vector3>,
    color: number,
    scale = 1,
  ): void {
    const { minCount, maxCount, size, speed } = burst;
    const { lifetime = PARTICLE_LIFETIME, gravity = 0, stretch = 1, glow = 1 } = burst;
    const wanted = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
    const count = Math.min(wanted, MAX_PARTICLES - this.active.length);
    for (let i = 0; i < count; i++) {
      const particle = this.pool.pop() ?? createParticle();
      particle.position.copy(origin);
      particle.velocity.randomDirection();
      // Upward only, so no particle disappears into the ground.
      particle.velocity.y = Math.abs(particle.velocity.y);
      particle.velocity.multiplyScalar(
        speed * scale * THREE.MathUtils.randFloat(MIN_SPEED_SHARE, 1),
      );
      particle.color.set(burst.color ?? color).multiplyScalar(glow);
      particle.size = size * scale;
      particle.stretch = stretch;
      particle.gravity = gravity;
      particle.lifetime = lifetime;
      particle.timeLeft = lifetime;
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
    for (const particle of this.active) {
      this.mesh.setMatrixAt(i, this.placeParticle(particle));
      this.mesh.setColorAt(i, particle.color);
      i++;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  private placeParticle(particle: Particle): THREE.Matrix4 {
    const { position, velocity, size, stretch, lifetime, timeLeft } = particle;
    const scale = size * (timeLeft / lifetime);
    if (stretch === 1) {
      return this.matrix.makeScale(scale, scale, scale).setPosition(position);
    }
    this.rotation.setFromUnitVectors(FORWARD, this.direction.copy(velocity).normalize());
    return this.matrix.compose(
      position,
      this.rotation,
      this.scale.set(scale, scale, scale * stretch),
    );
  }
}

function createParticle(): Particle {
  return {
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    color: new THREE.Color(),
    size: 0,
    stretch: 1,
    gravity: 0,
    lifetime: 0,
    timeLeft: 0,
  };
}
