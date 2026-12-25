import * as THREE from 'three';
import { EXPOSURE } from '../data/graphics';
import { PostProcessing } from './PostProcessing';

const MAX_PIXEL_RATIO = 2;

export type Updater = { update(dt: number): void };

/**
 * `user`: a screen waits for the player. `tab`: the browser tab is hidden.
 * `pointer`: the camera has lost the mouse.
 */
export type PauseReason = 'user' | 'tab' | 'pointer';

/** Runs the frame loop and renders. Everything else is registered from outside. */
export class Game {
  readonly scene = new THREE.Scene();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly postProcessing: PostProcessing;
  private readonly updaters: Updater[] = [];
  private camera: THREE.PerspectiveCamera | null = null;
  private frameId: number | null = null;
  private lastTime: number | null = null;
  /** The game runs only while this is empty, so one reason cannot end another's pause. */
  private readonly pauseReasons = new Set<PauseReason>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    // Soft too: three.js has dropped `PCFSoftShadowMap` in favor of this one.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = EXPOSURE;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.postProcessing = new PostProcessing(this.renderer, this.scene);
  }

  setCamera(camera: THREE.PerspectiveCamera): void {
    this.camera = camera;
    this.postProcessing.setCamera(camera);
    this.resize();
  }

  /**
   * Updaters run every frame in registration order. They receive the real frame
   * time in seconds, so each one clamps it if large steps are unsafe.
   */
  addUpdater(updater: Updater): void {
    this.updaters.push(updater);
  }

  start(): void {
    if (this.frameId !== null) {
      return;
    }
    window.addEventListener('resize', this.resize);
    this.resize();
    this.lastTime = null;
    this.frameId = requestAnimationFrame(this.tick);
  }

  /**
   * Freezes the updaters. Rendering continues, so the scene stays visible and
   * still adapts to window resizes behind an overlay.
   */
  pause(reason: PauseReason = 'user'): void {
    this.pauseReasons.add(reason);
  }

  /**
   * Withdraws one reason; the game continues once none is left. The loop keeps
   * tracking time while paused, so no large step follows.
   */
  resume(reason: PauseReason = 'user'): void {
    this.pauseReasons.delete(reason);
  }

  stop(): void {
    if (this.frameId === null) {
      return;
    }
    cancelAnimationFrame(this.frameId);
    this.frameId = null;
    window.removeEventListener('resize', this.resize);
  }

  /** Stops and forgets the current run, so that another one can be registered. */
  reset(): void {
    this.stop();
    this.updaters.length = 0;
    this.scene.clear();
    this.camera = null;
    // Whether the tab is hidden does not depend on the run.
    this.pauseReasons.delete('user');
    this.pauseReasons.delete('pointer');
  }

  private readonly tick = (now: number): void => {
    this.frameId = requestAnimationFrame(this.tick);
    const dt = this.lastTime === null ? 0 : (now - this.lastTime) / 1000;
    this.lastTime = now;

    if (this.pauseReasons.size === 0) {
      this.runUpdaters(dt);
    }
    if (this.camera) {
      this.postProcessing.render(dt);
    }
  };

  private runUpdaters(dt: number): void {
    for (const updater of this.updaters) {
      updater.update(dt);
      // An updater can pause the game; the rest of the frame must not run then.
      if (this.pauseReasons.size > 0) {
        return;
      }
    }
  }

  private readonly resize = (): void => {
    if (this.camera) {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    }
    const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    this.renderer.setPixelRatio(pixelRatio);
    // The CSS controls the displayed size, so only the drawing buffer is updated.
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.postProcessing.setSize(window.innerWidth, window.innerHeight, pixelRatio);
  };
}
