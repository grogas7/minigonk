import {
  BOLT_IMPACT,
  BOULDER_IMPACT,
  BURST_IMPACT,
  ROOT_IMPACT,
  SLAM_IMPACT,
  SMALL_SLAM_IMPACT,
  SOUL_FIRE_IMPACT,
} from './effects';
import type { CameraShake, ImpactEffect } from './effects';
import type { SoundId } from './settings';

/** A blow to a place on the ground, of which a circle warns the player. */
export type HazardDefinition = {
  readonly radius: number; // Units.
  readonly effect: ImpactEffect;
  /** Of the effect. The circles all look the same, so that nobody has to learn them. */
  readonly color: number;
  readonly sound: SoundId;
  readonly shake?: CameraShake;
  /** What comes down from the sky. */
  readonly falls?: 'boulder' | 'lightning';
  /** Runs along the ground, so a jump gets over it. */
  readonly isShock?: boolean;
};

/** What a kind of enemy leaves behind when it dies. */
export type DeathBlast = {
  readonly hazard: HazardDefinition;
  readonly delay: number; // Seconds.
  readonly damage: number;
  /** To the other enemies around it. */
  readonly enemyDamage: number;
};

/** The circles that warn of a blow, and fill up until it lands. */
export const HAZARD_LOOK = { color: 0xff3a1f, rimOpacity: 0.95, fillOpacity: 0.3 };
/** Further ones are left out while there are so many. */
export const MAX_HAZARDS = 96;
/**
 * Blows only reach those who stand at most this far above or below: units, and more of them with
 * every unit of distance.
 */
export const HAZARD_REACH = { height: 1.4, slope: 0.4 };
/** How long a boulder is seen on its way down, and how fast it falls. */
export const BOULDER_FALL = { duration: 0.5, speed: 30 }; // Seconds and units per second.
/** Where lightning comes from. */
export const BOLT_HEIGHT = 16; // Units.

export const GROUND_SLAM: HazardDefinition = {
  radius: 8,
  effect: SLAM_IMPACT,
  color: 0xc9a06a,
  sound: 'slam',
  shake: { intensity: 0.55, duration: 0.45 },
  isShock: true,
};

export const SMALL_SLAM: HazardDefinition = {
  radius: 4.6,
  effect: SMALL_SLAM_IMPACT,
  color: 0xff6a4a,
  sound: 'slam',
  shake: { intensity: 0.3, duration: 0.3 },
  isShock: true,
};

export const FALLING_BOULDER: HazardDefinition = {
  radius: 2.3,
  effect: BOULDER_IMPACT,
  color: 0x9a9188,
  sound: 'boulder',
  shake: { intensity: 0.2, duration: 0.2 },
  falls: 'boulder',
};

export const LIGHTNING_BOLT: HazardDefinition = {
  radius: 2,
  effect: BOLT_IMPACT,
  color: 0xa8d8ff,
  sound: 'thunder',
  shake: { intensity: 0.16, duration: 0.15 },
  falls: 'lightning',
};

export const ROOTS: HazardDefinition = {
  radius: 2.1,
  effect: ROOT_IMPACT,
  color: 0x7fbf4a,
  sound: 'boulder',
  shake: { intensity: 0.14, duration: 0.15 },
};

export const SOUL_FIRE: HazardDefinition = {
  radius: 2.1,
  effect: SOUL_FIRE_IMPACT,
  color: 0x6f8cff,
  sound: 'enemy_blast',
};

const BURST: Omit<HazardDefinition, 'color'> = {
  radius: 2.7,
  effect: BURST_IMPACT,
  sound: 'enemy_blast',
  shake: { intensity: 0.12, duration: 0.14 },
};

export const SPORE_BURST: DeathBlast = {
  hazard: { ...BURST, color: 0xff8a2e },
  delay: 0.6,
  damage: 9,
  enemyDamage: 18,
};

export const URN_BURST: DeathBlast = {
  hazard: { ...BURST, color: 0xffa53a },
  delay: 0.6,
  damage: 10,
  enemyDamage: 20,
};

export const PUMPKIN_BURST: DeathBlast = {
  hazard: { ...BURST, color: 0xffc23a },
  delay: 0.6,
  damage: 10,
  enemyDamage: 20,
};
