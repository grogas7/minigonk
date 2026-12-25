import * as THREE from 'three';
import { LIGHTNING_ARC, MAX_ARC_SEGMENTS } from '../data/effects';

const FORWARD = new THREE.Vector3(0, 0, 1);

type Segment = {
  readonly position: THREE.Vector3;
  readonly rotation: THREE.Quaternion;
  readonly color: THREE.Color;
  length: number;
  timeLeft: number;
};

/** Jagged bolts that flash for a moment, all with a single draw call. */
export class LightningArcs {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial(),
    MAX_ARC_SEGMENTS,
  );

  private readonly active: Segment[] = [];
  private readonly pool: Segment[] = [];
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();

  constructor() {
    this.mesh.count = 0;
    // Creates the color buffer now; adding it later would recompile the shader mid-run.
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The bounds would have to be recomputed every frame.
    this.mesh.frustumCulled = false;
  }

  add(start: Readonly<THREE.Vector3>, end: Readonly<THREE.Vector3>, color: number): void {
    const { bendDistance, bendWidth, glow } = LIGHTNING_ARC;
    const bends = Math.max(2, Math.round(start.distanceTo(end) / bendDistance));
    this.from.copy(start);
    for (let i = 1; i <= bends && this.active.length < MAX_ARC_SEGMENTS; i++) {
      this.to.lerpVectors(start, end, i / bends);
      if (i < bends) {
        this.to.x += THREE.MathUtils.randFloatSpread(2 * bendWidth);
        this.to.y += THREE.MathUtils.randFloatSpread(2 * bendWidth);
        this.to.z += THREE.MathUtils.randFloatSpread(2 * bendWidth);
      }
      const segment = this.pool.pop() ?? createSegment();
      segment.position.lerpVectors(this.from, this.to, 0.5);
      this.direction.subVectors(this.to, this.from);
      segment.length = this.direction.length();
      segment.rotation.setFromUnitVectors(FORWARD, this.direction.normalize());
      segment.color.set(color).multiplyScalar(glow);
      segment.timeLeft = LIGHTNING_ARC.duration;
      this.active.push(segment);
      this.from.copy(this.to);
    }
  }

  clear(): void {
    this.pool.push(...this.active);
    this.active.length = 0;
    this.mesh.count = 0;
  }

  update(dt: number): void {
    // All of them last equally long, so the oldest ones come first.
    while (this.active[0] && this.active[0].timeLeft <= 0) {
      this.pool.push(...this.active.splice(0, 1));
    }
    this.mesh.count = this.active.length;
    if (this.active.length === 0) {
      return;
    }
    this.active.forEach((segment, index) => {
      const { position, rotation, color, length, timeLeft } = segment;
      const width = LIGHTNING_ARC.width * Math.min(1, (timeLeft / LIGHTNING_ARC.duration) * 1.5);
      this.matrix.compose(position, rotation, this.scale.set(width, width, length + width));
      this.mesh.setMatrixAt(index, this.matrix);
      this.mesh.setColorAt(index, color);
      // Advanced last, so that even a slow frame shows every bolt at least once.
      segment.timeLeft -= dt;
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function createSegment(): Segment {
  return {
    position: new THREE.Vector3(),
    rotation: new THREE.Quaternion(),
    color: new THREE.Color(),
    length: 0,
    timeLeft: 0,
  };
}
