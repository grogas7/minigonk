import { BOMB_BURST, BOMB_SHAKE, SKILL_BURST } from './effects';
import type { CameraShake, ParticleBurst } from './effects';
import type { IconId } from './icons';
import type { SoundId } from './settings';

/**
 * What a skill can do. Declared here because `data` cannot import from `systems`;
 * `SkillSystem` implements it.
 */
export type SkillContext = {
  /** Hits all enemies within `radius` units of the player, at every height. */
  damageAround(radius: number, amount: number): void;
  heal(amount: number): void;
  /** `speed` is a factor on the enemies' speed, and `duration` is in seconds. */
  slowEnemies(speed: number, duration: number): void;
  /** Protects the player from all damage for `duration` seconds. */
  shield(duration: number): void;
};

export type SkillDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly cooldown: number; // Seconds from one use to the next.
  readonly icon: IconId;
  readonly color: number;
  readonly burst: ParticleBurst;
  readonly shake?: CameraShake;
  readonly sound: SoundId;
  readonly activate: (context: SkillContext) => void;
};

export const SKILLS: readonly SkillDefinition[] = [
  {
    id: 'bomb',
    name: 'Bomba',
    description: '8 birim içindeki düşmanlara 50 hasar verir',
    cooldown: 15,
    icon: 'bomb',
    color: 0xff8a2a,
    burst: BOMB_BURST,
    shake: BOMB_SHAKE,
    sound: 'skill_bomb',
    activate: (context) => context.damageAround(8, 50),
  },
  {
    id: 'heal',
    name: 'Şifa',
    description: '50 can yeniler',
    cooldown: 30,
    icon: 'potion',
    color: 0x4dff88,
    burst: SKILL_BURST,
    sound: 'skill_heal',
    activate: (context) => context.heal(50),
  },
  {
    id: 'slow-time',
    name: 'Zaman Yavaşlatma',
    description: 'Düşmanlar 3 saniye %50 yavaşlar',
    cooldown: 25,
    icon: 'hourglass',
    color: 0xa58bff,
    burst: SKILL_BURST,
    sound: 'skill_slow',
    activate: (context) => context.slowEnemies(0.5, 3),
  },
  {
    id: 'shield',
    name: 'Kalkan',
    description: '3 saniye hasar almazsın',
    cooldown: 20,
    icon: 'shield',
    color: 0x66ddff,
    burst: SKILL_BURST,
    sound: 'skill_shield',
    activate: (context) => context.shield(3),
  },
];

/** A random skill comes with every level that is a multiple of this. */
export const SKILL_LEVEL_INTERVAL = 5;
