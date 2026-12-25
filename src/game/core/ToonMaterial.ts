import * as THREE from 'three';
import { ENEMY_HIT_FLASH_GLOW } from '../data/effects';
import { TOON } from '../data/graphics';

/** Shared by all toon materials and kept for the whole page, like the models. */
const GRADIENT_MAP = createGradientMap(TOON.steps);

const AFTER_COLOR = /* glsl */ `
  #include <color_fragment>
  // Instance colors only multiply, so a flash needs a huge factor to turn dark colors white. What
  // exceeds white becomes a glow, or the bloom would blind the player.
  totalEmissiveRadiance +=
    ${ENEMY_HIT_FLASH_GLOW.toFixed(2)} * clamp(diffuseColor.rgb - 1.0, 0.0, 1.0);
  diffuseColor.rgb = min(diffuseColor.rgb, vec3(1.0));`;

const AFTER_LIGHTS = /* glsl */ `
  #include <lights_fragment_end>
  reflectedLight.directDiffuse *= vec3(${TOON.sunlight.map((share) => share.toFixed(2)).join()});
  #if NUM_HEMI_LIGHTS > 0
    // Without a normal it is the same from all sides. Its usual gradient would blur the steps.
    reflectedLight.indirectDiffuse = ${TOON.skylight.toFixed(2)}
      * getHemisphereLightIrradiance(hemisphereLights[0], vec3(0.0))
      * BRDF_Lambert(material.diffuseColor);
  #endif`;

/**
 * Cel shading for the player and the enemies: the sun lights them in a few distinct steps, and
 * the sky evenly. Vertex colors beyond white glow, such as the eyes of the skeletons.
 */
export class ToonMaterial extends THREE.MeshToonMaterial {
  constructor(parameters: THREE.MeshToonMaterialParameters = {}) {
    super({ gradientMap: GRADIENT_MAP, ...parameters });
  }

  // A method rather than a property, because `clone` does not copy the property.
  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms): void {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', AFTER_COLOR)
      .replace('#include <lights_fragment_end>', AFTER_LIGHTS);
  }
}

/** One pixel per step, which the shader looks up by the angle to the light. */
function createGradientMap(steps: readonly number[]): THREE.DataTexture {
  const texture = new THREE.DataTexture(
    Uint8Array.from(steps, (step) => Math.round(step * 255)),
    steps.length,
    1,
    THREE.RedFormat,
  );
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}
