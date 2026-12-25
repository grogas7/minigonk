import {
  DEFAULT_CAMERA_SENSITIVITY,
  MAX_CAMERA_SENSITIVITY,
  MIN_CAMERA_SENSITIVITY,
} from '../data/camera';

const STORAGE_KEY = 'megabonk.camera';

/** Remembers the player's camera preferences. Lives as long as the page. */
export class CameraSettings {
  private currentSensitivity = loadSensitivity();

  get sensitivity(): number {
    return this.currentSensitivity;
  }

  setSensitivity(sensitivity: number): void {
    this.currentSensitivity = clampSensitivity(sensitivity);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ sensitivity: this.currentSensitivity }));
    } catch (error) {
      // Storage can be full or blocked; the setting then lasts until a reload.
      console.warn('Could not save the camera settings', error);
    }
  }
}

// Saved data can be outdated or edited by hand, so nothing about it is assumed.
function loadSensitivity(): number {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (typeof saved === 'object' && saved !== null && 'sensitivity' in saved) {
      const { sensitivity } = saved;
      if (typeof sensitivity === 'number' && Number.isFinite(sensitivity)) {
        return clampSensitivity(sensitivity);
      }
    }
  } catch (error) {
    console.warn('Could not load the camera settings', error);
  }
  return DEFAULT_CAMERA_SENSITIVITY;
}

function clampSensitivity(value: number): number {
  return Math.min(MAX_CAMERA_SENSITIVITY, Math.max(MIN_CAMERA_SENSITIVITY, value));
}
