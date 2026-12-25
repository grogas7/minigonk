import type { AudioManager } from '../core/AudioManager';
import type { CameraSettings } from '../core/CameraSettings';
import type { EventBus } from '../core/EventBus';
import { MAX_CAMERA_SENSITIVITY, MIN_CAMERA_SENSITIVITY } from '../data/camera';
import type { UiEvents } from './UiEvents';

type AudioControls = Pick<
  AudioManager,
  'settings' | 'setMasterVolume' | 'setSfxVolume' | 'setMusicVolume'
>;

type CameraControls = Pick<CameraSettings, 'sensitivity' | 'setSensitivity'>;

/** Modal volume and camera controls; removes itself once closed. */
export class SettingsPanel {
  private readonly element: HTMLDialogElement;
  private readonly audio: AudioControls;
  private readonly events: EventBus<UiEvents>;
  private readonly muteCheckbox: HTMLInputElement;

  constructor(
    audio: AudioControls,
    camera: CameraControls,
    events: EventBus<UiEvents>,
    onToggleMute: () => void,
  ) {
    this.audio = audio;
    this.events = events;

    // A native dialog keeps the focus inside and closes on Escape.
    this.element = document.createElement('dialog');
    this.element.setAttribute('aria-label', 'Ayarlar');
    this.element.style.cssText =
      'box-sizing:border-box;width:340px;max-width:90vw;padding:24px;color:#fff;' +
      'background:#2a2a44;border:2px solid #39f;border-radius:8px;font:16px monospace;';

    const title = document.createElement('h2');
    title.textContent = 'Ayarlar';
    title.style.cssText = 'margin:0 0 16px;font-size:22px;text-align:center;';

    const { master, sfx, music } = audio.settings;
    const sliders = [
      this.createSlider('Ana ses', master, (volume) => audio.setMasterVolume(volume)),
      this.createSlider('Efektler', sfx, (volume) => audio.setSfxVolume(volume)),
      this.createSlider('Müzik', music, (volume) => audio.setMusicVolume(volume)),
    ];

    const muteLabel = document.createElement('label');
    muteLabel.style.cssText = 'display:flex;align-items:center;gap:8px;cursor:pointer;';
    this.muteCheckbox = document.createElement('input');
    this.muteCheckbox.type = 'checkbox';
    this.muteCheckbox.addEventListener('change', onToggleMute);
    muteLabel.append(this.muteCheckbox, 'Sesi kapat (M)');

    const sensitivitySlider = this.createSlider(
      'Kamera Hassasiyeti',
      camera.sensitivity,
      (sensitivity) => camera.setSensitivity(sensitivity),
      MIN_CAMERA_SENSITIVITY,
      MAX_CAMERA_SENSITIVITY,
    );
    sensitivitySlider.style.margin = '20px 0 0';

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.textContent = 'Kapat';
    closeButton.style.cssText =
      'display:block;margin:20px auto 0;padding:10px 24px;font:inherit;cursor:pointer;';
    closeButton.addEventListener('click', () => {
      events.emit('ui:click', undefined);
      this.element.close();
    });

    this.element.append(title, ...sliders, muteLabel, sensitivitySlider, closeButton);
    this.element.addEventListener('close', () => this.dispose());
    document.body.appendChild(this.element);

    this.showMuted();
    events.on('ui:mutechanged', this.showMuted);
    this.element.showModal();
  }

  dispose(): void {
    this.events.off('ui:mutechanged', this.showMuted);
    this.element.remove();
  }

  private readonly showMuted = (): void => {
    this.muteCheckbox.checked = this.audio.settings.muted;
  };

  /** The slider shows percentages; `initialValue`, `min` and `max` are factors. */
  private createSlider(
    name: string,
    initialValue: number,
    onChange: (value: number) => void,
    min = 0,
    max = 1,
  ): HTMLLabelElement {
    const label = document.createElement('label');
    label.style.cssText = 'display:block;margin-bottom:16px;';

    const value = document.createElement('span');
    value.style.cssText = 'float:right;';

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = `${min * 100}`;
    slider.max = `${max * 100}`;
    slider.value = `${Math.round(initialValue * 100)}`;
    slider.setAttribute('aria-label', name);
    slider.style.cssText = 'display:block;width:100%;margin:8px 0 0;cursor:pointer;';

    const showValue = (): void => {
      value.textContent = `%${slider.value}`;
    };
    slider.addEventListener('input', () => {
      onChange(slider.valueAsNumber / 100);
      showValue();
    });
    // Once released, a sample makes the new volume audible.
    slider.addEventListener('change', () => this.events.emit('ui:click', undefined));
    showValue();

    label.append(name, value, slider);
    return label;
  }
}
