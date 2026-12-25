import * as THREE from 'three';
import type { Dye } from '../data/models';

/** Grays have a hue too, but nobody sees it. */
const MIN_SATURATION = 0.12;
/** The same for what is almost black. */
const MIN_LIGHTNESS = 0.05;

const own = { h: 0, s: 0, l: 0 };
const dyed = { h: 0, s: 0, l: 0 };
const dyeColor = new THREE.Color();

/** Changes a color as the first dye that fits it says. Its shades stay as they are. */
export function applyDyes(color: THREE.Color, dyes: readonly Dye[]): void {
  color.getHSL(own, THREE.SRGBColorSpace);
  const dye = dyes.find((candidate) => fits(candidate));
  if (!dye) {
    return;
  }
  const { brightness = 1, lift = 0 } = dye;
  dyeColor.set(dye.color).getHSL(dyed, THREE.SRGBColorSpace);
  color.setHSL(dyed.h, dyed.s, Math.min(1, own.l * brightness + lift), THREE.SRGBColorSpace);
}

/** Whether the dye is meant for the color in `own`. */
function fits({ from, to, minLightness = 0, maxLightness = 1 }: Dye): boolean {
  if (own.l < minLightness || own.l > maxLightness) {
    return false;
  }
  const isGray = own.s < MIN_SATURATION || own.l < MIN_LIGHTNESS;
  if (from === undefined || to === undefined) {
    return isGray;
  }
  const hue = own.h * 360;
  return !isGray && hue >= from && hue <= to;
}
