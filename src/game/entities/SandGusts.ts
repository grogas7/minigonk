import * as THREE from 'three';

const COUNT = 130;
/** They stay within this distance of the player along both axes. */
const RANGE = 15; // Units.
const MAX_HEIGHT = 7; // Units.
const SPEED = 24; // Units per second.
const WIND = new THREE.Vector3(0.86, -0.04, 0.5).normalize();
const SIZE = { width: 0.035, length: 1.5 }; // Units.

type Gust = { x: number; y: number; z: number; readonly speed: number; readonly length: number };

/** Streaks of sand that a storm drives past the player, with a single draw call. */
export class SandGusts {
  readonly mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;

  private readonly gusts: readonly Gust[];
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    WIND,
  );

  constructor() {
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(SIZE.width, SIZE.width, SIZE.length),
      new THREE.MeshBasicMaterial({ fog: false }),
      COUNT,
    );
    this.gusts = Array.from({ length: COUNT }, () => ({
      x: THREE.MathUtils.randFloatSpread(2 * RANGE),
      y: THREE.MathUtils.randFloat(0, MAX_HEIGHT),
      z: THREE.MathUtils.randFloatSpread(2 * RANGE),
      speed: SPEED * THREE.MathUtils.randFloat(0.7, 1.3),
      length: THREE.MathUtils.randFloat(0.5, 1.4),
    }));
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** `strength` is from 0, without any sand, to 1. */
  update(dt: number, center: Readonly<THREE.Vector3>, strength: number, color: number): void {
    this.mesh.visible = strength > 0;
    if (strength <= 0) {
      return;
    }
    this.mesh.material.color.set(color).multiplyScalar(1.5);
    this.gusts.forEach((gust, index) => {
      const distance = gust.speed * dt;
      gust.x = wrap(gust.x + WIND.x * distance, RANGE);
      gust.z = wrap(gust.z + WIND.z * distance, RANGE);
      gust.y += WIND.y * distance;
      if (gust.y < 0) {
        gust.y += MAX_HEIGHT;
      }
      this.position.set(center.x + gust.x, center.y + gust.y - 0.5, center.z + gust.z);
      this.scale.set(strength, strength, strength * gust.length);
      this.mesh.setMatrixAt(
        index,
        this.matrix.compose(this.position, this.rotation, this.scale),
      );
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Those blown out on one side come back on the other. */
function wrap(offset: number, range: number): number {
  return offset > range ? offset - 2 * range : offset;
}
