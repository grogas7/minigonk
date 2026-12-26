import {
  AUDIO_LOAD_TIMEOUT,
  DEFAULT_AUDIO_SETTINGS,
  MAX_VOICES_PER_SOUND,
  MUSIC_FADE_OUT,
  MUSIC_FILE,
  MUSIC_LEVEL,
  SOUNDS,
} from '../data/settings';
import type { AudioSettings, SoundDefinition, SoundId } from '../data/settings';

const STORAGE_KEY = 'megabonk.audio';
/** Time constant in seconds of volume changes; jumping to the new gain would click. */
const GAIN_SMOOTHING = 0.015;
/** Sharp attacks slip past the compressor; without this margin they clip at full volume. */
const HEADROOM = 0.7;

type Sound = {
  readonly definition: SoundDefinition;
  readonly buffer: AudioBuffer;
  /** Copies currently playing. */
  voices: number;
  lastPlayedAt: number; // Milliseconds.
};

type AudioGraph = {
  readonly context: AudioContext;
  readonly master: GainNode;
  readonly sfx: GainNode;
  readonly music: GainNode;
};

type MusicTrack = {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
};

/**
 * Plays sound effects and music, and remembers the volumes. Lives as long as the page.
 * The game is playable without audio, so anything unavailable is silently skipped.
 */
export class AudioManager {
  /** Whether `preload` has finished, even if some files are missing. */
  ready = false;

  private readonly graph: AudioGraph | null;
  private readonly sounds = new Map<SoundId, Sound>();
  private musicBuffer: AudioBuffer | null = null;
  private track: MusicTrack | null = null;
  private currentSettings: AudioSettings = loadSettings();

  constructor() {
    this.graph = createGraph();
    this.applySettings();
    // Browsers keep audio suspended until the user interacts with the page.
    window.addEventListener('pointerdown', this.unlock);
    window.addEventListener('keydown', this.unlock);
  }

  get settings(): AudioSettings {
    return this.currentSettings;
  }

  /** Never rejects: files that fail to load just stay silent. */
  async preload(): Promise<void> {
    const { graph } = this;
    if (graph) {
      const loadSound = async (id: SoundId): Promise<void> => {
        const definition = SOUNDS[id];
        const buffer = await loadBuffer(graph.context, definition.file);
        if (buffer) {
          this.sounds.set(id, { definition, buffer, voices: 0, lastPlayedAt: -Infinity });
        }
      };
      const loadMusic = async (): Promise<void> => {
        this.musicBuffer = await loadBuffer(graph.context, MUSIC_FILE);
      };
      await Promise.all([...Object.keys(SOUNDS).filter(isSoundId).map(loadSound), loadMusic()]);
    }
    this.ready = true;
  }

  /**
   * `pitch` is a factor on the speed, so higher sounds are shorter too. `volume` scales the
   * sound's own volume. Drops sounds repeated too fast.
   */
  play(soundId: SoundId, pitch = 1, volume = 1): void {
    const { graph } = this;
    const sound = this.sounds.get(soundId);
    if (!graph || !sound || this.currentSettings.muted) {
      return;
    }
    const { definition, buffer } = sound;
    // Not the context's clock, which stands still while it is suspended.
    const now = performance.now();
    if (
      sound.voices >= MAX_VOICES_PER_SOUND ||
      now - sound.lastPlayedAt < definition.minInterval * 1000
    ) {
      return;
    }
    sound.lastPlayedAt = now;
    sound.voices++;

    const { context, sfx } = graph;
    const gain = context.createGain();
    gain.gain.value = definition.volume * volume;
    gain.connect(sfx);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    source.connect(gain);
    source.onended = () => {
      sound.voices--;
      gain.disconnect();
    };
    source.start(context.currentTime + (definition.delay ?? 0));
  }

  /** Loops the music from the beginning. */
  playMusic(): void {
    this.stopMusic();
    const { graph, musicBuffer } = this;
    if (!graph || !musicBuffer) {
      return;
    }
    const gain = graph.context.createGain();
    gain.connect(graph.music);
    const source = graph.context.createBufferSource();
    source.buffer = musicBuffer;
    source.loop = true;
    source.connect(gain);
    source.onended = () => gain.disconnect();
    source.start();
    this.track = { source, gain };
  }

