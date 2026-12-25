import type { AudioManager } from '../core/AudioManager';
import type { CameraSettings } from '../core/CameraSettings';
import type { EventBus } from '../core/EventBus';
import { MAX_MOUSE_SENSITIVITY, MIN_MOUSE_SENSITIVITY } from '../data/camera';
import { FADE_OUT, fadeOut } from './animations';
import { createButton, createElement } from './createElement';
import { createWindow } from './createWindow';
import type { UiEvents } from './UiEvents';
import './menus.css';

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
  private readonly muteSwitch = createElement('input', 'switch');

  constructor(
    audio: AudioControls,
    camera: CameraControls,
    events: EventBus<UiEvents>,
    onToggleMute: () => void,
  ) {
    this.audio = audio;
    this.events = events;

    this.muteSwitch.type = 'checkbox';
    this.muteSwitch.addEventListener('change', onToggleMute);

    const { master, sfx, music } = audio.settings;
    // A native dialog keeps the focus inside and closes on Escape.
    this.element = createElement(
      'dialog',
      'settings',
      createWindow('window--settings', {
        title: 'AYARLAR',
        body: [
          createGroup(
            'Ses',
            this.createSlider('Ana ses', master, (volume) => audio.setMasterVolume(volume)),
            this.createSlider('Efektler', sfx, (volume) => audio.setSfxVolume(volume)),
            this.createSlider('Müzik', music, (volume) => audio.setMusicVolume(volume)),
            createElement('label', 'settings__row', 'Sesi kapat (M)', this.muteSwitch),
          ),
          createGroup(
            'Kamera',
            this.createSlider(
              'Fare hassasiyeti',
              camera.sensitivity,
              (sensitivity) => camera.setSensitivity(sensitivity),
              MIN_MOUSE_SENSITIVITY,
              MAX_MOUSE_SENSITIVITY,
            ),
          ),
        ],
        footer: [
          createButton(
            'button button--green',
            () => {
              events.emit('ui:click', undefined);
              this.close();
            },
            'KAPAT',
          ),
        ],
      }),
    );
    this.element.setAttribute('aria-label', 'Ayarlar');
    this.element.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    // Browsers close the dialog themselves if Escape is pressed again during the animation.
    this.element.addEventListener('close', () => this.dispose());
    document.body.append(this.element);

    this.showMuted();
    events.on('ui:mutechanged', this.showMuted);
    this.element.showModal();
  }

  dispose(): void {
    this.events.off('ui:mutechanged', this.showMuted);
    this.element.remove();
  }

  private close(): void {
    fadeOut(this.element, () => this.element.close());
    this.element.animate([{}, { opacity: 0 }], { ...FADE_OUT, pseudoElement: '::backdrop' });
  }

  private readonly showMuted = (): void => {
    this.muteSwitch.checked = this.audio.settings.muted;
  };

  /** The slider shows percentages; `initialValue`, `min` and `max` are factors. */
  private createSlider(
    name: string,
    initialValue: number,
    onChange: (value: number) => void,
    min = 0,
    max = 1,
  ): HTMLLabelElement {
    const value = createElement('span', 'settings__value');
    const slider = createElement('input', 'slider');
    slider.type = 'range';
    slider.min = `${min * 100}`;
    slider.max = `${max * 100}`;
    slider.value = `${Math.round(initialValue * 100)}`;
    slider.setAttribute('aria-label', name);

    const showValue = (): void => {
      value.textContent = `${slider.value}%`;
      const share = (slider.valueAsNumber / 100 - min) / (max - min);
      slider.style.setProperty('--fill', `${share}`);
    };
    slider.addEventListener('input', () => {
      onChange(slider.valueAsNumber / 100);
      showValue();
    });
    // Once released, a sample makes the new volume audible.
    slider.addEventListener('change', () => this.events.emit('ui:click', undefined));
    showValue();

    return createElement('label', 'settings__row', name, value, slider);
  }
}

function createGroup(heading: string, ...rows: readonly HTMLElement[]): HTMLElement {
  return createElement(
    'section',
    'settings__group',
    createElement('h2', 'settings__heading', heading),
    ...rows,
  );
}
