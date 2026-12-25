import * as THREE from 'three';
import { XP_ORB_COLOR, XP_ORB_RADIUS } from '../data/pickups';

// Every orb looks the same, so both are shared.
const GEOMETRY = new THREE.SphereGeometry(XP_ORB_RADIUS, 12, 8);
const MATERIAL = new THREE.MeshBasicMaterial({ color: XP_ORB_COLOR });

export class XpOrb {
  readonly mesh = new THREE.Mesh(GEOMETRY, MATERIAL);
  readonly radius = XP_ORB_RADIUS;
  xp = 0;
  alive = false;

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  /** Prepares a new or pooled orb, resting on the ground at `groundLevel`. */
  reset(xp: number, origin: THREE.Vector3, groundLevel: number): void {
    this.xp = xp;
    this.position.set(origin.x, groundLevel + XP_ORB_RADIUS, origin.z);
    this.alive = true;
  }
}
