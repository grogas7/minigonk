import type * as THREE from 'three';

/**
 * GLSL for a value from 0 to 1 per pixel, in an even pattern. Leaving out the pixels below a
 * limit looks like transparency, but needs no sorting.
 */
export const DITHER_PATTERN =
  'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';

/**
 * Lets every instance of a mesh dissolve as a whole between two distances from the camera. Its
 * shadow stays complete. Must be called before the first use of the material, but after
 * everything else that changes its shader.
 */
export function dissolveInDistance(material: THREE.Material, start: number, end: number): void {
  const change = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    change.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying float vDissolve;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 dissolveOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          dissolveOrigin = modelMatrix * instanceMatrix[3];
        #endif
        vDissolve = smoothstep(${start.toFixed(1)}, ${end.toFixed(1)},
          distance(cameraPosition, dissolveOrigin.xyz));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vDissolve;`)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (vDissolve > ${DITHER_PATTERN}) discard;`,
      );
  };
  // By default three.js tells shaders apart by the code of `onBeforeCompile`, which looks the
  // same here no matter what `change` does.
  material.customProgramCacheKey = () => `${key} dissolve ${start} ${end}`;
}
