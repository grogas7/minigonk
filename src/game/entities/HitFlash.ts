import * as THREE from 'three';
import { setGlowTint } from './glow';
import type { GlowingMaterial } from './glow';

const tint = new THREE.Color();
const factorColor = new THREE.Color();

/** Briefly shows a whole entity in a single glowing color. */
export class HitFlash {
  private readonly materials: readonly GlowingMaterial[];
  /** The colors to return to, in the order of the materials. */
  private readonly originals: readonly {
    color: THREE.Color;
    emissive: THREE.Color;
    /** The color of the material itself, without the tint of a glow. */
    untinted: THREE.Color;
  }[];
  private readonly color: THREE.Color;
  private readonly duration: number;
  private readonly glow: number;
  private timeLeft = 0;

  /** `duration` is in seconds. `glow` is the brightness of the light it adds, from 0 to 1. */
  constructor(
    materials: readonly GlowingMaterial[],
    color: number,
    duration: number,
    glow = 1,
  ) {
    this.materials = materials;
    this.originals = materials.map((material) => ({
      color: material.color.clone(),
      emissive: material.emissive.clone(),
      untinted: material.color.clone(),
    }));
    this.color = new THREE.Color(color);
    this.duration = duration;
    this.glow = glow;
  }

  start(): void {
    this.timeLeft = this.duration;
    for (const material of this.materials) {
      // Both, because a glow alone would hardly show on a material of a similar color.
      material.color.copy(this.color);
      material.emissive.copy(this.color).multiplyScalar(this.glow);
    }
  }

  /** Changes the glow that the materials have outside of a flash, and a factor on their colors. */
  setGlow(color: number, intensity: number, factor = 0xffffff): void {
    setGlowTint(tint, color, intensity);
    tint.multiply(factorColor.set(factor));
    this.materials.forEach((material, index) => {
      const original = this.originals[index];
      if (original) {
        original.color.copy(original.untinted).multiply(tint);
        original.emissive.set(color).multiplyScalar(intensity);
        if (this.timeLeft <= 0) {
          material.color.copy(original.color);
          material.emissive.copy(original.emissive);
        }
      }
    });
  }

  stop(): void {
    this.timeLeft = 0;
    this.materials.forEach((material, index) => {
      const original = this.originals[index];
      if (original) {
        material.color.copy(original.color);
        material.emissive.copy(original.emissive);
      }
    });
  }

  update(dt: number): void {
    if (this.timeLeft <= 0) {
      return;
    }
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.stop();
    }
  }
}