  stopMusic(): void {
    const { graph, track } = this;
    if (!graph || !track) {
      return;
    }
    const now = graph.context.currentTime;
    track.gain.gain.setValueAtTime(1, now);
    track.gain.gain.linearRampToValueAtTime(0, now + MUSIC_FADE_OUT);
    track.source.stop(now + MUSIC_FADE_OUT);
    this.track = null;
  }

  /** Freezes the music and any sounds still playing; they continue on `resume`. */
  pause(): void {
    this.graph?.context.suspend().catch(ignoreRejection);
  }

  /** Does not start music that was stopped. */
  resume(): void {
    this.graph?.context.resume().catch(ignoreRejection);
  }

  setMasterVolume(master: number): void {
    this.changeSettings({ ...this.currentSettings, master: clampVolume(master) });
  }

  setSfxVolume(sfx: number): void {
    this.changeSettings({ ...this.currentSettings, sfx: clampVolume(sfx) });
  }

  setMusicVolume(music: number): void {
    this.changeSettings({ ...this.currentSettings, music: clampVolume(music) });
  }

  toggleMute(): void {
    this.changeSettings({ ...this.currentSettings, muted: !this.currentSettings.muted });
  }

  private changeSettings(settings: AudioSettings): void {
    this.currentSettings = settings;
    this.applySettings();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
      // Storage can be full or blocked; the settings then last until a reload.
      console.warn('Could not save the audio settings', error);
    }
  }

  private applySettings(): void {
    if (!this.graph) {
      return;
    }
    const { context, master, sfx, music } = this.graph;
    const { currentSettings: settings } = this;
    const now = context.currentTime;
    // Muting only silences the output, so the music carries on where it would have been.
    const output = settings.muted ? 0 : settings.master * HEADROOM;
    master.gain.setTargetAtTime(output, now, GAIN_SMOOTHING);
    sfx.gain.setTargetAtTime(settings.sfx, now, GAIN_SMOOTHING);
    music.gain.setTargetAtTime(MUSIC_LEVEL * settings.music ** 2, now, GAIN_SMOOTHING);
  }

  // Stays registered, because the browser may suspend the audio again later.
  private readonly unlock = (): void => {
    if (this.graph?.context.state !== 'running') {
      this.resume();
    }
  };
}

// Browsers may refuse until the next user gesture, which then tries again.
function ignoreRejection(): void {}

function createGraph(): AudioGraph | null {
  try {
    const context = new AudioContext();
    const master = context.createGain();
    const sfx = context.createGain();
    const music = context.createGain();
    // Evens out the peaks of many simultaneous sounds, which would distort otherwise.
    const compressor = context.createDynamicsCompressor();
    sfx.connect(compressor);
    music.connect(compressor);
    compressor.connect(master);
    master.connect(context.destination);
    // The gains start at 1 and would be audible before the settings take over.
    master.gain.value = 0;
    return { context, master, sfx, music };
  } catch {
    return null;
  }
}

async function loadBuffer(context: AudioContext, file: string): Promise<AudioBuffer | null> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}${file}`, {
      signal: AbortSignal.timeout(AUDIO_LOAD_TIMEOUT * 1000),
    });
    return response.ok ? await context.decodeAudioData(await response.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

function isSoundId(id: string): id is SoundId {
  return id in SOUNDS;
}

// Saved data can be outdated or edited by hand, so nothing about it is assumed.
function loadSettings(): AudioSettings {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    const values: Record<string, unknown> =
      typeof saved === 'object' && saved !== null ? { ...saved } : {};
    const { master, sfx, music, muted } = DEFAULT_AUDIO_SETTINGS;
    return {
      master: toVolume(values['master'], master),
      sfx: toVolume(values['sfx'], sfx),
      music: toVolume(values['music'], music),
      muted: typeof values['muted'] === 'boolean' ? values['muted'] : muted,
    };
  } catch (error) {
    console.warn('Could not load the audio settings', error);
    return DEFAULT_AUDIO_SETTINGS;
  }
}

function toVolume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? clampVolume(value) : fallback;
}

function clampVolume(value: number): number {
  return Math.min(1, Math.max(0, value));
}
