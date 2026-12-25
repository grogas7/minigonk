import * as THREE from 'three';
import type { RockColors } from '../data/scenery';

/** Between these steepnesses, as 1 minus the vertical part of the normal, the soil ends. */
const ROCK_START = 0.27;
const ROCK_FULL = 0.36;
/** How much the grain of the rock moves that border. */
const BORDER_ROUGHNESS = 0.1;
/** Units covered by one repetition of the texture. */
const TILE_SIZE = 5.5;
/** Units from one layer of the rock to the next. */
const LAYER_HEIGHT = 1.7;
/** Average brightness of the texture, which the colors replace. */
const TEXTURE_BRIGHTNESS = 0.3;

/**
 * Lets the rock show on the steep parts of the ground, in layers and with flat facets. A texture that
 * lies on the ground like a sheet would be stretched there. Must be called before the first use of
 * the material, whose mesh may only be moved up or down.
 */
export function rockOnSlopes(
  material: THREE.MeshStandardMaterial,
  rock: THREE.Texture | null,
  { wall, darkWall }: RockColors,
): void {
  if (!rock) {
    return;
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      rockMap: { value: rock },
      rockColor: { value: new THREE.Color(wall) },
      darkRockColor: { value: new THREE.Color(darkWall) },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRockPosition;
        varying vec3 vRockNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRockPosition = position;
        vRockNormal = normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D rockMap;
        uniform vec3 rockColor;
        uniform vec3 darkRockColor;
        varying vec3 vRockPosition;
        varying vec3 vRockNormal;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 rockSide = abs(normalize(vRockNormal));
        vec2 rockWeight = rockSide.xz / max(0.001, rockSide.x + rockSide.z);
        vec3 rockPoint = vRockPosition / ${TILE_SIZE.toFixed(1)};
        vec3 rockGrain = texture2D(rockMap, rockPoint.zy).rgb * rockWeight.x
          + texture2D(rockMap, rockPoint.xy).rgb * rockWeight.y;
        float rockLight = dot(rockGrain, vec3(0.333)) / ${TEXTURE_BRIGHTNESS.toFixed(2)};
        float rock = smoothstep(
          ${ROCK_START.toFixed(2)},
          ${ROCK_FULL.toFixed(2)},
          1.0 - rockSide.y + (rockLight - 1.0) * ${BORDER_ROUGHNESS.toFixed(2)}
        );
        // Layers that wave a little, some of them darker.
        float rockLayer = vRockPosition.y / ${LAYER_HEIGHT.toFixed(1)}
          + sin(vRockPosition.x * 0.11) * 0.25 + sin(vRockPosition.z * 0.13) * 0.25;
        float rockBand = smoothstep(0.3, 0.5, abs(fract(rockLayer) - 0.5) + (rockLight - 1.0) * 0.2);
        vec3 rockSurface = mix(rockColor, darkRockColor, rockBand * 0.55);
        diffuseColor.rgb =
          mix(diffuseColor.rgb, rockSurface * mix(0.45, 1.1, min(1.0, rockLight * 0.55)), rock);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 rockFacet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
        normal = normalize(mix(normal, rockFacet, rock * 0.85));`,
      );
  };
}
