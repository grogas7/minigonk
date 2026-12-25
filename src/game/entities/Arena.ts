import * as THREE from 'three';

const GROUND_SIZE = 50;
const GROUND_COLOR = 0x333333;
const GRID_DIVISIONS = 25;
const GRID_CENTER_COLOR = 0x444444;
const GRID_COLOR = 0x222222;
const GRID_HEIGHT = 0.01;

/** The static level: ground, grid and lighting. */
export class Arena {
  readonly root = new THREE.Group();

  private readonly ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    new THREE.MeshStandardMaterial({ color: GROUND_COLOR }),
  );
  private readonly grid = new THREE.GridHelper(
    GROUND_SIZE,
    GRID_DIVISIONS,
    GRID_CENTER_COLOR,
    GRID_COLOR,
  );

  constructor() {
    this.addGround();
    this.addLights();
  }

  dispose(): void {
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.grid.dispose();
  }

  private addGround(): void {
    this.ground.rotation.x = -Math.PI / 2;
    // Lifted slightly to avoid z-fighting with the ground.
    this.grid.position.y = GRID_HEIGHT;
    this.root.add(this.ground, this.grid);
  }

  private addLights(): void {
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(5, 10, 4);
    this.root.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.5), sun);
  }
}
