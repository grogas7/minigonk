import * as THREE from 'three';
import { ARENA_SIZE } from '../data/arena';
import type { CutawaySize } from '../data/arena';

/** Nothing closer to the player than this is cut, and everything from the second distance on. */
const CUT_NEAR = 0.6; // Units toward the camera.
const CUT_FULL = 1.4; // Units toward the camera.
/** The hole in the cliffs opens while the camera moves this far out of the arena. */
const OPENING_DISTANCE = 2; // Units.

/**
 * Cuts a round hole around the player into the cliffs, landmarks and tall props between them and
 * the camera. Done per pixel, because the instances of a mesh cannot fade one by one. Shadows
 * stay complete.
 */
export class Cutaway {
  // Shared by the shaders of all materials. The strengths go from 0, without a hole, to 1.
  private readonly target = { value: new THREE.Vector3() };
  private readonly cliffStrength = { value: 0 };
  private readonly propStrength = { value: 1 };

  update(player: Readonly<THREE.Vector3>, camera: Readonly<THREE.Vector3>): void {
    this.target.value.copy(player);
    // From inside the arena, no cliff can hide the player, but one beside them would be cut.
    const outside = Math.max(Math.abs(camera.x), Math.abs(camera.z)) - ARENA_SIZE / 2;
    this.cliffStrength.value = THREE.MathUtils.smoothstep(outside, 0, OPENING_DISTANCE);
  }

  applyToCliff(material: THREE.Material, size: CutawaySize): void {
    this.apply(material, size, this.cliffStrength);
  }

  applyToProp(material: THREE.Material, size: CutawaySize): void {
    this.apply(material, size, this.propStrength);
  }

  /** Must be called before the first use of the material. */
  private apply(
    material: THREE.Material,
    { clear, solid }: CutawaySize,
    strength: { readonly value: number },
  ): void {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        cutawayTarget: this.target,
        cutawaySize: { value: new THREE.Vector2(clear, solid) },
        cutawayStrength: strength,
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vCutawayPosition;`)
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 cutawayLocal = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            cutawayLocal = instanceMatrix * cutawayLocal;
          #endif
          vCutawayPosition = (modelMatrix * cutawayLocal).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vCutawayPosition;
          uniform vec3 cutawayTarget;
          uniform vec2 cutawaySize;
          uniform float cutawayStrength;`,
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          vec3 cutawayAxis = cutawayTarget - cameraPosition;
          vec3 cutawayOffset = vCutawayPosition - cameraPosition;
          float cutawayShare = dot(cutawayOffset, cutawayAxis) / dot(cutawayAxis, cutawayAxis);
          // Divided by the share, the hole is a cone, which looks equally wide at every distance.
          float cutawayDistance =
            length(cutawayOffset - cutawayAxis * cutawayShare) / max(cutawayShare, 0.001);
          float cutaway = cutawayStrength *
            (1.0 - smoothstep(cutawaySize.x, cutawaySize.y, cutawayDistance)) *
            smoothstep(${CUT_NEAR}, ${CUT_FULL}, (1.0 - cutawayShare) * length(cutawayAxis));
          // Blends by leaving out pixels in an even pattern, which needs no sorting.
          float cutawayPattern =
            fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (cutaway > cutawayPattern) discard;`,
        );
    };
  }
}
