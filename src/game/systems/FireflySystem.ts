import * as THREE from 'three';
import type { Terrain } from '../core/Terrain';
import { FIREFLIES } from '../data/effects';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

type Firefly = {
  x: number;
  z: number;
  /** Direction of flight on the ground plane, in radians. */
  heading: number;
  /** Above the ground. */
  readonly height: number;
  /** Shifts the swaying and pulsing, so that no two do it together. */
  readonly phase: number;
};

/**
 * Glowing specks that drift through the air around the player, with a single draw call. Those
 * left behind come back on the other side, so a few are enough for the whole arena.
 */
export class FireflySystem {
  private readonly geometry = new THREE.SphereGeometry(FIREFLIES.radius, 6, 4);
  private readonly material = new THREE.MeshBasicMaterial();
  private readonly mesh = new THREE.InstancedMesh(this.geometry, this.material, FIREFLIES.count);
  private readonly player: Player;
  private readonly terrain: Terrain;
  private readonly fireflies: readonly Firefly[];
  private readonly matrix = new THREE.Matrix4();
  private elapsed = 0;

  constructor(scene: THREE.Scene, player: Player, terrain: Terrain, color: number) {
    this.player = player;
    this.terrain = terrain;
    // Brighter than white, for the bloom.
    this.material.color.set(color).multiplyScalar(FIREFLIES.glow);
    this.fireflies = Array.from({ length: FIREFLIES.count }, () => ({
      x: player.position.x + THREE.MathUtils.randFloatSpread(2 * FIREFLIES.range),
      z: player.position.z + THREE.MathUtils.randFloatSpread(2 * FIREFLIES.range),
      heading: Math.random() * Math.PI * 2,
      height: THREE.MathUtils.randFloat(FIREFLIES.minHeight, FIREFLIES.maxHeight),
      phase: Math.random() * Math.PI * 2,
    }));
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    this.elapsed += step;
    let index = 0;
    for (const firefly of this.fireflies) {
      this.fly(firefly, step);
      const { x, z, height, phase } = firefly;
      const sway = Math.sin(this.elapsed * FIREFLIES.swaySpeed + phase) * FIREFLIES.swayHeight;
      const y = this.terrain.getHeightAt(x, z) + height + sway;
      const scale = this.sizeOf(firefly);
      this.matrix.makeScale(scale, scale, scale).setPosition(x, y, z);
      this.mesh.setMatrixAt(index, this.matrix);
      index++;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }

  private fly(firefly: Firefly, step: number): void {
    const { position } = this.player;
    const turn = Math.sin(this.elapsed * 0.6 + firefly.phase * 3);
    firefly.heading += turn * FIREFLIES.turnSpeed * step;
    firefly.x += Math.sin(firefly.heading) * FIREFLIES.speed * step;
    firefly.z += Math.cos(firefly.heading) * FIREFLIES.speed * step;
    firefly.x = position.x + wrap(firefly.x - position.x);
    firefly.z = position.z + wrap(firefly.z - position.z);
  }

  /** Pulses, and shrinks to nothing where it changes to the other side. */
  private sizeOf({ x, z, phase }: Firefly): number {
    const { position } = this.player;
    const offset = Math.max(Math.abs(x - position.x), Math.abs(z - position.z));
    const pulse = 0.7 + 0.3 * Math.sin(this.elapsed * FIREFLIES.pulseSpeed + phase * 5);
    return pulse * THREE.MathUtils.smoothstep(FIREFLIES.range - offset, 0, FIREFLIES.fadeDistance);
  }
}

/** Keeps an offset within the range, by moving it to the other side of the player. */
function wrap(offset: number): number {
  const size = 2 * FIREFLIES.range;
  return offset - size * Math.round(offset / size);
}
