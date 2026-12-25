import * as THREE from 'three';
import type { Terrain } from '../core/Terrain';
import { PORTAL_COLOR } from '../data/effects';

const RADIUS = 1.75; // Units.
const THICKNESS = 0.17; // Units.
const STUDS = 9;
/** Of the lower edge above the ground. */
const LIFT = 0.12; // Units.
const RING_SPEED = 0.9; // Radians per second.
const GLOW = 2.1;
const OPENING_DURATION = 0.7; // Seconds.
/** How close to the middle someone has to come to go through it. */
const ENTER_DISTANCE = 1.15; // Units.
/** Shows the way from far away, like the one of a chest. */
const BEAM_HEIGHT = 30; // Units.
const BEAM_RADIUS = 0.5; // Units.

const SWIRL_VERTEX = /* glsl */ `
  varying vec2 vPosition;
  void main() {
    vPosition = position.xy / ${RADIUS.toFixed(2)};
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SWIRL_FRAGMENT = /* glsl */ `
  uniform vec3 color;
  uniform float time;
  varying vec2 vPosition;
  void main() {
    float radius = length(vPosition);
    float angle = atan(vPosition.y, vPosition.x);
    // Three arms that wind up toward the middle.
    float arms = 0.5 + 0.5 * sin(angle * 3.0 - 7.0 * log(radius + 0.08) + time * 3.0);
    float core = pow(1.0 - min(1.0, radius), 2.0);
    vec3 dark = color * 0.12;
    gl_FragColor = vec4(mix(dark, color * 1.1, arms * (1.0 - radius * 0.6)) + core * 1.6, 0.95);
  }
`;

/** A spinning ring of light around a whirl, which leads to the next stage. */
export class Portal {
  readonly root = new THREE.Group();

  private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly studs: THREE.InstancedMesh;
  private readonly swirl: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly spinning = new THREE.Group();
  private readonly time = { value: 0 };
  /** Seconds since it was opened, or null while it is closed. */
  private openTime: number | null = null;

  constructor() {
    const color = new THREE.Color(PORTAL_COLOR);
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(RADIUS, THICKNESS, 6, 28),
      new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(GLOW) }),
    );
    // Without them, nobody would see the ring turn.
    this.studs = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(THICKNESS * 1.9),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(GLOW) }),
      STUDS,
    );
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < STUDS; i++) {
      const angle = (i / STUDS) * Math.PI * 2;
      matrix.setPosition(Math.cos(angle) * RADIUS, Math.sin(angle) * RADIUS, 0);
      this.studs.setMatrixAt(i, matrix);
    }
    this.swirl = new THREE.Mesh(
      new THREE.CircleGeometry(RADIUS, 32),
      new THREE.ShaderMaterial({
        vertexShader: SWIRL_VERTEX,
        fragmentShader: SWIRL_FRAGMENT,
        uniforms: { color: { value: color }, time: this.time },
        side: THREE.DoubleSide,
        transparent: true,
      }),
    );
    this.beam = new THREE.Mesh(
      createBeam(color),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        depthWrite: false,
      }),
    );
    this.spinning.add(this.ring, this.studs);
    this.root.add(this.spinning, this.swirl, this.beam);
    this.root.visible = false;
  }

  get isOpen(): boolean {
    return this.openTime !== null;
  }

  /** The middle of the ring. */
  get position(): THREE.Vector3 {
    return this.root.position;
  }

  /** Turns its face toward `viewer`. */
  open(x: number, z: number, viewer: Readonly<THREE.Vector3>, terrain: Terrain): void {
    this.root.position.set(
      x,
      terrain.getHeightAt(x, z) + RADIUS + THICKNESS + LIFT,
      z,
    );
    this.root.rotation.y = Math.atan2(viewer.x - x, viewer.z - z);
    this.openTime = 0;
    this.root.visible = true;
    this.update(0);
  }

  close(): void {
    this.openTime = null;
    this.root.visible = false;
  }

  /** Whether someone at this place goes through it. Not before it has opened completely. */
  isEnteredAt({ x, z }: Readonly<THREE.Vector3>): boolean {
    return (
      this.openTime !== null &&
      this.openTime >= OPENING_DURATION &&
      Math.hypot(x - this.position.x, z - this.position.z) < ENTER_DISTANCE
    );
  }

  update(dt: number): void {
    if (this.openTime === null) {
      return;
    }
    this.openTime += dt;
    this.time.value += dt;
    this.spinning.rotation.z += RING_SPEED * dt;
    const progress = Math.min(1, this.openTime / OPENING_DURATION);
    // Springs open a bit too far. A scale of 0 cannot be inverted.
    const scale = Math.max(0.001, 1 - (1 - progress) ** 3 * Math.cos(progress * 5));
    this.spinning.scale.setScalar(scale);
    this.swirl.scale.setScalar(scale);
  }

  /** Writes a random point on the ring to `target`. */
  pickRimPoint(target: THREE.Vector3): void {
    const angle = Math.random() * Math.PI * 2;
    target.set(Math.cos(angle) * RADIUS, Math.sin(angle) * RADIUS, 0);
    target.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.root.rotation.y).add(this.position);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.studs.dispose();
    for (const { geometry, material } of [this.ring, this.studs, this.swirl, this.beam]) {
      geometry.dispose();
      [material].flat().forEach((part) => part.dispose());
    }
  }
}

/** Fades out toward its upper end. */
function createBeam(color: THREE.Color): THREE.BufferGeometry {
  const beam = new THREE.CylinderGeometry(BEAM_RADIUS, BEAM_RADIUS, BEAM_HEIGHT, 12, 1, true);
  beam.translate(0, BEAM_HEIGHT / 2, 0);
  const position = beam.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const foot = color.clone().multiplyScalar(0.4);
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < BEAM_HEIGHT / 2) {
      foot.toArray(colors, i * 3);
    }
  }
  return beam.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
