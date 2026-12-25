/** Volumes are linear gains from 0 to 1. */
export type AudioSettings = {
  readonly master: number;
  readonly sfx: number;
  readonly music: number;
  readonly muted: boolean;
};

/** Used until the player changes them. */
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  master: 0.8,
  sfx: 0.8,
  music: 0.4,
  muted: false,
};

export type SoundDefinition = {
  readonly file: string; // Relative to `public/`.
  readonly volume: number; // Balances the sounds against each other.
  readonly minInterval: number; // Seconds; repeats that come sooner are dropped.
  readonly delay?: number; // Seconds. Defaults to 0.
};

export type SoundId =
  | 'aura_impact'
  | 'firestaff_fire'
  | 'firestaff_impact'
  | 'shuriken_fire'
  | 'shuriken_impact'
  | 'shotgun_fire'
  | 'shotgun_impact'
  | 'laser_fire'
  | 'laser_impact'
  | 'bananarang_fire'
  | 'bananarang_impact'
  | 'bananarang_catch'
  | 'plasma_fire'
  | 'plasma_impact'
  | 'dragon_fire'
  | 'dragon_impact'
  | 'crit'
  | 'enemy_death'
  | 'player_hit'
  | 'player_death'
  | 'levelup'
  | 'evolve'
  | 'boss_spawn'
  | 'boss_death'
  | 'boss_enrage'
  | 'elite_spawn'
  | 'enemy_shoot'
  | 'boss_hit'
  | 'ui_click'
  | 'ui_purchase'
  | 'ui_banish'
  | 'pickup'
  | 'dash'
  | 'chest_open'
  | 'skill_gain'
  | 'skill_bomb'
  | 'skill_heal'
  | 'skill_slow'
  | 'skill_shield'
  | 'gameover';

// The constant sounds of combat are quiet, so that rare, important ones stand out.
export const SOUNDS: Readonly<Record<SoundId, SoundDefinition>> = {
  aura_impact: { file: 'sounds/aura_impact.wav', volume: 0.3, minInterval: 0.08 },
  firestaff_fire: { file: 'sounds/firestaff_fire.wav', volume: 0.3, minInterval: 0.05 },
  firestaff_impact: { file: 'sounds/firestaff_impact.wav', volume: 0.45, minInterval: 0.06 },
  shuriken_fire: { file: 'sounds/shuriken_fire.wav', volume: 0.25, minInterval: 0.05 },
  shuriken_impact: { file: 'sounds/shuriken_impact.wav', volume: 0.25, minInterval: 0.06 },
  shotgun_fire: { file: 'sounds/shotgun_fire.wav', volume: 0.35, minInterval: 0.05 },
  shotgun_impact: { file: 'sounds/shotgun_impact.wav', volume: 0.25, minInterval: 0.06 },
  laser_fire: { file: 'sounds/laser_fire.wav', volume: 0.25, minInterval: 0.05 },
  laser_impact: { file: 'sounds/laser_impact.wav', volume: 0.2, minInterval: 0.06 },
  bananarang_fire: { file: 'sounds/bananarang_fire.wav', volume: 0.35, minInterval: 0.05 },
  bananarang_impact: { file: 'sounds/bananarang_impact.wav', volume: 0.3, minInterval: 0.06 },
  bananarang_catch: { file: 'sounds/bananarang_catch.wav', volume: 0.25, minInterval: 0.06 },
  plasma_fire: { file: 'sounds/plasma_fire.wav', volume: 0.22, minInterval: 0.05 },
  plasma_impact: { file: 'sounds/plasma_impact.wav', volume: 0.22, minInterval: 0.06 },
  dragon_fire: { file: 'sounds/dragon_fire.wav', volume: 0.38, minInterval: 0.05 },
  dragon_impact: { file: 'sounds/dragon_impact.wav', volume: 0.28, minInterval: 0.06 },
  // Rings on top of the hit that it belongs to.
  crit: { file: 'sounds/crit.wav', volume: 0.4, minInterval: 0.06 },
  enemy_death: { file: 'sounds/enemy_death.wav', volume: 0.35, minInterval: 0.06 },
  player_hit: { file: 'sounds/player_hit.wav', volume: 0.7, minInterval: 0.1 },
  player_death: { file: 'sounds/player_death.wav', volume: 0.8, minInterval: 0 },
  levelup: { file: 'sounds/levelup.wav', volume: 0.6, minInterval: 0.1 },
  // Starts after the first notes of the level-up it belongs to.
  evolve: { file: 'sounds/evolve.wav', volume: 0.9, minInterval: 0, delay: 0.25 },
  boss_spawn: { file: 'sounds/boss_spawn.wav', volume: 0.9, minInterval: 0 },
  boss_death: { file: 'sounds/boss_death.wav', volume: 0.9, minInterval: 0 },
  boss_enrage: { file: 'sounds/boss_enrage.wav', volume: 0.7, minInterval: 0 },
  elite_spawn: { file: 'sounds/elite_spawn.wav', volume: 0.5, minInterval: 0.1 },
  enemy_shoot: { file: 'sounds/enemy_shoot.wav', volume: 0.3, minInterval: 0.08 },
  boss_hit: { file: 'sounds/boss_hit.wav', volume: 0.35, minInterval: 0.08 },
  ui_click: { file: 'sounds/ui_click.wav', volume: 0.5, minInterval: 0.05 },
  ui_purchase: { file: 'sounds/ui_purchase.wav', volume: 0.6, minInterval: 0.05 },
  ui_banish: { file: 'sounds/ui_banish.wav', volume: 0.6, minInterval: 0.05 },
  pickup: { file: 'sounds/pickup.wav', volume: 0.3, minInterval: 0.05 },
  dash: { file: 'sounds/dash.wav', volume: 0.45, minInterval: 0.1 },
  chest_open: { file: 'sounds/chest_open.wav', volume: 0.7, minInterval: 0 },
  // Starts after the first notes of the chest or level-up that it comes from.
  skill_gain: { file: 'sounds/skill_gain.wav', volume: 0.6, minInterval: 0, delay: 0.3 },
  skill_bomb: { file: 'sounds/skill_bomb.wav', volume: 0.9, minInterval: 0 },
  skill_heal: { file: 'sounds/skill_heal.wav', volume: 0.6, minInterval: 0 },
  skill_slow: { file: 'sounds/skill_slow.wav', volume: 0.7, minInterval: 0 },
  skill_shield: { file: 'sounds/skill_shield.wav', volume: 0.6, minInterval: 0 },
  // Starts once the player's death has been heard.
  gameover: { file: 'sounds/gameover.wav', volume: 0.7, minInterval: 0, delay: 0.45 },
};

export const MUSIC_FILE = 'music/background.ogg';
export const MUSIC_FADE_OUT = 0.4; // Seconds.

/** Further plays of a sound are dropped while this many copies of it are playing. */
export const MAX_VOICES_PER_SOUND = 4;

/** Files that take longer to load are skipped, so that audio never blocks the game. */
export const AUDIO_LOAD_TIMEOUT = 10; // Seconds.
