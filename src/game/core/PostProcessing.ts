import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BLOOM, MSAA_SAMPLES } from '../data/graphics';

/**
 * Renders the scene with a bloom. Until the last pass, colors are linear and can be brighter
 * than the screen; that pass applies the renderer's tone mapping and color space.
 */
export class PostProcessing {
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // The first resize sets the real size.
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: MSAA_SAMPLES,
    });
    this.composer = new EffectComposer(renderer, target);
    // Replaced by the camera of the run before the first frame.
    this.renderPass = new RenderPass(scene, new THREE.PerspectiveCamera());
    this.composer.addPass(this.renderPass);
    this.composer.addPass(
      new UnrealBloomPass(
        new THREE.Vector2(1, 1),
        BLOOM.strength,
        BLOOM.radius,
        BLOOM.threshold,
      ),
    );
    this.composer.addPass(new OutputPass());
  }

  setCamera(camera: THREE.Camera): void {
    this.renderPass.camera = camera;
  }

  /** `width` and `height` are in CSS pixels. */
  setSize(width: number, height: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
  }

  /** `dt` is in seconds. */
  render(dt: number): void {
    this.composer.render(dt);
  }
}
